import { beforeEach, describe, expect, it } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import { closeDb, getAllRecords, getVaultHeader, putRecords } from '@/database/indexed-db';
import * as auth from '@/services/auth.service';
import { b64ToBytes, base32ToBytes, bytesToBase32 } from '@/utils/encoding';
import { generateRecoveryKey } from '@/services/encryption.service';
import { isUnlocked, lockEverywhere } from '@/services/session';
import { loadAll, saveItems } from '@/services/vault.repository';
import { buildBookmark } from '@/services/bookmark.service';
import { exportEncryptedBackup, restoreBackup } from '@/services/import-export.service';

const PW = 'correct horse battery';

beforeEach(async () => {
  await closeDb();
  globalThis.indexedDB = new IDBFactory();
  localStorage.clear();
  lockEverywhere();
});

describe('encoding', () => {
  it('base32 round-trips', () => {
    const raw = crypto.getRandomValues(new Uint8Array(20));
    expect([...base32ToBytes(bytesToBase32(raw))]).toEqual([...raw]);
  });
  it('recovery key format', () => {
    expect(generateRecoveryKey()).toMatch(/^([0-9A-Z]{4}-){7}[0-9A-Z]{4}$/);
  });
});

describe('vault', () => {
  it('stores bookmarks only as ciphertext', async () => {
    await auth.setupVault(PW);
    const b = buildBookmark({ title: 'Secret Site Title', url: 'https://secret-domain.example/private?x=1' });
    await saveItems('bookmarks', [b]);
    const raw = JSON.stringify(await getAllRecords('bookmarks'));
    expect(raw).not.toContain('secret');
    expect(raw).not.toContain('Secret');
    expect(JSON.stringify(await getVaultHeader())).not.toContain(PW);
    const { data } = await loadAll();
    expect(data.bookmarks[0]?.title).toBe('Secret Site Title');
  });

  it('uses a fresh IV for every record and salt per vault', async () => {
    await auth.setupVault(PW);
    const a = buildBookmark({ title: 'x', url: 'https://same.com' });
    await saveItems('bookmarks', [a, { ...a, id: 'other' }]);
    const recs = await getAllRecords('bookmarks');
    expect(new Set(recs.map((r) => r.iv)).size).toBe(2);
    expect(b64ToBytes((await getVaultHeader())!.kdf.salt).length).toBe(16);
  });

  it('rejects a wrong password and unlocks with the right one', async () => {
    await auth.setupVault(PW);
    lockEverywhere();
    expect(isUnlocked()).toBe(false);
    await expect(auth.unlock('wrong password!!')).rejects.toThrow(/không đúng/);
    await auth.unlock(PW);
    expect(isUnlocked()).toBe(true);
  });

  it('refuses to load data while locked', async () => {
    await auth.setupVault(PW);
    lockEverywhere();
    await expect(loadAll()).rejects.toThrow(/khóa/);
  });

  it('throttles after repeated failures', async () => {
    await auth.setupVault(PW);
    lockEverywhere();
    for (let i = 0; i < 4; i++) await expect(auth.unlock('nope nope nope')).rejects.toThrow();
    await expect(auth.unlock('nope nope nope')).rejects.toBeInstanceOf(auth.ThrottledError);
    await expect(auth.unlock(PW)).rejects.toBeInstanceOf(auth.ThrottledError);
  });

  it('detects tampering (records swapped between ids)', async () => {
    await auth.setupVault(PW);
    const a = buildBookmark({ title: 'A', url: 'https://a.com' });
    const b = buildBookmark({ title: 'B', url: 'https://b.com' });
    await saveItems('bookmarks', [a, b]);
    const recs = await getAllRecords('bookmarks');
    const ra = recs.find((r) => r.id === a.id)!;
    const rb = recs.find((r) => r.id === b.id)!;
    await putRecords('bookmarks', [{ ...ra, id: b.id }, { ...rb, id: a.id }]);
    const res = await loadAll();
    expect(res.data.bookmarks).toHaveLength(0);
    expect(res.skipped).toBe(2);
  });

  it('changes the password, re-encrypts data and rotates the recovery key', async () => {
    const { recoveryKey: oldRecovery } = await auth.setupVault(PW);
    await saveItems('bookmarks', [buildBookmark({ title: 'Keep me', url: 'https://keep.com' })]);
    const before = JSON.stringify(await getAllRecords('bookmarks'));

    const { recoveryKey } = await auth.changeMasterPassword(PW, 'brand new password 1');
    expect(recoveryKey).not.toBe(oldRecovery);
    expect(JSON.stringify(await getAllRecords('bookmarks'))).not.toBe(before);
    expect((await loadAll()).data.bookmarks[0]?.title).toBe('Keep me');

    lockEverywhere();
    await expect(auth.unlock(PW)).rejects.toThrow();
    await auth.unlock('brand new password 1');
    expect((await loadAll()).data.bookmarks).toHaveLength(1);

    lockEverywhere();
    await expect(auth.unlockWithRecoveryKey(oldRecovery, 'another password 22')).rejects.toThrow(/khôi phục/i);
    await auth.unlockWithRecoveryKey(recoveryKey, 'another password 22');
    expect((await loadAll()).data.bookmarks).toHaveLength(1);
  });

  it('recovers after a forgotten password', async () => {
    const { recoveryKey } = await auth.setupVault(PW);
    await saveItems('bookmarks', [buildBookmark({ title: 'T', url: 'https://t.com' })]);
    lockEverywhere();
    await auth.unlockWithRecoveryKey(recoveryKey.toLowerCase(), 'fresh password 123');
    expect((await loadAll()).data.bookmarks).toHaveLength(1);
    lockEverywhere();
    await auth.unlock('fresh password 123');
  });

  it('backs up and restores encrypted data, verifying the password first', async () => {
    await auth.setupVault(PW);
    await saveItems('bookmarks', [buildBookmark({ title: 'Backed up', url: 'https://bk.com' })]);
    const backup = await exportEncryptedBackup();
    expect(backup).not.toContain('bk.com');

    await closeDb();
    globalThis.indexedDB = new IDBFactory();
    lockEverywhere();
    await expect(restoreBackup(backup, 'wrong password!!')).rejects.toThrow(/Sai mật khẩu/);
    expect(await getVaultHeader()).toBeNull();
    await restoreBackup(backup, PW);
    expect((await loadAll()).data.bookmarks[0]?.title).toBe('Backed up');
  });

  it('refuses to erase with the wrong password', async () => {
    await auth.setupVault(PW);
    await expect(auth.eraseAllData('nope nope nope')).rejects.toThrow();
    expect(await getVaultHeader()).not.toBeNull();
    await auth.eraseAllData(PW);
    expect(await getVaultHeader()).toBeNull();
  });
});
