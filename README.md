# work

An experiment: a minimal MVP of something like Claude Cowork or ChatGPT Work.

https://github.com/user-attachments/assets/616b9638-5d9b-4aaa-9045-6eb8f7773f0c

![A chat that built a sales dashboard, previewed in the side panel](docs/dashboard.png)

![The project's files in icon view](docs/files.png)

It's a local app: chat with a [Pi Durable](https://earendil.com/posts/pi-durable/) agent, and see what it makes in a side panel. Projects are folders; each has its own chats.

```sh
bun install
export OPENROUTER_API_KEY=…   # or put it in .env.local
bun run dev                   # http://127.0.0.1:3000
```

The agent also needs [`uv`](https://docs.astral.sh/uv/) on your PATH to make Office files and PDFs.

**The agent is not sandboxed.** It runs shell commands as you, starting in the project's folder. Both servers listen on 127.0.0.1 only, and the backend refuses requests from other sites.

The agent can browse the web with [tinybrowser](https://tinybrowser.ericc.ch), an experimental headless browser installed with the dependencies; you can watch it live in the side panel. Web pages can carry text written to trick an agent (prompt injection), and this one can run commands, so mind what you send it to read.

| Variable | Default | |
| --- | --- | --- |
| `WORK_HOME` | `~/cowork` | New projects, and the app's state in `.work/` |
| `WORK_MODEL` | `deepseek/deepseek-v4.1-flash-1017` | An OpenRouter model id, applied to new chats |
| `AGENT_PORT` | `3141` | The backend's port |

A new project is a name (makes `$WORK_HOME/<name>`) or the path of a folder you already have (`~/…` or `/…`).

## Layout

- `server/`: the backend, on Bun. `agent.ts` (harness, tools, prompt), `index.ts` (routes and the chat's event stream), `view.ts` (transcript to chat items), `browser.ts` (the agent's browser tools), `bun-sqlite.ts` (Pi Durable storage on `bun:sqlite`).
- `components/`: the UI, on [UI SDK](https://ui-sdk.dev) primitives. Office files render with [BetterOffice](https://betteroffice.dev), read-only.
- `lib/`: types and calls shared with the browser.

`bun run check` runs Biome, TypeScript 7 (the native Go compiler), Knip and the tests.

`app/globals.css` restyles BetterOffice's viewers by their DOM attributes, and `components/office-viewer.tsx` measures them to fit the panel. Check both after upgrading BetterOffice.
