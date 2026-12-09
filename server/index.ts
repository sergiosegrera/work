import { BACKGROUND_CONTEXT as ctx } from "@earendil-works/chord/context";
import type { ConversationId } from "@earendil-works/pi-durable";
import type { BunRequest, Server } from "bun";
import { createChat, harness } from "./agent";
import { frameOf } from "./browser";
import { PORT } from "./config";
import { inside, listFiles } from "./files";
import { isLocal } from "./local";
import {
  addChat,
  addProject,
  findProject,
  hasChat,
  listProjects,
  touchChat,
} from "./store";
import { thumbnail } from "./thumbnail";
import { imageOf, toChatView } from "./view";

const fail = (status: number, error: string) =>
  Response.json({ error }, { status });

const body = async (request: Request) =>
  (await request.json().catch(() => ({}))) as Record<string, unknown>;

type Handler<Path extends string> = (
  request: BunRequest<Path>,
  server: Server<undefined>,
) => Response | Promise<Response>;

const local =
  <Path extends string>(handler: Handler<Path>): Handler<Path> =>
  (request, server) =>
    isLocal(request)
      ? handler(request, server)
      : fail(403, "Local requests only");

async function conversationOf(id: string) {
  if (!hasChat(id)) return;
  return harness.conversation(Number(id) as ConversationId, ctx);
}

const SSE_HEADERS = {
  "Content-Type": "text/event-stream",
  "Cache-Control": "no-cache, no-transform",
};

/** The chat's view as server-sent events: whole, at most every 60 ms. */
async function events(id: string, signal: AbortSignal) {
  const conversation = await conversationOf(id);
  if (!conversation) return fail(404, "No such chat");
  const watch = await conversation.watch(ctx, { min: 2000 });
  let latest = watch.value;
  let timer: Timer | undefined;
  let heartbeat: Timer | undefined;
  const close = () => {
    clearTimeout(timer);
    clearInterval(heartbeat);
    void watch.stop();
  };
  const stream = new ReadableStream({
    start(controller) {
      const send = () => {
        timer = undefined;
        controller.enqueue(`data: ${JSON.stringify(toChatView(latest))}\n\n`);
      };
      send();
      watch.start(async (call) => {
        if (call.kind !== "value") return;
        latest = call.value;
        timer ??= setTimeout(send, 60);
      });
      heartbeat = setInterval(() => controller.enqueue(": ping\n\n"), 15_000);
      signal.addEventListener("abort", close);
    },
    cancel: close,
  });
  return new Response(stream, { headers: SSE_HEADERS });
}

/** The agent's browser as server-sent events: a frame whenever it changes. */
function browserEvents(id: string, signal: AbortSignal) {
  if (!hasChat(id)) return fail(404, "No such chat");
  let open = true;
  const stop = () => {
    open = false;
  };
  signal.addEventListener("abort", stop);
  const stream = new ReadableStream({
    start(controller) {
      const watch = async () => {
        let last = "";
        let sent = 0;
        while (open) {
          const page = await frameOf(Number(id) as ConversationId);
          if (!open) return;
          const data = page ? JSON.stringify(page) : last;
          if (data !== last) {
            controller.enqueue(`data: ${data}\n\n`);
            last = data;
            sent = Date.now();
          } else if (Date.now() - sent > 15_000) {
            controller.enqueue(": ping\n\n");
            sent = Date.now();
          }
          await Bun.sleep(400);
        }
      };
      void watch();
    },
    cancel: stop,
  });
  return new Response(stream, { headers: SSE_HEADERS });
}

const IMAGE_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/gif",
  "image/webp",
]);

/** The image a tool call returned: exactly what the model saw. */
async function image(id: string, callId: string) {
  const conversation = await conversationOf(id);
  if (!conversation) return fail(404, "No such chat");
  const watch = await conversation.watch(ctx, { min: 2000 });
  const found = imageOf(watch.value, callId);
  void watch.stop();
  if (!found || !IMAGE_TYPES.has(found.mimeType))
    return fail(404, "No such image");
  return new Response(Buffer.from(found.data, "base64"), {
    headers: {
      "Content-Type": found.mimeType,
      "Cache-Control": "private, max-age=3600",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "sandbox",
    },
  });
}

