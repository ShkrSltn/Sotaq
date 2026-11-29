import crypto from 'node:crypto';

const DEV_FALLBACK = 'sotaq_local_dev_jwt_secret_please_replace_in_prod_9f8a7c6b';

function getEncryptionKey(): Buffer {
  const dedicated = process.env.AI_ENCRYPTION_KEY?.trim();
  const baseSecret =
    dedicated && dedicated.length >= 16
      ? dedicated
      : `${process.env.JWT_SECRET?.trim() || DEV_FALLBACK}:sotaq-ai-aes256gcm-v1`;
  return crypto.createHash('sha256').update(baseSecret).digest();
}

export function encryptSecret(plaintext: string): string {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${iv.toString('base64url')}.${authTag.toString('base64url')}.${encrypted.toString('base64url')}`;
}

export function decryptSecret(payload: string): string {
  const parts = payload.split('.');
  if (parts.length !== 3) {
    throw new Error('Corrupted encrypted secret payload');
  }
  const [ivB64, tagB64, dataB64] = parts;
  const key = getEncryptionKey();
  const iv = Buffer.from(ivB64, 'base64url');
  const authTag = Buffer.from(tagB64, 'base64url');
  const encrypted = Buffer.from(dataB64, 'base64url');

  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(authTag);
  const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
  return decrypted.toString('utf8');
}

export function maskApiKey(last4: string | null | undefined): string | null {
  if (!last4) return null;
  return `sk-••••${last4}`;
}
