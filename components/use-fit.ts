import { useCallback, useEffect, useRef } from "react";

// About ten seconds of frames: long enough for a large document to lay out.
const FRAMES = 600;

/**
 * Run `fit` on the box whenever it resizes, and when asked. While it returns
 * false, what it fits is not there yet, so it is tried again each frame.
 */
export function useFit(fit: (box: HTMLElement) => boolean) {
  const ref = useRef<HTMLDivElement>(null);
  const frame = useRef(0);
  const refit = useCallback(() => {
    let left = FRAMES;
    const attempt = () => {
      if (ref.current && !fit(ref.current) && left-- > 0)
        frame.current = requestAnimationFrame(attempt);
    };
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(attempt);
  }, [fit]);

  useEffect(() => {
    const observer = new ResizeObserver(refit);
    if (ref.current) observer.observe(ref.current);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame.current);
    };
  }, [refit]);

  return { ref, refit };
}
