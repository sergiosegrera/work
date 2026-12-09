"use client";

import { useReducedMotion } from "motion/react";
import { useEffect, useRef } from "react";

/**
 * Keeps a scroller at its end while it grows, easing down rather than jumping
 * a line at a time. Scrolling up lets go; returning to the end holds on again.
 * From a5o.
 */
export function useFollowEnd(enabled = false) {
  const viewport = useRef<HTMLDivElement>(null);
  const reduce = useRef(false);
  reduce.current = useReducedMotion() ?? false;

  useEffect(() => {
    const el = viewport.current;
    const content = el?.firstElementChild;
    if (!enabled || !el || !content) return;
    let pinned = true;
    let lastTop = el.scrollTop;
    // Opening lands on the end at once.
    let first = true;
    let frame = 0;
    const gap = () => el.scrollHeight - el.clientHeight - el.scrollTop;
    const onScroll = () => {
      // Our own scrolls only go down, so moving up is the user leaving.
      if (el.scrollTop < lastTop && gap() > 1) pinned = false;
      else if (gap() < 32) pinned = true;
      lastTop = el.scrollTop;
    };
    const follow = () => {
      frame = 0;
      if (!pinned || gap() < 1) return;
      el.scrollTop += Math.ceil(gap() * 0.2);
      frame = requestAnimationFrame(follow);
    };
    const observer = new ResizeObserver(() => {
      // Content that shrank to the end fires no scroll event.
      if (gap() <= 1) pinned = true;
      if (!pinned) return;
      if (first || reduce.current) el.scrollTop = el.scrollHeight;
      else if (!frame) frame = requestAnimationFrame(follow);
      // The transcript arrives after the empty scroller is first measured.
      if (content.childElementCount) first = false;
    });
    observer.observe(content);
    observer.observe(el);
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      el.removeEventListener("scroll", onScroll);
    };
  }, [enabled]);

  return viewport;
}
