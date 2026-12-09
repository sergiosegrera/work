const pad = (n: number) => String(n).padStart(2, "0");

/** How long the agent has worked: "42s", "1m 24s", "1h 02m". */
export function formatWorked(seconds: number) {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor(s / 60) % 60;
  if (h > 0) return `${h}h ${pad(m)}m`;
  if (m > 0) return `${m}m ${pad(s % 60)}s`;
  return `${s}s`;
}