async function file(projectId: string, url: URL) {
  const project = findProject(projectId);
  const found =
    project && (await inside(project.path, url.searchParams.get("path") ?? ""));
  if (!found) return fail(404, "No such file");
  const blob = Bun.file(found.path);
  const headers = new Headers({
    "Content-Type": blob.type,
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  });
  // The agent's HTML and SVG must not run as this app. (A sandbox would also
  // disable the browser's PDF viewer, which runs no page script.)
  if (!blob.type.startsWith("application/pdf"))
    headers.set("Content-Security-Policy", "sandbox");
  if (url.searchParams.has("download")) {
    const name = encodeURIComponent(found.relative.split("/").pop() ?? "file");
    headers.set("Content-Disposition", `attachment; filename*=UTF-8''${name}`);
  }
  return new Response(blob, { headers });
}

/** A picture of a project file's first page. */
async function preview(projectId: string, url: URL) {
  const project = findProject(projectId);
  const found =
    project && (await inside(project.path, url.searchParams.get("path") ?? ""));
  const png = found && (await thumbnail(found.path));
  if (!png) return fail(404, "No preview");
  return new Response(png, {
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

const server = Bun.serve({
  hostname: "127.0.0.1",
  port: PORT,
  routes: {
    "/api/projects": {
      GET: local(() => Response.json(listProjects())),
      POST: local(async (request) => {
        const { name } = await body(request);
        if (typeof name !== "string" || !name.trim())
          return fail(400, "A project needs a name");
        try {
          return Response.json(await addProject(name.trim()));
        } catch (error) {
          return fail(400, (error as Error).message);
        }
      }),
    },
    "/api/projects/:id/chats": {
      POST: local<"/api/projects/:id/chats">(async (request) => {
        const project = findProject(request.params.id);
        if (!project) return fail(404, "No such project");
        const id = String(await createChat(project.path));
        return Response.json(addChat(project.id, id));
      }),
    },
    "/api/projects/:id/files": {
      GET: local<"/api/projects/:id/files">(async (request) => {
        const project = findProject(request.params.id);
        if (!project) return fail(404, "No such project");
        return Response.json(await listFiles(project.path));
      }),
    },
    "/api/projects/:id/file": {
      GET: local<"/api/projects/:id/file">((request) =>
        file(request.params.id, new URL(request.url)),
      ),
    },
    "/api/projects/:id/thumbnail": {
      GET: local<"/api/projects/:id/thumbnail">((request) =>
        preview(request.params.id, new URL(request.url)),
      ),
    },
    "/api/chats/:id/events": {
      GET: local<"/api/chats/:id/events">((request, server) => {
        server.timeout(request, 0);
        return events(request.params.id, request.signal);
      }),
    },
    "/api/chats/:id/browser": {
      GET: local<"/api/chats/:id/browser">((request, server) => {
        server.timeout(request, 0);
        return browserEvents(request.params.id, request.signal);
      }),
    },
    "/api/chats/:id/images/:call": {
      GET: local<"/api/chats/:id/images/:call">((request) =>
        image(request.params.id, request.params.call),
      ),
    },
    "/api/chats/:id/messages": {
      POST: local<"/api/chats/:id/messages">(async (request) => {
        const conversation = await conversationOf(request.params.id);
        if (!conversation) return fail(404, "No such chat");
        const { text, requestId } = await body(request);
        if (typeof text !== "string" || !text.trim())
          return fail(400, "Empty message");
        await conversation.submit(
          {
            type: "input",
            content: text,
            whenBusy: "steer",
            requestId: typeof requestId === "string" ? requestId : undefined,
          },
          ctx,
        );
        touchChat(request.params.id, text);
        return Response.json({});
      }),
    },
    "/api/chats/:id/stop": {
      POST: local<"/api/chats/:id/stop">(async (request) => {
        const conversation = await conversationOf(request.params.id);
        if (!conversation) return fail(404, "No such chat");
        await conversation.abort(ctx);
        return Response.json({});
      }),
    },
  },
  fetch: () => fail(404, "Not found"),
});

console.log(`agent on http://${server.hostname}:${server.port}`);
