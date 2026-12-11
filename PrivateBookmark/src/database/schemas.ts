import type { StoreName } from '@/types';

export const DB_NAME = 'private-bookmark-vault';
export const DB_VERSION = 1;

export const DATA_STORES: readonly StoreName[] = ['bookmarks', 'folders', 'rules', 'history'];
export const META_STORE = 'meta';
export const VAULT_META_KEY = 'vault';

/** Encrypted blob. Nothing about the plaintext is stored next to it except the random record id. */
export interface EncryptedBlob {
  /** Algorithm/format version – lets future releases migrate. */
  v: number;
  /** base64 IV (12 random bytes) */
  iv: string;
  /** base64 ciphertext (includes GCM tag) */
  ct: string;
}

export interface EncryptedRecord extends EncryptedBlob {
  id: string;
}

export interface VaultHeader {
  version: number;
  createdAt: number;
  kdf: { name: 'PBKDF2'; hash: 'SHA-256'; iterations: number; salt: string };
  /** DEK wrapped (AES-GCM) with the KEK derived from the master password. */
  wrappedDek: EncryptedBlob;
  /** DEK wrapped with a KEK derived (HKDF) from the recovery key. Optional. */
  recovery?: { salt: string; wrappedDek: EncryptedBlob; createdAt: number };
}

export type MetaRecord = { key: string; value: VaultHeader };

export interface BackupFile {
  format: 'pbm-encrypted-backup';
  version: 1;
  exportedAt: number;
  header: VaultHeader;
  records: Record<StoreName, EncryptedRecord[]>;
}
