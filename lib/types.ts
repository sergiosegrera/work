// What the agent server sends the browser.

export type Chat = { id: string; title: string; updated: number };

export type Project = {
  id: string;
  name: string;
  path: string;
  chats: Chat[];
};

export type ProjectFile = { path: string; size: number; updated: number };

export type Item =
  | { type: "user"; id: string; text: string }
  | { type: "text"; id: string; text: string }
  | { type: "thinking"; id: string; text: string; running: boolean }
  | {
      type: "tool";
      id: string;
      name: string;
      /** The path or command it was called with. */
      input: string;
      status: "running" | "done" | "error";
      /** The model is still writing the path in `input`. */
      partial?: true;
      /** What it printed; for a write, what it wrote; for an edit, the diff. */
      output: string;
      /** It returned an image, served at the chat's images/:id. */
      image?: boolean;
    }
  | { type: "file"; id: string; path: string }
  | { type: "error"; id: string; text: string };

export type ChatView = {
  items: Item[];
  busy: boolean;
  /** When the message being worked on was sent. */
  since?: number;
};

/** What the agent's browser shows: its address and a JPEG, in base64. */
export type BrowserFrame = { url: string; frame: string };
