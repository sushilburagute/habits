export class InvalidBackupError extends Error {}
export class PasswordRequiredError extends InvalidBackupError {}

const encoder = new TextEncoder();
export const ENCRYPTION = "habits-aes-gcm-v1";
export const MIN_PASSWORD = 12;

// Format v1 fixes the KDF parameters. Input files cannot increase the work factor.
async function deriveKey(password: string, salt: Uint8Array<ArrayBuffer>) {
  const raw = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", iterations: 600_000, salt },
    raw, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]
  );
}

function encode(bytes: Uint8Array) {
  const chunks: string[] = [];
  for (let i = 0; i < bytes.length; i += 8192) {
    chunks.push(String.fromCharCode(...bytes.subarray(i, i + 8192)));
  }
  return btoa(chunks.join(""));
}

function decode(text: unknown) {
  if (typeof text !== "string") throw new InvalidBackupError("Missing encrypted data.");
  const binary = atob(text);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

export async function encryptBackup(text: string, password: string, parents?: string[]) {
  if (password.trim().length < MIN_PASSWORD) {
    throw new InvalidBackupError(`Use at least ${MIN_PASSWORD} characters for your passphrase.`);
  }
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(password, salt);
  const additionalData = encoder.encode(parents ? JSON.stringify(parents) : "");
  const data = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData }, key, encoder.encode(text));
  return { encryption: ENCRYPTION, parents, salt: encode(salt), iv: encode(iv), data: encode(new Uint8Array(data)) };
}

export async function decryptBackup(input: Record<string, unknown>, password?: string) {
  if (input.encryption !== ENCRYPTION) throw new InvalidBackupError("Unknown encryption format.");
  if (!password) throw new PasswordRequiredError("Enter your backup passphrase.");
  try {
    const salt = decode(input.salt);
    const iv = decode(input.iv);
    const data = decode(input.data);
    if (salt.length !== 16 || iv.length !== 12 || data.length < 16) throw new Error();
    const key = await deriveKey(password, salt);
    const additionalData = encoder.encode(input.parents === undefined ? "" : JSON.stringify(input.parents));
    const clear = await crypto.subtle.decrypt({ name: "AES-GCM", iv, additionalData }, key, data);
    return new TextDecoder().decode(clear);
  } catch {
    throw new InvalidBackupError("Cannot unlock this file. Check your passphrase and file integrity.");
  }
}
