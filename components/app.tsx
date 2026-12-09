"use client";

import { Resizable, ResizablePanel } from "@ui-sdk/react/resizable";
import { GlobeIcon } from "lucide-react";
import { AnimatePresence } from "motion/react";
import { useCallback, useEffect, useEffectEvent, useState } from "react";
import { get, post } from "@/lib/api";
import type { Chat as ChatInfo, Project } from "@/lib/types";
import { BrowserPanel } from "./browser-panel";
import { type Agent, Chat } from "./chat";
import { DocPanel } from "./doc-panel";
import { EdgeGrip } from "./edge-grip";
import { IconButton } from "./icon-button";
import { SidePanel } from "./side-panel";
import { Sidebar } from "./sidebar";

/** What the side panel shows: nothing, the files, one file, or the browser. */
type Panel = null | { file?: string; browser?: boolean };

export function App() {
  const [projects, setProjects] = useState<Project[]>();
  const [chatId, setChatId] = useState<string>();
  const [panel, setPanel] = useState<Panel>(null);
  const [error, setError] = useState<string>();
  // Whether the side panel goes where the agent works. Looking elsewhere stops
  // it; the next message, or "Follow agent", starts it again.
  const [following, setFollowing] = useState(true);
  const [agent, setAgent] = useState<Agent>();
  // The chat known to have used the agent's browser.
  const [browsed, setBrowsed] = useState<string>();
  const [list, setList] = useState({ open: true, animated: false });

  const refresh = useCallback(async () => {
    try {
      setProjects(await get<Project[]>("/api/projects"));
      setError(undefined);
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);

  useEffect(() => {
    setChatId(location.hash.slice(1) || undefined);
    setList({
      open: localStorage.getItem("chat-list") !== "closed",
      animated: false,
    });
    void refresh();
  }, [refresh]);

  const toggleList = () => {
    localStorage.setItem("chat-list", list.open ? "closed" : "open");
    setList({ open: !list.open, animated: true });
  };

  const onShortcut = useEffectEvent((event: KeyboardEvent) => {
    if (!event.metaKey || event.key !== "b" || event.repeat) return;
    event.preventDefault();
    toggleList();
  });
  useEffect(() => {
    const listen = (event: KeyboardEvent) => onShortcut(event);
    window.addEventListener("keydown", listen);
    return () => window.removeEventListener("keydown", listen);
  }, []);

  const project = projects?.find((p) => p.chats.some((c) => c.id === chatId));
  const chat = project?.chats.find((c) => c.id === chatId);

  const select = (id: string) => {
    history.replaceState(null, "", `#${id}`);
    setChatId(id);
    setPanel(null);
    setAgent(undefined);
    setFollowing(true);
  };

  const newChat = async (projectId: string) => {
    try {
      // An untouched chat is already a new one.
      const empty = projects
        ?.find((p) => p.id === projectId)
        ?.chats.find((c) => !c.title);
      const next =
        empty ?? (await post<ChatInfo>(`/api/projects/${projectId}/chats`));
      await refresh();
      select(next.id);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const addProject = async (name: string) => {
    const added = await post<Project>("/api/projects", { name });
    await refresh();
    if (added.chats[0]) select(added.chats[0].id);
    else await newChat(added.id);
  };

  // The agent may name a file in full; the file list names it from the project.
  const local = (path: string) =>
    path.replace(`${project?.path}/`, "").replace(/^\.\//, "");
  const agentFile = agent?.file && local(agent.file);

  /** The user picks what to look at, which stops following. */
  const look = (next: Panel) => {
    setFollowing(false);
    setPanel(next && { ...next, file: next.file && local(next.file) });
  };

  const goToAgent = () =>
    setPanel(agent?.browser ? { browser: true } : { file: agentFile });

  const follow = () => {
    setFollowing(true);
    // Between runs there is nowhere to go yet.
    if (agent?.busy) goToAgent();
  };

  const onAgentMoved = useEffectEvent(() => {
    if (following && agent && (agent.busy || agent.fresh)) goToAgent();
  });
  // biome-ignore lint/correctness/useExhaustiveDependencies: moves when the agent does, not when following changes
  useEffect(() => onAgentMoved(), [agent?.id]);

  const browse = useCallback(() => setBrowsed(chatId), [chatId]);

  return (
    <div className="flex h-dvh text-sm">
      <Sidebar
        open={list.open}
        animated={list.animated}
        projects={projects ?? []}
        chatId={chatId}
        onSelect={select}
        onNewChat={newChat}
        onAddProject={addProject}
      />
      <Resizable className="min-w-0 flex-1">
        <ResizablePanel minSize={25} className="relative flex min-w-0 flex-col">
          <header className="flex h-12 shrink-0 items-center gap-2 px-3">
            <h1 className="truncate font-medium">{chat?.title}</h1>
            {error && <p className="text-destructive text-xs">{error}</p>}
            {chat && browsed === chat.id && !panel?.browser && (
              <span className="ml-auto">
                <IconButton
                  label="Show browser"
                  onClick={() => look({ browser: true })}
                >
                  <GlobeIcon />
                </IconButton>
              </span>
            )}
          </header>
          {project && chat ? (
            <Chat
              key={chat.id}
              chatId={chat.id}
              projectId={project.id}
              projectName={project.name}
              following={following}
              onFollow={follow}
              onAgent={setAgent}
              onOpenFile={(file) => look({ file })}
              onBrowsed={browse}
              onSent={refresh}
            />
          ) : (
            <p className="m-auto pb-12 text-muted-foreground">
              {projects?.length
                ? "Pick a chat, or start one."
                : "Create a project to start."}
            </p>
          )}
          <EdgeGrip
            side="left"
            label={`${list.open ? "Hide" : "Show"} chats (⌘B)`}
            aria-expanded={list.open}
            aria-controls="chat-list"
            onClick={toggleList}
          />
          {project && !panel && (
            <EdgeGrip
              side="right"
              label="Show files"
              onClick={() => look({})}
            />
          )}
        </ResizablePanel>
        <AnimatePresence>
          {project && panel && (
            <SidePanel
              key="side"
              view={panel.browser ? "browser" : (panel.file ?? "files")}
            >
              {panel.browser && chat ? (
                <BrowserPanel
                  key={chat.id}
                  chatId={chat.id}
                  working={Boolean(agent?.busy && agent.browser)}
                  onFiles={() => look({})}
                  onClose={() => look(null)}
                />
              ) : (
                <DocPanel
                  projectId={project.id}
                  file={panel.file}
                  working={agent?.running ? agentFile : undefined}
                  onSelect={(file) => look({ file })}
                  onClose={() => look(null)}
                />
              )}
            </SidePanel>
          )}
        </AnimatePresence>
      </Resizable>
    </div>
  );
}
