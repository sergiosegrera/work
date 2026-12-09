import { langOf } from "@/lib/highlight";
import type { Item } from "@/lib/types";

/** Where the agent is working: a file it writes or presents, or its browser. */
export type Activity = {
  id: string;
  file?: string;
  browser?: boolean;
  running: boolean;
};

/** Source the agent writes along the way; a page or picture is for looking at. */
const isCode = (path: string) =>
  !/\.(html?|svg)$/i.test(path) && Boolean(langOf(path));

/**
 * The newest such place since the last message. Writing code is not one: it
 * shows only if the agent presents it.
 */
export function latestActivity(items: Item[]): Activity | undefined {
  for (let i = items.length - 1; i >= 0; i--) {
    const item = items[i];
    if (item.type === "user") return;
    if (item.type === "file")
      return { id: item.id, file: item.path, running: false };
    if (item.type !== "tool") continue;
    const running = item.status === "running";
    if (item.name.startsWith("browser_"))
      return { id: item.id, browser: true, running };
    if (
      (item.name === "write" || item.name === "edit") &&
      item.input &&
      !item.partial &&
      !isCode(item.input)
    )
      return { id: item.id, file: item.input, running };
  }
}
