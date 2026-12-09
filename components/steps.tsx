"use client";

// A run of thinking and tool calls, folded into one row, as in a5o.
import {
  Collapsible,
  CollapsiblePanel,
  CollapsibleTrigger,
} from "@ui-sdk/react/collapsible";
import type { LucideIcon } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { formatWorked } from "@/lib/duration";
import type { Item } from "@/lib/types";
import { Markdown } from "./markdown";
import { useMarkerEnter } from "./motion";
import { ScrollArea } from "./scroll-area";
import { metaFor, ToolCall, ToolRow } from "./tool-call";

export type Step = Extract<Item, { type: "thinking" | "tool" }>;

// A transcript carries no timings, so they are measured while a step runs on
// screen, and kept for as long as the page is open.
const durations = new Map<string, number>();

function useDuration(id: string, running: boolean) {
  const started = useRef<number>(undefined);
  const [seconds, setSeconds] = useState(() => durations.get(id));
  useEffect(() => {
    if (running) {
      started.current ??= Date.now();
    } else if (started.current !== undefined) {
      const measured = Math.max(
        1,
        Math.round((Date.now() - started.current) / 1000),
      );
      durations.set(id, measured);
      setSeconds(measured);
    }
  }, [id, running]);
  return seconds;
}

const thoughtFor = (seconds?: number) =>
  seconds
    ? `Thought for ${seconds} second${seconds === 1 ? "" : "s"}`
    : "Thought";

/** The model's thinking: a footnote that opens to what it thought. */
function Reasoning({ id, text, running }: Extract<Item, { type: "thinking" }>) {
  const [open, setOpen] = useState(false);
  const seconds = useDuration(id, running);
  const enter = useMarkerEnter();
  const reduce = useReducedMotion();
  return (
    <motion.div {...enter} className="step py-1">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex w-fit cursor-pointer rounded-lg px-0.5 text-muted-foreground text-xs tracking-tight hover:text-foreground"
      >
        {running ? (
          <span className="text-shimmer">Thinking</span>
        ) : (
          thoughtFor(seconds)
        )}
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: reduce ? 0 : 0.2, ease: "easeOut" }}
            className="overflow-hidden"
          >
            <div className="mt-1.5 ml-5 rounded-lg border border-border text-2xs text-muted-foreground leading-relaxed">
              <ScrollArea className="max-h-48" contentClassName="p-2.5">
                <Markdown>{text}</Markdown>
              </ScrollArea>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

export const StepRow = (step: Step) =>
  step.type === "thinking" ? <Reasoning {...step} /> : <ToolCall {...step} />;

const MAX_ICONS = 4;

/** The tools a group used, as small overlapping icons. */
function IconStack({ icons }: { icons: LucideIcon[] }) {
  const unique = [...new Set(icons)];
  if (!unique.length) return null;
  return (
    <span aria-hidden="true" className="flex shrink-0 items-center">
      {unique.slice(0, MAX_ICONS).map((Icon, i) => (
        <span
          // biome-ignore lint/suspicious/noArrayIndexKey: a fixed, deduplicated list
          key={i}
          className="-ml-1 flex size-4 items-center justify-center rounded-sm bg-border ring-2 ring-background first:ml-0"
          style={{ zIndex: MAX_ICONS - i }}
        >
          <Icon className="size-2.5 text-foreground/70" />
        </span>
      ))}
      {unique.length > MAX_ICONS && (
        <span className="ml-1 text-2xs">+{unique.length - MAX_ICONS}</span>
      )}
    </span>
  );
}

/** What a finished group did, in its tools' own past-tense words. */
function summarize(steps: Step[]) {
  const done = [
    ...new Set(
      steps.flatMap((s) => (s.type === "tool" ? metaFor(s.name).done : [])),
    ),
  ];
  if (!done.length) return "Thought";
  const shown = done
    .slice(0, 2)
    .map((d, i) => (i ? d.charAt(0).toLowerCase() + d.slice(1) : d));
  const rest = done.length - shown.length;
  return rest ? `${shown.join(", ")} and ${rest} more` : shown.join(" and ");
}

export function Steps({
  steps,
  running,
  enter: entering,
}: {
  steps: Step[];
  /** A step is in flight, or the turn goes on and nothing follows yet. */
  running: boolean;
  /** Off when it takes the place of a lone step's row on screen. */
  enter: boolean;
}) {
  const enter = useMarkerEnter();
  const reduce = useReducedMotion();
  const seconds = useDuration(`steps:${steps[0].id}`, running);
  const current = steps.findLast((s) =>
    s.type === "thinking" ? s.running : s.status === "running",
  );
  const tools = steps.filter((s) => s.type === "tool");
  const label = running
    ? current
      ? "Thinking"
      : "Working"
    : seconds
      ? tools.length
        ? `Worked for ${formatWorked(seconds)}`
        : thoughtFor(seconds)
      : summarize(steps);

  return (
    <motion.div {...(entering ? enter : { initial: false })}>
      <Collapsible>
        <CollapsibleTrigger className="flex w-fit max-w-full cursor-pointer rounded-lg px-0.5 py-1 text-left hover:[&_.row-label]:text-foreground">
          {/* While a tool runs, the closed group shows its row as it is. */}
          {running && current?.type === "tool" ? (
            <motion.span
              key={current.id}
              initial={{ opacity: 0, y: reduce ? 0 : 4 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex min-w-0"
            >
              <ToolRow {...current} />
            </motion.span>
          ) : (
            <span className="flex items-center gap-2 text-muted-foreground text-xs tracking-tight">
              {!running && (
                <IconStack icons={tools.map((t) => metaFor(t.name).icon)} />
              )}
              <span className={running ? "text-shimmer" : "row-label"}>
                {label}
              </span>
            </span>
          )}
        </CollapsibleTrigger>
        {/* Kept mounted, so thinking is timed while the group is closed. */}
        <CollapsiblePanel keepMounted className="steps-panel">
          <div className="flex flex-col pt-0.5 pb-1 pl-4 *:py-0.5!">
            {steps.map((step) => (
              <StepRow key={step.id} {...step} />
            ))}
          </div>
        </CollapsiblePanel>
      </Collapsible>
    </motion.div>
  );
}
