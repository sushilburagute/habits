import {
  createBackupPayload, decodeBackup, InvalidBackupError, parseJson, restoreBackupPayload,
  serializeBackup, workspaceContent, type HabitBackupPayload,
} from "./backup";
import { ENCRYPTION, encryptBackup, MIN_PASSWORD } from "./backupCrypto";
import { readSetting, writeSetting } from "./backupStatus";

const BASE = "habits:folder-base";
const PREFIX = "habits-sync-";
const invalid = "Incomplete or damaged sync history. Let the folder finish syncing and try again.";
const changed = "The folder or workspace changed. Review the latest copies and try again.";

export type SyncFolder = Pick<FileSystemDirectoryHandle, "keys" | "getFileHandle" | "name" | "removeEntry">;
type Copy = { id: string; payload: HabitBackupPayload; timestamp: number };

async function digest(content: string) {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(content));
  return Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, "0")).join("");
}

// A file names its encrypted contents by hash. Each new revision references
// all heads the user reviewed. Concurrent devices therefore create siblings,
// never a last-writer-wins overwrite of someone else's file.
async function scan(folder: SyncFolder) {
  const parents = new Set<string>();
  const files = new Map<string, File>();
  for await (const name of folder.keys()) {
    if (!name.startsWith(PREFIX)) continue;
    const match = /^habits-sync-([a-f0-9]{64})\.json$/.exec(name);
    if (!match) throw new InvalidBackupError(invalid);
    const id = match[1];
    const file = await (await folder.getFileHandle(name)).getFile();
    const text = await file.text();
    if (await digest(text) !== id) throw new InvalidBackupError(invalid);
    const input = parseJson(text);
    if (!input || typeof input !== "object" || !("encryption" in input) || input.encryption !== ENCRYPTION
      || !("parents" in input) || !Array.isArray(input.parents)) throw new InvalidBackupError(invalid);
    for (const parent of input.parents) parents.add(parent);
    files.set(id, file);
  }
  for (const parent of parents) if (!files.has(parent)) throw new InvalidBackupError(invalid);
  const heads = [...files.keys()].filter(id => !parents.has(id)).sort();
  if (files.size && !heads.length) throw new InvalidBackupError(invalid);
  return { files, heads };
}

async function publish(folder: SyncFolder, data: HabitBackupPayload, password: string, parents: string[]) {
  const encrypted = await encryptBackup(await serializeBackup(data), password, parents);
  const text = JSON.stringify(encrypted);
  const id = await digest(text);
  const name = `${PREFIX}${id}.json`;
  const handle = await folder.getFileHandle(name, { create: true });
  let stream: FileSystemWritableFileStream | undefined;
  try {
    stream = await handle.createWritable();
    await stream.write(text);
    await stream.close();
  } catch (error) {
    await stream?.abort().catch(() => {});
    // getFileHandle creates an empty file before the write stream opens. A
    // failed export must not leave that placeholder blocking all later syncs.
    const file = await handle.getFile().catch(() => undefined);
    if (file?.size === 0) await folder.removeEntry(name).catch(() => {});
    throw error;
  }
  if (await (await handle.getFile()).text() !== text) throw new InvalidBackupError(invalid);
  return id;
}

export async function reviewFolder(folder: SyncFolder, password: string) {
  if (password.trim().length < MIN_PASSWORD) {
    throw new InvalidBackupError(`Use at least ${MIN_PASSWORD} characters for your passphrase.`);
  }
  const local = await createBackupPayload();
  const before = workspaceContent(local);
  const hash = await digest(before);
  const { files, heads } = await scan(folder);
  const copies: Copy[] = [];
  for (const id of heads) {
    const file = files.get(id)!;
    copies.push({ id, timestamp: file.lastModified, payload: await decodeBackup(await file.text(), password) });
  }

  const [baseId, baseHash] = (readSetting(BASE) ?? "").split(":");
  const identical = copies.length === 1 && workspaceContent(copies[0].payload) === before;
  const state = !heads.length ? "new" : identical ? "same"
    : heads.length > 1 ? "conflict"
    : !local.habits.length && copies[0].payload.habits.length ? "pull"
    : heads[0] === baseId ? "push"
    : files.has(baseId) && baseHash === hash ? "pull"
    : "conflict";

  return {
    state, folder: folder.name, local, copies,
    async apply(choice: string) {
      const selected = copies.find(copy => copy.id === choice);
      if (!selected && choice !== "local") throw new InvalidBackupError("Choose a copy to keep.");
      const latest = await scan(folder);
      if (latest.heads.join() !== heads.join() || workspaceContent(await createBackupPayload()) !== before) {
        throw new InvalidBackupError(changed);
      }
      const payload = selected?.payload ?? local;
      let id = identical ? heads[0] : selected?.id;
      if (!id || heads.length > 1) id = await publish(folder, payload, password, heads);
      if (selected && !identical) await restoreBackupPayload(payload, before);
      writeSetting(BASE, `${id}:${await digest(workspaceContent(payload))}`);
    },
  } as const;
}

export type FolderReview = Awaited<ReturnType<typeof reviewFolder>>;
