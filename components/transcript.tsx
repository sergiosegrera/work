"use client";

import { motion } from "motion/react";
import { type ReactNode, useState } from "react";
import type { ChatView, Item } from "@/lib/types";
import { FileCards } from "./file-cards";
import { Markdown } from "./markdown";
import { useMarkerEnter } from "./motion";
import { type Step, StepRow, Steps } from "./steps";
import { Thumbnails } from "./thumbnails";
import type { Tool } from "./tool-call";
import { useSmoothText } from "./use-smooth-text";

type File = Extract<Item, { type: "file" }>;

export function Transcript({
  chatId,
  projectId,
  view,
  onOpenFile,
}: {
  chatId: string;
  projectId: string;
  view: ChatView;
  onOpenFile: (path: string) => void;
}) {
  // What was here when the chat opened; anything later is new and animates.
  const [initial] = useState(() => new Set(view.items.map((item) => item.id)));
  // Thinking and tool calls fold into one group per consecutive run; anything
  // else ends the run and flows inline.
  const nodes: ReactNode[] = [];
  let run: Step[] = [];
  const prompt = view.items.findLast((item) => item.type === "user");
  let latest = !prompt;
  const flush = (trailing: boolean) => {
    if (!run.length) return;
    const live = trailing && view.busy;
    nodes.push(
      // A lone step needs no group around it: its own row says it all.
      run.length === 1 ? (
        <StepRow key={run[0].id} {...run[0]} />
      ) : (
        <Steps
          key={`steps:${run[0].id}`}
          steps={run}
          running={
            live ||
            run.some((s) =>
              s.type === "thinking" ? s.running : s.status === "running",
            )
          }
          enter={!live}
        />
      ),
    );
    // What the run's steps looked at stays in view, outside the fold.
    const seen = run.filter((s) => s.type === "tool" && s.image === true);
    if (seen.length)
      nodes.push(
        <Thumbnails
          key={`images:${run[0].id}`}
          chatId={chatId}
          steps={seen as Tool[]}
          live={latest && view.busy}
        />,
      );
    run = [];
  };

  // Files presented one after another sit side by side.
  let files: File[] = [];
  const flushFiles = () => {
    if (!files.length) return;
    nodes.push(
      <FileCards
        key={`files:${files[0].id}`}
        projectId={projectId}
        files={files}
        onOpenFile={onOpenFile}
      />,
    );
    files = [];
  };

  for (const item of view.items) {
    if (item.type === "file") {
      flush(false);
      files.push(item);
      continue;
    }
    flushFiles();
    // A file being presented is never folded away: it's the point of the turn.
    if (
      item.type === "thinking" ||
      (item.type === "tool" && item.name !== "present")
    ) {
      run.push(item);
      continue;
    }
    flush(false);
    if (item === prompt) latest = true;
    nodes.push(
      <Message
        key={item.id}
        item={item}
        fresh={!initial.has(item.id)}
        onOpenFile={onOpenFile}
      />,
    );
  }
  flushFiles();
  flush(true);
  return nodes;
}

function Message({
  item,
  fresh,
  onOpenFile,
}: {
  item: Exclude<Item, { type: "thinking" | "file" }>;
  fresh: boolean;
  onOpenFile: (path: string) => void;
}) {
  const enter = useMarkerEnter();
  switch (item.type) {
    case "user":
      return (
        <motion.p
          {...(fresh ? enter : { initial: false })}
          className="my-2 max-w-[85%] self-end whitespace-pre-wrap rounded-xl rounded-br-sm bg-muted px-3 py-2"
        >
          {item.text}
        </motion.p>
      );
    case "text":
      return <Answer text={item.text} fresh={fresh} onOpenFile={onOpenFile} />;
    case "tool":
      return <StepRow {...item} />;
    case "error":
      return <p className="text-destructive text-xs">{item.text}</p>;
  }
}

function Answer({
  text,
  fresh,
  onOpenFile,
}: {
  text: string;
  fresh: boolean;
  onOpenFile: (path: string) => void;
}) {
  const shown = useSmoothText(text, fresh);
  return <Markdown onOpenFile={onOpenFile}>{shown}</Markdown>;
}
