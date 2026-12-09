// The harness's view of a conversation, as the flat list the chat draws.
import type { ConversationView, LiveState } from "@earendil-works/pi-durable";
import type { ChatView, Item } from "../lib/types";

type Block = {
  type: string;
  text?: string;
  id?: string;
  name?: string;
  arguments?: Record<string, unknown>;
  thinking?: string;
  data?: string;
  mimeType?: string;
};
type Message = {
  content: string | Block[];
  stopReason?: string;
  errorMessage?: string;
  toolCallId?: string;
  isError?: boolean;
  details?: { diff?: unknown };
  timestamp?: number;
};

const textOf = (content: string | Block[]) =>
  typeof content === "string"
    ? content
    : content.map((b) => (b.type === "text" ? b.text : "")).join("");

const str = (value: unknown) => (typeof value === "string" ? value : "");

const MAX_INPUT = 4000;
const MAX_OUTPUT = 2000;
const head = (text: string, max = MAX_OUTPUT) =>
  text.length > max ? `${text.slice(0, max)}\n…` : text;
const tail = (text: string) => text.slice(-MAX_OUTPUT);
/** Without the tags Pi wraps its own notes to the model in. */
const plain = (text: string) => text.replace(/^<\/?harness>\n?/gm, "");

const imageIn = (content: Message["content"]) =>
  typeof content === "string"
    ? undefined
    : content.find((block) => block.type === "image");

/** The image a tool call returned, if it did. */
export function imageOf(view: ConversationView, callId: string) {
  for (const entry of view.entries) {
    const message = entry.model?.[0] as Message | undefined;
    if (entry.kind !== "pi.tool-result" || message?.toolCallId !== callId)
      continue;
    const found = imageIn(message.content);
    if (found?.data && found.mimeType)
      return { data: found.data, mimeType: found.mimeType };
  }
}

export function toChatView(view: ConversationView): ChatView {
  const live = view.docs["pi.live"] as LiveState | undefined;
  const items: Item[] = [];
  const calls = new Map<string, { index: number; content: string }>();
  // Text and thinking are named by their place in the turn, which is the same
  // while they stream and once they are committed.
  let turn = "";
  let place = 0;
  let since: number | undefined;

  const addAnswer = (message: Message, streaming: boolean) => {
    if (typeof message.content === "string") return;
    const blocks = message.content;
    blocks.forEach((block, i) => {
      const id = `${turn}:${place++}`;
      if (block.type === "text" && block.text?.trim())
        items.push({ type: "text", id, text: block.text });
      if (block.type === "thinking" && block.thinking?.trim())
        items.push({
          type: "thinking",
          id,
          text: block.thinking,
          running: streaming && i === blocks.length - 1,
        });
      if (block.type === "toolCall" && block.id && block.name) {
        const args = block.arguments ?? {};
        // A path is whole once another argument follows it, or the call ends.
        const keys = Object.keys(args);
        const partial =
          streaming &&
          i === blocks.length - 1 &&
          keys.indexOf("path") === keys.length - 1;
        calls.set(block.id, {
          index: items.length,
          content: str(args.content),
        });
        items.push({
          type: "tool",
          id: block.id,
          name: block.name,
          input: head(
            str(args.path) ||
              str(args.command) ||
              str(args.url) ||
              str(args.text) ||
              (typeof args.ref === "number" ? `[${args.ref}]` : ""),
            MAX_INPUT,
          ),
          status: "running",
          output: "",
          ...(partial && { partial }),
        });
      }
    });
  };

  for (const entry of view.entries) {
    const message = entry.model?.[0] as Message | undefined;
    if (!message) continue;
    if (entry.kind === "pi.user") {
      turn = String(entry.id);
      place = 0;
      since = message.timestamp;
      items.push({ type: "user", id: turn, text: textOf(message.content) });
    } else if (entry.kind === "pi.assistant") {
      addAnswer(message, false);
    } else if (entry.kind === "pi.tool-result" && message.toolCallId) {
      const found = calls.get(message.toolCallId);
      const call = found && items[found.index];
      if (!found || call?.type !== "tool") continue;
      call.status = message.isError ? "error" : "done";
      // Screenshots are watched live in the panel instead.
      if (call.name !== "browser_screenshot" && imageIn(message.content))
        call.image = true;
      // What a finished write or edit shows is the change, not "Successfully…".
      const shown = message.isError
        ? ""
        : call.name === "write"
          ? found.content
          : call.name === "edit"
            ? str(message.details?.diff)
            : "";
      call.output = head(shown || plain(textOf(message.content)));
      // A presented file is its card, not a tool row.
      if (call.name === "present" && !message.isError)
        items[found.index] = { type: "file", id: call.id, path: call.input };
    }
  }

  if (live?.generation?.message)
    addAnswer(live.generation.message as unknown as Message, true);

  for (const slot of live?.tools ?? []) {
    const found = calls.get(slot.callId);
    const call = found && items[found.index];
    if (call?.type === "tool" && call.status === "running")
      call.output = tail(slot.output ?? "");
  }
  const busy = Boolean(live?.run);
  // A call a stopped run left without a result is not still running.
  if (!busy)
    for (const item of items)
      if (item.type === "tool" && item.status === "running")
        item.status = "error";

  const failure = live?.runFailure;
  if (!busy && failure)
    items.push({
      type: "error",
      id: "failure",
      text:
        failure.reason === "aborted"
          ? "Stopped"
          : (failure.detail ?? failure.reason),
    });
  if (live?.generation?.retry)
    items.push({
      type: "error",
      id: "retry",
      text: `Retrying: ${live.generation.retry.error}`,
    });

  return { items, busy, since: busy ? since : undefined };
}
