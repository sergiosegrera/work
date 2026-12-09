import { readdir, realpath, stat } from "node:fs/promises";
import { isAbsolute, join, relative, resolve, sep } from "node:path";
import type { ProjectFile } from "../lib/types";

const SKIP = new Set(["node_modules", "__pycache__", "venv", "dist", "build"]);
const LIMIT = 500;

/**
 * The real path of `path` inside `root`, or undefined when it is missing or
 * outside it (also through a symlink).
 */
export async function inside(root: string, path: string) {
  try {
    const base = await realpath(root);
    const target = await realpath(resolve(base, path));
    const rel = relative(base, target);
    if (rel === ".." || rel.startsWith(`..${sep}`) || isAbsolute(rel)) return;
    return { path: target, relative: rel };
  } catch {
    return;
  }
}

/** The project's files, newest first, without hidden files and dependencies. */
export async function listFiles(root: string): Promise<ProjectFile[]> {
  const files: ProjectFile[] = [];
  const queue = [""];
  while (queue.length && files.length < LIMIT) {
    const dir = queue.shift() as string;
    const entries = await readdir(join(root, dir), {
      withFileTypes: true,
    }).catch(() => []);
    for (const entry of entries) {
      if (entry.name.startsWith(".") || entry.name.startsWith("~$")) continue;
      const path = dir ? `${dir}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        if (!SKIP.has(entry.name)) queue.push(path);
      } else if (entry.isFile() && files.length < LIMIT) {
        const info = await stat(join(root, path)).catch(() => undefined);
        if (info) files.push({ path, size: info.size, updated: info.mtimeMs });
      }
    }
  }
  return files.sort((a, b) => b.updated - a.updated);
}
