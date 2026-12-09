"use client";

// A few icons from lucide-animated: the sidebar's move when pointed at, a
// tool's moves while it runs. Added with
// `bunx --bun shadcn add @lucide-animated/<name>`.
import { useReducedMotion } from "motion/react";
import {
  type ForwardRefExoticComponent,
  type RefAttributes,
  useEffect,
  useRef,
} from "react";
import { FilePenLineIcon } from "./file-pen-line";
import { FileTextIcon } from "./file-text";
import { FolderPlusIcon } from "./folder-plus";
import { KeyboardIcon } from "./keyboard";
import { SparklesIcon } from "./sparkles";
import { SquarePenIcon } from "./square-pen";
import { TerminalIcon } from "./terminal";

type Handle = { startAnimation: () => void; stopAnimation: () => void };
type Source = ForwardRefExoticComponent<RefAttributes<Handle>>;

/** How long a running tool's icon moves, and then rests. */
const BEAT = 800;

function animated(Icon: Source, when: "hover" | "always") {
  return function AnimatedIcon({
    className = "size-4",
  }: {
    className?: string;
  }) {
    const box = useRef<HTMLSpanElement>(null);
    const icon = useRef<Handle>(null);
    const reduce = useReducedMotion();
    useEffect(() => {
      if (reduce) return;
      const start = () => icon.current?.startAnimation();
      const stop = () => icon.current?.stopAnimation();
      if (when === "always") {
        let moving = true;
        start();
        const timer = setInterval(() => {
          moving = !moving;
          if (moving) start();
          else stop();
        }, BEAT);
        return () => clearInterval(timer);
      }
      // The whole button is the target, not just the drawing.
      const target = box.current?.closest("button");
      target?.addEventListener("pointerenter", start);
      target?.addEventListener("pointerleave", stop);
      return () => {
        target?.removeEventListener("pointerenter", start);
        target?.removeEventListener("pointerleave", stop);
      };
    }, [reduce]);
    return (
      <span
        ref={box}
        className={`inline-flex shrink-0 [&>div]:size-full [&_svg]:size-full ${className}`}
      >
        <Icon ref={icon} />
      </span>
    );
  };
}

export const NewProjectIcon = animated(FolderPlusIcon, "hover");
export const NewChatIcon = animated(SquarePenIcon, "hover");
export const WritingIcon = animated(FilePenLineIcon, "always");
export const ReadingIcon = animated(FileTextIcon, "always");
export const TypingIcon = animated(KeyboardIcon, "always");
export const ThinkingIcon = animated(SparklesIcon, "always");
export const CommandIcon = animated(TerminalIcon, "always");
