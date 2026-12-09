"use client";

import { ResizableHandle, ResizablePanel } from "@ui-sdk/react/resizable";
import { animate, motion, usePresence, useReducedMotion } from "motion/react";
import { type ReactNode, useLayoutEffect, useRef } from "react";

/**
 * The side panel, sliding open and shut. Its content keeps its full width
 * throughout, so documents are uncovered instead of reflowing on every frame.
 */
export function SidePanel({
  view,
  children,
}: {
  /** What it shows; a change fades the new content in. */
  view: string;
  children: ReactNode;
}) {
  const [present, remove] = usePresence();
  const reduce = useReducedMotion();
  const content = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const inner = content.current;
    const panel = inner?.parentElement;
    const group = panel?.parentElement;
    if (!inner || !panel || !group) return;
    const size =
      getComputedStyle(panel).getPropertyValue("--resizable-panel-size") ||
      "55%";
    inner.style.width = `${(group.clientWidth * Number.parseFloat(size)) / 100}px`;
    const controls = animate(
      panel,
      { "--panel-open": present ? 1 : 0 },
      reduce
        ? { duration: 0 }
        : { type: "spring", visualDuration: 0.25, bounce: 0 },
    );
    void controls.then(() => {
      if (present) inner.style.width = "";
      else remove?.();
    });
    return () => controls.stop();
  }, [present, remove, reduce]);

  return (
    <>
      <ResizableHandle
        aria-label="Resize side panel"
        className="w-2 shrink-0 cursor-col-resize rounded-full outline-none focus-visible:bg-border"
      />
      <ResizablePanel
        defaultSize={55}
        minSize={30}
        className="side-panel flex min-w-0 overflow-hidden"
      >
        <div ref={content} className="flex w-full shrink-0 flex-col py-2 pr-2">
          <motion.div
            key={view}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.15 }}
            className="flex min-h-0 flex-1 flex-col"
          >
            {children}
          </motion.div>
        </div>
      </ResizablePanel>
    </>
  );
}
