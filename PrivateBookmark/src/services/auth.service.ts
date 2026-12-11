import { DATA_STORES } from '@/database/schemas';
import type { EncryptedRecord, VaultHeader } from '@/database/schemas';
import { eraseEverything, getAllRecords, getVaultHeader, putVaultHeader, replaceAll } from '@/database/indexed-db';
import {
  CRYPTO_VERSION,
  DEK_AAD,
  DecryptionError,
  PBKDF2_ITERATIONS,
  RECOVERY_AAD,
  decryptJson,
  deriveKekFromPassword,
  deriveKekFromRecoveryKey,
  generateRawDek,
  generateRecoveryKey,
  importDek,
  newSalt,
  unwrapDek,
  wrapDek,
} from './encryption.service';
import { clearAllLocalConfig, getThrottle, recordFailure, resetThrottle } from './storage.service';
import { lockEverywhere, setKey } from './session';
import { encryptRecord, recordAad } from './vault.repository';
import { checkPasswordStrength } from '@/utils/validation';
import type { StoreName } from '@/types';

export class AuthError extends Error {}
export class ThrottledError extends AuthError {
  constructor(public readonly retryAfterSec: number) {
    super(`Thử sai quá nhiều lần. Vui lòng thử lại sau ${retryAfterSec} giây.`);
  }
}

export async function isInitialized(): Promise<boolean> {
  return (await getVaultHeader()) !== null;
}

export async function hasRecoveryKey(): Promise<boolean> {
  return Boolean((await getVaultHeader())?.recovery);
}

async function assertNotThrottled(): Promise<void> {
  const t = await getThrottle();
  const left = Math.ceil((t.lockedUntil - Date.now()) / 1000);
  if (left > 0) throw new ThrottledError(left);
}

async function buildHeader(
  password: string,
  rawDek: Uint8Array<ArrayBuffer>,
  recoveryKey: string | null,
  createdAt: number,
): Promise<VaultHeader> {
  const salt = newSalt();
  const kek = await deriveKekFromPassword(password, salt, PBKDF2_ITERATIONS);
  const header: VaultHeader = {
    version: CRYPTO_VERSION,
    createdAt,
    kdf: { name: 'PBKDF2', hash: 'SHA-256', iterations: PBKDF2_ITERATIONS, salt },
    wrappedDek: await wrapDek(kek, rawDek, DEK_AAD),
  };
  if (recoveryKey) {
    const rSalt = newSalt();
    const rKek = await deriveKekFromRecoveryKey(recoveryKey, rSalt);
    header.recovery = { salt: rSalt, wrappedDek: await wrapDek(rKek, rawDek, RECOVERY_AAD), createdAt: Date.now() };
  }
  return header;
}

/** Unwraps the DEK with the master password. Throws AuthError on a wrong password. */
async function unwrapWithPassword(header: VaultHeader, password: string): Promise<Uint8Array<ArrayBuffer>> {
  const kek = await deriveKekFromPassword(password, header.kdf.salt, header.kdf.iterations);
  try {
    return await unwrapDek(kek, header.wrappedDek, DEK_AAD);
  } catch (e) {
    if (e instanceof DecryptionError) throw new AuthError('Mật khẩu chính không đúng');
    throw e;
  }
}

/** First-time setup. Returns the recovery key, which is shown to the user exactly once. */
export async function setupVault(password: string): Promise<{ recoveryKey: string }> {
  if (await isInitialized()) throw new AuthError('Kho dữ liệu đã tồn tại');
  if (!checkPasswordStrength(password).ok) throw new AuthError('Mật khẩu chính quá yếu');
  const rawDek = generateRawDek();
  const recoveryKey = generateRecoveryKey();
  const header = await buildHeader(password, rawDek, recoveryKey, Date.now());
  await putVaultHeader(header);
  setKey(await importDek(rawDek));
  rawDek.fill(0);
  await resetThrottle();
  return { recoveryKey };
}

export async function unlock(password: string): Promise<void> {
  await assertNotThrottled();
  const header = await getVaultHeader();
  if (!header) throw new AuthError('Chưa tạo kho dữ liệu');
  let rawDek: Uint8Array<ArrayBuffer>;
  try {
    rawDek = await unwrapWithPassword(header, password);
  } catch (e) {
    if (e instanceof AuthError) {
      const t = await recordFailure();
      const left = Math.ceil((t.lockedUntil - Date.now()) / 1000);
      if (left > 0) throw new ThrottledError(left);
    }
    throw e;
  }
  setKey(await importDek(rawDek));
  rawDek.fill(0);
  await resetThrottle();
}

