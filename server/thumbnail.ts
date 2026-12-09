import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";

/**
 * A PNG of the file's first page, drawn by macOS Quick Look. Undefined where
 * there is no Quick Look, or it can't draw this kind of file.
 */
export async function thumbnail(path: string) {
  if (!Bun.which("qlmanage")) return;
  const out = await mkdtemp(join(tmpdir(), "thumbnail-"));
  try {
    await Bun.spawn(["qlmanage", "-t", "-s", "320", "-o", out, path], {
      stdout: "ignore",
      stderr: "ignore",
      // It can hang on a file it fails to read.
      timeout: 8000,
    }).exited;
    const png = Bun.file(join(out, `${basename(path)}.png`));
    return (await png.exists()) ? await png.bytes() : undefined;
  } finally {
    await rm(out, { recursive: true, force: true });
  }
}
