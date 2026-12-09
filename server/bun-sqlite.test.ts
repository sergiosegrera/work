import { describe, expect, it } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { BACKGROUND_CONTEXT as ctx } from "@earendil-works/chord/context";
import { SqliteStorage } from "@earendil-works/pi-durable/storage/sqlite";
import { registerStorageConformance } from "@earendil-works/pi-durable/testing";
import { bunSqliteDatabase } from "./bun-sqlite";

registerStorageConformance(
  { describe, expect, it },
  "bun:sqlite storage",
  async (use) => {
    const dir = await mkdtemp(join(tmpdir(), "work-"));
    const storage = await SqliteStorage.open(
      bunSqliteDatabase(join(dir, "db.sqlite")),
    );
    try {
      await use(storage);
    } finally {
      await storage.close(ctx);
      await rm(dir, { recursive: true, force: true });
    }
  },
);
