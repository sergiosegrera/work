"use client";

import { useEffect, useState } from "react";
import { formatWorked } from "@/lib/duration";

/**
 * The run's clock above the composer: "Working 1m 24s" while the agent works,
 * then "Worked for 1m 24s" until the next run.
 */
export function WorkedFor({ busy, since }: { busy: boolean; since?: number }) {
  const [run, setRun] = useState<{ start: number; end?: number }>();
  const [now, setNow] = useState(0);

  useEffect(() => {
    if (!busy) {
      setRun((r) => (r && !r.end ? { ...r, end: Date.now() } : r));
      return;
    }
    setRun({ start: Date.now() });
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [busy]);

  // The earliest time seen wins, so the clock survives a reload and a message
  // sent mid-run doesn't restart it.
  useEffect(() => {
    if (since === undefined) return;
    setRun((r) =>
      r && !r.end && since < r.start ? { ...r, start: since } : r,
    );
  }, [since]);

  if (!run) return null;
  const time = formatWorked(((run.end ?? now) - run.start) / 1000);
  return (
    <p className="text-muted-foreground text-xs tabular-nums">
      {run.end ? (
        `Worked for ${time}`
      ) : (
        <>
          <span className="text-shimmer">Working</span> {time}
        </>
      )}
    </p>
  );
}
