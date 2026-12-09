"use client";

import {
  ScrollArea as Root,
  ScrollAreaContent,
  ScrollAreaScrollbar,
  ScrollAreaThumb,
  ScrollAreaViewport,
} from "@ui-sdk/react/scroll-area";
import type { ReactNode } from "react";
import { useFollowEnd } from "./use-follow-end";

const bar =
  "p-px opacity-0 transition-opacity duration-150 data-visible:opacity-100";
const thumb = "rounded-full bg-muted-foreground/40";

/**
 * Every scroller in the app: faded edges and a thin thumb over the content
 * that shows while scrolling or pointed at. Give it a height or a `max-h-*`.
 */
export function ScrollArea({
  children,
  className = "",
  contentClassName,
  horizontal,
  stickToEnd,
}: {
  children: ReactNode;
  className?: string;
  contentClassName?: string;
  /** Also scroll what is wider than the area, instead of wrapping it. */
  horizontal?: boolean;
  stickToEnd?: boolean;
}) {
  const viewport = useFollowEnd(stickToEnd);
  return (
    <Root
      type="hover"
      className={`relative flex min-h-0 flex-col ${className}`}
    >
      <ScrollAreaViewport
        ref={viewport}
        className="scroll-fade min-h-0 w-full flex-auto"
      >
        <ScrollAreaContent className={contentClassName}>
          {children}
        </ScrollAreaContent>
      </ScrollAreaViewport>
      <ScrollAreaScrollbar className={`${bar} w-1.5`}>
        <ScrollAreaThumb className={`${thumb} w-full`} />
      </ScrollAreaScrollbar>
      {horizontal && (
        <ScrollAreaScrollbar
          orientation="horizontal"
          className={`${bar} h-1.5`}
        >
          <ScrollAreaThumb className={`${thumb} h-full`} />
        </ScrollAreaScrollbar>
      )}
    </Root>
  );
}
