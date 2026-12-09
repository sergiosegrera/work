const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/;

/**
 * The agent runs shell commands, so only this machine's own page may reach it:
 * not another site posting to localhost (Origin), nor one whose domain was
 * rebound to 127.0.0.1 (Host).
 */
export function isLocal(request: Request) {
  const host =
    request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (!host || !LOCAL.test(host)) return false;
  // Nor a page in the agent's own browser, which must not instruct the agent.
  if (request.headers.get("user-agent")?.startsWith("tinybrowser"))
    return false;
  if (request.headers.get("sec-fetch-site") === "cross-site") return false;
  const origin = request.headers.get("origin");
  if (origin) {
    const from = URL.parse(origin)?.host;
    if (!from || !LOCAL.test(from)) return false;
  }
  // A cross-origin page can't send JSON without a preflight, which fails here.
  return (
    request.method === "GET" ||
    (request.headers.get("content-type") ?? "").startsWith("application/json")
  );
}