/** Re-verifies the password for sensitive actions without changing the session. */
export async function verifyPassword(password: string): Promise<void> {
  await assertNotThrottled();
  const header = await getVaultHeader();
  if (!header) throw new AuthError('Không có kho dữ liệu');
  try {
    (await unwrapWithPassword(header, password)).fill(0);
  } catch (e) {
    if (e instanceof AuthError) await recordFailure();
    throw e;
  }
  await resetThrottle();
}

/** Forgot password: unlock with the recovery key and set a new master password. */
export async function unlockWithRecoveryKey(recoveryKey: string, newPassword: string): Promise<void> {
  await assertNotThrottled();
  if (!checkPasswordStrength(newPassword).ok) throw new AuthError('Mật khẩu chính quá yếu');
  const header = await getVaultHeader();
  if (!header?.recovery) throw new AuthError('Kho dữ liệu này chưa có khóa khôi phục');
  let rawDek: Uint8Array<ArrayBuffer>;
  try {
    const rKek = await deriveKekFromRecoveryKey(recoveryKey, header.recovery.salt);
    rawDek = await unwrapDek(rKek, header.recovery.wrappedDek, RECOVERY_AAD);
  } catch {
    await recordFailure();
    throw new AuthError('Khóa khôi phục không hợp lệ');
  }
  const salt = newSalt();
  const kek = await deriveKekFromPassword(newPassword, salt, PBKDF2_ITERATIONS);
  await putVaultHeader({
    ...header,
    kdf: { name: 'PBKDF2', hash: 'SHA-256', iterations: PBKDF2_ITERATIONS, salt },
    wrappedDek: await wrapDek(kek, rawDek, DEK_AAD),
  });
  setKey(await importDek(rawDek));
  rawDek.fill(0);
  await resetThrottle();
}

/**
 * Change the master password safely:
 *  1. verify the old password and obtain the old key,
 *  2. decrypt EVERY record with the old key (abort without writing if any fails),
 *  3. generate a brand-new data key and re-encrypt everything,
 *  4. write the new header + all records in ONE IndexedDB transaction.
 * The previous recovery key is invalidated; a new one is returned.
 */
export async function changeMasterPassword(
  oldPassword: string,
  newPassword: string,
): Promise<{ recoveryKey: string }> {
  await assertNotThrottled();
  if (!checkPasswordStrength(newPassword).ok) throw new AuthError('Mật khẩu chính mới quá yếu');
  if (oldPassword === newPassword) throw new AuthError('Mật khẩu mới phải khác mật khẩu cũ');
  const header = await getVaultHeader();
  if (!header) throw new AuthError('Không có kho dữ liệu');

  let oldRaw: Uint8Array<ArrayBuffer>;
  try {
    oldRaw = await unwrapWithPassword(header, oldPassword);
  } catch (e) {
    if (e instanceof AuthError) await recordFailure();
    throw e;
  }
  const oldKey = await importDek(oldRaw);
  oldRaw.fill(0);

  const newRaw = generateRawDek();
  const newKey = await importDek(newRaw);
  const records = {} as Record<StoreName, EncryptedRecord[]>;
  for (const store of DATA_STORES) {
    const existing = await getAllRecords(store);
    records[store] = await Promise.all(
      existing.map(async (r) => {
        const item = await decryptJson<{ id: string }>(oldKey, r, recordAad(store, r.id));
        return encryptRecord(newKey, store, item);
      }),
    );
  }
  const recoveryKey = generateRecoveryKey();
  const newHeader = await buildHeader(newPassword, newRaw, recoveryKey, header.createdAt);
  newRaw.fill(0);
  await replaceAll(newHeader, records);
  setKey(newKey);
  await resetThrottle();
  return { recoveryKey };
}

/** Issues a new recovery key (the old one stops working). Requires the master password. */
export async function regenerateRecoveryKey(password: string): Promise<{ recoveryKey: string }> {
  await assertNotThrottled();
  const header = await getVaultHeader();
  if (!header) throw new AuthError('Không có kho dữ liệu');
  let rawDek: Uint8Array<ArrayBuffer>;
  try {
    rawDek = await unwrapWithPassword(header, password);
  } catch (e) {
    if (e instanceof AuthError) await recordFailure();
    throw e;
  }
  const recoveryKey = generateRecoveryKey();
  const rSalt = newSalt();
  const rKek = await deriveKekFromRecoveryKey(recoveryKey, rSalt);
  await putVaultHeader({
    ...header,
    recovery: { salt: rSalt, wrappedDek: await wrapDek(rKek, rawDek, RECOVERY_AAD), createdAt: Date.now() },
  });
  rawDek.fill(0);
  return { recoveryKey };
}

export function lock(): void {
  lockEverywhere();
}

/** Irreversibly deletes the vault and all local configuration. */
export async function eraseAllData(password: string): Promise<void> {
  await verifyPassword(password);
  lockEverywhere();
  await eraseEverything();
  await clearAllLocalConfig();
}
