"use client";

import { Textarea } from "@ui-sdk/react/textarea";
import { ArrowUpIcon, SquareIcon } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { post } from "@/lib/api";
import type { ChatView } from "@/lib/types";
import { type Activity, latestActivity } from "./agent-activity";
import { IconButton } from "./icon-button";
import { ScrollArea } from "./scroll-area";
import { Transcript } from "./transcript";
import { WorkedFor } from "./worked-for";

/** What the agent is doing, for the side panel to follow. */
export type Agent = Activity & {
  busy: boolean;
  /** It happened while the chat was open. */
  fresh: boolean;
};

/** The chat's live view, and the ids it had when it was opened. */
function useChat(chatId: string) {
  const [view, setView] = useState<ChatView>();
  const initial = useRef<Set<string>>(undefined);

  useEffect(() => {
    // EventSource reconnects by itself, and every message is the whole view.
    const events = new EventSource(`/api/chats/${chatId}/events`);
    events.onmessage = (event) => {
      const next = JSON.parse(event.data) as ChatView;
      initial.current ??= new Set(next.items.map((item) => item.id));
      setView(next);
    };
    return () => events.close();
  }, [chatId]);

  return { view, initial: initial.current };
}

export function Chat({
  chatId,
  projectId,
  projectName,
  following,
  onFollow,
  onAgent,
  onOpenFile,
  onBrowsed,
  onSent,
}: {
  chatId: string;
  projectId: string;
  projectName: string;
  /** The side panel is following the agent. */
  following: boolean;
  onFollow: () => void;
  onAgent: (agent?: Agent) => void;
  onOpenFile: (path: string) => void;
  /** The agent has used its browser. */
  onBrowsed: () => void;
  onSent: () => void;
}) {
  const { view, initial } = useChat(chatId);
  const [text, setText] = useState("");
  const [error, setError] = useState<string>();

  const activity = view && latestActivity(view.items);
  const busy = view?.busy ?? false;
  const browsed = view?.items.some(
    (item) => item.type === "tool" && item.name === "browser_open",
  );

  useEffect(() => {
    if (browsed) onBrowsed();
  }, [browsed, onBrowsed]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: `activity` is rebuilt on every render; these say when it changed
  useEffect(() => {
    onAgent(
      activity && { ...activity, busy, fresh: !initial?.has(activity.id) },
    );
  }, [activity?.id, activity?.running, busy, onAgent]);

  const send = async () => {
    const message = text.trim();
    if (!message) return;
    setText("");
    setError(undefined);
    // A new message is followed again.
    onFollow();
    try {
      await post(`/api/chats/${chatId}/messages`, {
        text: message,
        requestId: crypto.randomUUID(),
      });
      onSent();
    } catch (e) {
      setText(message);
      setError((e as Error).message);
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <ScrollArea
        stickToEnd
        className="flex-1"
        contentClassName="mx-auto flex max-w-2xl flex-col gap-2 px-4 py-4"
      >
        {view && (
          <Transcript
            chatId={chatId}
            projectId={projectId}
            view={view}
            onOpenFile={onOpenFile}
          />
        )}
      </ScrollArea>
      <div className="mx-auto w-full max-w-2xl px-4 pb-4">
        <div className="mb-1.5 flex h-4 items-center gap-3 px-1">
          <WorkedFor busy={view?.busy ?? false} since={view?.since} />
          {error && <p className="text-destructive text-xs">{error}</p>}
          <AnimatePresence>
            {!following && busy && activity && (
              <motion.button
                type="button"
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 4 }}
                transition={{ duration: 0.15 }}
                onClick={onFollow}
                className="ml-auto rounded-full border border-border px-2.5 py-0.5 text-muted-foreground text-xs hover:text-foreground"
              >
                Follow agent
              </motion.button>
            )}
          </AnimatePresence>
        </div>
        <div className="flex items-end gap-2 rounded-xl border border-border bg-muted p-2">
          <Textarea
            autoFocus
            autoResize
            rows={1}
            aria-label="Message"
            placeholder={`Work on ${projectName}…`}
            value={text}
            onValueChange={setText}
            submitShortcut="enter"
            onSubmit={send}
            className="max-h-48 min-h-7 flex-1 resize-none bg-transparent px-1 py-1 outline-none"
          />
          {view?.busy && !text.trim() ? (
            <IconButton
              label="Stop"
              onClick={() => post(`/api/chats/${chatId}/stop`)}
            >
              <SquareIcon />
            </IconButton>
          ) : (
            <IconButton label="Send" onClick={send} disabled={!text.trim()}>
              <ArrowUpIcon />
            </IconButton>
          )}
        </div>
      </div>
    </div>
  );
}
