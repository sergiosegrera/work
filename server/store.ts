// The list of projects and their chats. Transcripts are the harness's; this is
// only what the sidebar needs.
import { Database } from "bun:sqlite";
import { mkdir, stat } from "node:fs/promises";
import { homedir } from "node:os";
import { basename, join, resolve } from "node:path";
import type { Chat, Project } from "../lib/types";
import { HOME, STATE } from "./config";

await mkdir(STATE, { recursive: true });
const db = new Database(join(STATE, "app.sqlite"), {
  create: true,
  strict: true,
});
db.exec(`
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS projects (
    id TEXT PRIMARY KEY, name TEXT NOT NULL, path TEXT NOT NULL UNIQUE
  );
  CREATE TABLE IF NOT EXISTS chats (
    id TEXT PRIMARY KEY,
    projectId TEXT NOT NULL REFERENCES projects(id),
    title TEXT NOT NULL DEFAULT '',
    updated INTEGER NOT NULL
  );
`);

type Row = Omit<Project, "chats">;

const chatsOf = (projectId: string) =>
  db
    .query<Chat, [string]>(
      "SELECT id, title, updated FROM chats WHERE projectId = ? ORDER BY updated DESC",
    )
    .all(projectId);

export const listProjects = (): Project[] =>
  db
    .query<Row, []>("SELECT * FROM projects ORDER BY rowid")
    .all()
    .map((row) => ({ ...row, chats: chatsOf(row.id) }));

export const findProject = (id: string) =>
  db.query<Row, [string]>("SELECT * FROM projects WHERE id = ?").get(id);

export const hasChat = (id: string) =>
  db.query("SELECT 1 FROM chats WHERE id = ?").get(id) !== null;

/**
 * A plain name makes a new folder under HOME; a path (`/…` or `~/…`) opens a
 * folder that already exists.
 */
export async function addProject(input: string): Promise<Project> {
  const existing = /^(~\/|\/)/.test(input);
  if (!existing && (input.startsWith(".") || /[/\\]/.test(input)))
    throw new Error("A project name can't start with a dot or hold slashes.");
  const path = existing
    ? resolve(input.replace(/^~(?=\/)/, homedir()))
    : join(HOME, input);
  const found = listProjects().find((p) => p.path === path);
  if (found) return found;
  if (existing) {
    const info = await stat(path).catch(() => undefined);
    if (!info?.isDirectory()) throw new Error(`No folder at ${path}`);
  } else await mkdir(path, { recursive: true });
  const row = { id: Bun.randomUUIDv7(), name: basename(path) || path, path };
  db.query("INSERT INTO projects VALUES ($id, $name, $path)").run(row);
  return { ...row, chats: [] };
}

export function addChat(projectId: string, id: string): Chat {
  const chat = { id, title: "", updated: Date.now() };
  db.query(
    "INSERT INTO chats (id, projectId, updated) VALUES ($id, $projectId, $updated)",
  ).run({ id, projectId, updated: chat.updated });
  return chat;
}

/** Bump a chat on a new message; its first one names it. */
export function touchChat(id: string, message: string) {
  db.query(
    `UPDATE chats SET updated = $updated,
       title = CASE title WHEN '' THEN $title ELSE title END
     WHERE id = $id`,
  ).run({
    id,
    updated: Date.now(),
    title: message.trim().split("\n")[0].slice(0, 60),
  });
}
