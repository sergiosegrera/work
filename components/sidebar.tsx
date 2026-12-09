"use client";

import { Input } from "@ui-sdk/react/input";
import { motion, useReducedMotion } from "motion/react";
import { useState } from "react";
import type { Project } from "@/lib/types";
import { IconButton } from "./icon-button";
import { NewChatIcon, NewProjectIcon } from "./icons";
import { ScrollArea } from "./scroll-area";

/**
 * The projects and their chats, sliding open and shut. The list keeps its full
 * width, so its rows are covered instead of reflowing.
 */
export function Sidebar({
  open,
  animated,
  projects,
  chatId,
  onSelect,
  onNewChat,
  onAddProject,
}: {
  open: boolean;
  /** Off until the user toggles, so a closed list doesn't shut on load. */
  animated: boolean;
  projects: Project[];
  chatId?: string;
  onSelect: (chatId: string) => void;
  onNewChat: (projectId: string) => void;
  onAddProject: (name: string) => Promise<void>;
}) {
  const [name, setName] = useState<string>();
  const [error, setError] = useState<string>();
  const reduce = useReducedMotion();

  const stop = () => {
    setName(undefined);
    setError(undefined);
  };

  return (
    <motion.div
      id="chat-list"
      // Shut, it is out of reach of the keyboard and screen readers too.
      inert={!open}
      initial={false}
      animate={{ width: open ? "14rem" : "0rem", opacity: open ? 1 : 0 }}
      transition={
        animated && !reduce
          ? { type: "spring", visualDuration: 0.25, bounce: 0 }
          : { duration: 0 }
      }
      className="shrink-0 overflow-hidden"
    >
      <nav className="flex h-full w-56 flex-col">
        <div className="flex h-12 shrink-0 items-center justify-between pr-2 pl-3">
          <span className="font-medium text-muted-foreground text-xs">
            Work
          </span>
          <IconButton label="New project" onClick={() => setName("")}>
            <NewProjectIcon />
          </IconButton>
        </div>
        <ScrollArea className="flex-1" contentClassName="space-y-4 px-2 pb-4">
          {name !== undefined && (
            <form
              onSubmit={async (event) => {
                event.preventDefault();
                if (!name.trim()) return;
                try {
                  await onAddProject(name);
                  stop();
                } catch (e) {
                  setError((e as Error).message);
                }
              }}
            >
              <Input
                autoFocus
                aria-label="Project name or folder path"
                placeholder="Name or ~/folder"
                value={name}
                onValueChange={setName}
                onKeyDown={(event) => event.key === "Escape" && stop()}
                className="w-full rounded-lg border border-border bg-background px-2 py-1 outline-none focus:border-muted-foreground"
              />
              {error && (
                <p className="mt-1 text-destructive text-xs">{error}</p>
              )}
            </form>
          )}
          {projects.map((project) => (
            <section key={project.id}>
              <div className="flex items-center justify-between pl-2">
                <h2 className="truncate font-medium" title={project.path}>
                  {project.name}
                </h2>
                <IconButton
                  label={`New chat in ${project.name}`}
                  onClick={() => onNewChat(project.id)}
                >
                  <NewChatIcon />
                </IconButton>
              </div>
              <ul>
                {project.chats.map((chat) => (
                  <li key={chat.id}>
                    <button
                      type="button"
                      onClick={() => onSelect(chat.id)}
                      aria-current={chat.id === chatId ? "page" : undefined}
                      className="w-full truncate rounded-lg px-2 py-1 text-left text-muted-foreground hover:text-foreground aria-[current]:bg-muted aria-[current]:text-foreground"
                    >
                      {chat.title || "New chat"}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </ScrollArea>
      </nav>
    </motion.div>
  );
}
