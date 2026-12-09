"use client";

// A tool call as a5o shows it: a quiet footnote row, not a card, that opens to
// what it ran, read, wrote or changed.
import {
  CameraIcon,
  FileIcon,
  FilePenIcon,
  FileTextIcon,
  GlobeIcon,
  KeyboardIcon,
  LoaderIcon,
  type LucideIcon,
  MousePointerClickIcon,
  SparklesIcon,
  SquareTerminalIcon,
  XIcon,
} from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { type ComponentType, useState } from "react";
import { highlighter, langOf } from "@/lib/highlight";
import type { Item } from "@/lib/types";
import {
  CommandIcon,
  ReadingIcon,
  ThinkingIcon,
  TypingIcon,
  WritingIcon,
} from "./icons";
import { useMarkerEnter } from "./motion";
import { ScrollArea } from "./scroll-area";

export type Tool = Extract<Item, { type: "tool" }>;

type Meta = {
  icon: LucideIcon;
  /** Moves while the call runs; without one, a spinner does. */
  live?: ComponentType<{ className?: string }>;
  running: string;
  done: string;
  /** The labels' verbs, for a call shown with its path or command. */
  verbs?: [running: string, done: string];
};

const META: Record<string, Meta> = {
  read: {
    icon: FileTextIcon,
    live: ReadingIcon,
    running: "Reading a file",
    done: "Read a file",
    verbs: ["Reading", "Read"],
  },
  write: {
    icon: FilePenIcon,
    live: WritingIcon,
    running: "Writing a file",
    done: "Wrote a file",
    verbs: ["Writing", "Wrote"],
  },
  edit: {
    icon: FilePenIcon,
    live: WritingIcon,
    running: "Editing a file",
    done: "Edited a file",
    verbs: ["Editing", "Edited"],
  },
  bash: {
    icon: SquareTerminalIcon,
    live: CommandIcon,
    running: "Running a command",
    done: "Ran a command",
    verbs: ["Running", "Ran"],
  },
  browser_open: {
    icon: GlobeIcon,
    running: "Opening a page",
    done: "Opened a page",
    verbs: ["Opening", "Opened"],
  },
  browser_read: {
    icon: GlobeIcon,
    running: "Reading the page",
    done: "Read the page",
  },
  browser_click: {
    icon: MousePointerClickIcon,
    running: "Clicking",
    done: "Clicked",
    verbs: ["Clicking", "Clicked"],
  },
  browser_type: {
    icon: KeyboardIcon,
    live: TypingIcon,
    running: "Typing",
    done: "Typed",
    verbs: ["Typing", "Typed"],
  },
  browser_screenshot: {
    icon: CameraIcon,
    running: "Taking a screenshot",
    done: "Took a screenshot",
  },
  present: {
    icon: FileIcon,
    running: "Preparing a file to show",
    done: "Presented a file",
    verbs: ["Preparing", "Presented"],
  },
};

export const metaFor = (name: string): Meta =>
  META[name] ?? {
    icon: SparklesIcon,
    live: ThinkingIcon,
    running: `Running ${name.replace(/_/g, " ")}`,
    done: name.replace(/_/g, " "),
  };

export function ToolRow({ name, input, status }: Tool) {
  const meta = metaFor(name);
  const Icon = meta.icon;
  const Live = meta.live;
  const reduce = useReducedMotion();
  const running = status === "running";
  return (
    <span className="flex min-w-0 items-center gap-2 text-muted-foreground text-xs">
      {running ? (
        Live ? (
          <Live className="size-3" />
        ) : (
          <LoaderIcon className="size-3 shrink-0 animate-spin" />
        )
      ) : (
        <Icon className="size-3 shrink-0 opacity-70" />
      )}
      {meta.verbs && input ? (
        <span className="row-label flex min-w-0 items-baseline gap-1.5 tracking-tight">
          <span className="flex-none">{meta.verbs[running ? 0 : 1]}</span>
          <span className="truncate font-mono text-2xs" title={input}>
            {input.split("\n")[0]}
          </span>
        </span>
      ) : (
        <span className="row-label flex-none tracking-tight">
          {running ? meta.running : meta.done}
        </span>
      )}
      {/* Only a failure is marked; a finished call needs no check. */}
      {status === "error" && (
        <motion.span
          initial={{ opacity: 0, scale: reduce ? 1 : 0.6 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ type: "spring", stiffness: 500, damping: 28 }}
          className="inline-flex"
        >
          <XIcon className="size-3 shrink-0 text-destructive" />
        </motion.span>
      )}
    </span>
  );
}

export function ToolCall(tool: Tool) {
  const { name, input, output, status } = tool;
  const [open, setOpen] = useState(false);
  const enter = useMarkerEnter();
  const blocks: Block[] =
    name === "bash"
      ? [{ text: input, lang: "shell" }, { text: output }]
      : [
          {
            text: output,
            lang:
              status === "error"
                ? undefined
                : name === "edit"
                  ? "diff"
                  : langOf(input),
          },
        ];
  const shown = name === "present" ? [] : blocks.filter((b) => b.text.trim());

  return (
    <motion.div {...enter} className="step px-0.5 py-1">
      {shown.length ? (
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
          className="flex w-fit max-w-full cursor-pointer rounded-lg text-left hover:[&_.row-label]:text-foreground"
        >
          <ToolRow {...tool} />
        </button>
      ) : (
        <ToolRow {...tool} />
      )}
      {open && shown.length > 0 && <Preview blocks={shown} />}
    </motion.div>
  );
}

type Block = { text: string; lang?: string };

/** Stacked blocks of code, highlighted when `lang` is given, and plain output. */
function Preview({ blocks }: { blocks: Block[] }) {
  return (
    <div className="mt-1.5 ml-5 overflow-hidden rounded-lg border border-border text-2xs leading-relaxed">
      {blocks.map((block, i) => (
        <div
          // biome-ignore lint/suspicious/noArrayIndexKey: fixed blocks
          key={i}
          className={`border-border not-first:border-t ${block.lang ? "bg-muted" : ""}`}
        >
          {block.lang ? (
            <ScrollArea horizontal className="max-h-48">
              <div
                className="[&_pre]:p-2.5 [&_pre]:font-mono"
                // biome-ignore lint/security/noDangerouslySetInnerHtml: the highlighter escapes the source
                dangerouslySetInnerHTML={{
                  __html: highlighter.highlight(block.text, {
                    lang: block.lang,
                  }).html,
                }}
              />
            </ScrollArea>
          ) : (
            <ScrollArea className="max-h-32">
              <pre className="whitespace-pre-wrap p-2.5 font-mono text-muted-foreground">
                {block.text.trim()}
              </pre>
            </ScrollArea>
          )}
        </div>
      ))}
    </div>
  );
}
