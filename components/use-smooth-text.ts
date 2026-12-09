"use client";

import { useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";

// Tokens land in bursts, so showing them as they arrive reads as a stutter.
// This reveals the text at a steady pace instead: fast enough to drain any
// backlog in about a third of a second, never slower than a reading pace, and
// it keeps going after the stream ends until it has caught up. Only `fresh`
// text is paced; what a reopened chat already had shows at once. From a5o.
const DRAIN_MS = 300;
const MIN_CHARS_PER_S = 80;
// Markdown re-parses on every update; ~30 fps is plenty for text.
const FRAME_MS = 32;

export function useSmoothText(text: string, fresh: boolean) {
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(() => (fresh ? 0 : text.length));
  const shownRef = useRef(shown);
  const target = useRef(text);

  // A reconnect resends the turn from its start: keep only what still matches.
  const prev = target.current;
  if (text !== prev && !text.startsWith(prev.slice(0, shownRef.current))) {
    let i = 0;
    while (i < shownRef.current && text[i] === prev[i]) i++;
    shownRef.current = i;
  }
  target.current = text;

  const behind = shownRef.current < text.length;

  // The loop under way, if any: it reads the text as it grows, so new text
  // never restarts it (that would reset its clock).
  const loop = useRef(0);
  useEffect(
    () => () => {
      cancelAnimationFrame(loop.current);
      loop.current = 0;
    },
    [],
  );

  // On every change of text too: a loop that caught up has stopped, and text
  // arriving in the same render keeps `behind` true, which alone wouldn't
  // start another, leaving the rest unrevealed.
  // biome-ignore lint/correctness/useExhaustiveDependencies: starts one on new text
  useEffect(() => {
    if (!behind || loop.current) return;
    if (reduce) {
      shownRef.current = target.current.length;
      setShown(shownRef.current);
      return;
    }
    let last = performance.now();
    const tick = (now: number) => {
      const dt = now - last;
      if (dt >= FRAME_MS) {
        last = now;
        const full = target.current;
        const backlog = full.length - shownRef.current;
        let next =
          shownRef.current +
          Math.ceil(
            Math.max((backlog * dt) / DRAIN_MS, (MIN_CHARS_PER_S * dt) / 1000),
          );
        // Finish the word rather than cut it in half.
        const space = full.slice(next).search(/\s/);
        if (space >= 0 && space < 12) next += space;
        shownRef.current = Math.min(next, full.length);
        setShown(shownRef.current);
        if (shownRef.current >= full.length) {
          loop.current = 0;
          return;
        }
      }
      loop.current = requestAnimationFrame(tick);
    };
    loop.current = requestAnimationFrame(tick);
  }, [behind, reduce, text]);

  return text.slice(0, Math.min(shown, shownRef.current));
}
