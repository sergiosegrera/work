"use client";

import { ArrowLeftIcon, XIcon } from "lucide-react";
import { useEffect, useState } from "react";
import type { BrowserFrame } from "@/lib/types";
import { IconButton } from "./icon-button";

/** The agent's browser, live: view only. */
export function BrowserPanel({
  chatId,
  working,
  onFiles,
  onClose,
}: {
  chatId: string;
  /** The agent is using it. */
  working: boolean;
  onFiles: () => void;
  onClose: () => void;
}) {
  const [page, setPage] = useState<BrowserFrame>();

  useEffect(() => {
    const events = new EventSource(`/api/chats/${chatId}/browser`);
    events.onmessage = (event) =>
      setPage(JSON.parse(event.data) as BrowserFrame);
    return () => events.close();
  }, [chatId]);

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl bg-muted">
      <header className="flex h-11 shrink-0 items-center gap-1 px-2">
        <IconButton label="All files" onClick={onFiles}>
          <ArrowLeftIcon />
        </IconButton>
        <h2
          className={`truncate px-1 font-medium ${working ? "text-shimmer" : ""}`}
          title={page?.url}
        >
          {page?.url ?? "Browser"}
        </h2>
        <span className="ml-auto flex">
          <IconButton label="Close" onClick={onClose}>
            <XIcon />
          </IconButton>
        </span>
      </header>
      <div className="flex min-h-0 flex-1 items-start justify-center px-2 pb-2">
        {page ? (
          // biome-ignore lint/performance/noImgElement: a frame, nothing to optimise
          <img
            src={`data:image/jpeg;base64,${page.frame}`}
            alt={`The agent's browser at ${page.url}`}
            className="max-h-full max-w-full rounded-lg"
          />
        ) : (
          <p className="self-center text-muted-foreground">No page open.</p>
        )}
      </div>
    </div>
  );
}
