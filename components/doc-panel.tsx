"use client";

import {
  ArrowLeftIcon,
  DownloadIcon,
  LayoutGridIcon,
  ListIcon,
  XIcon,
} from "lucide-react";
import { useInView } from "motion/react";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { fileUrl, get } from "@/lib/api";
import type { ProjectFile } from "@/lib/types";
import { baseName, Face } from "./file-cards";
import { IconButton, iconButton } from "./icon-button";
import { ScrollArea } from "./scroll-area";
import { Viewer } from "./viewer";

// The Office engines are WebAssembly and only run in the browser.
const OfficeViewer = dynamic(
  () => import("./office-viewer").then((m) => m.OfficeViewer),
  { ssr: false },
);

/**
 * The project's files, kept current while the panel is open, and read at once
 * when the agent starts or finishes a file.
 */
function useFiles(projectId: string, working?: string) {
  const [loaded, setLoaded] = useState<{
    projectId: string;
    files: ProjectFile[];
  }>();
  // biome-ignore lint/correctness/useExhaustiveDependencies: `working` asks for a fresh read
  useEffect(() => {
    let live = true;
    const load = () =>
      get<ProjectFile[]>(`/api/projects/${projectId}/files`)
        .then((next) => {
          if (live) setLoaded({ projectId, files: next });
        })
        .catch(() => {});
    void load();
    const timer = setInterval(load, 2000);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [projectId, working]);
  return loaded?.projectId === projectId ? loaded.files : undefined;
}

const VIEWS = [
  { id: "list", label: "List view", Icon: ListIcon },
  { id: "icons", label: "Icon view", Icon: LayoutGridIcon },
] as const;

type View = (typeof VIEWS)[number]["id"];

export function DocPanel({
  projectId,
  file,
  working,
  onSelect,
  onClose,
}: {
  projectId: string;
  file?: string;
  /** The file the agent is writing. */
  working?: string;
  onSelect: (path?: string) => void;
  onClose: () => void;
}) {
  const files = useFiles(projectId, working);
  // The panel only opens in the browser, so storage is there to read.
  const [view, setView] = useState<View>(() =>
    localStorage.getItem("file-view") === "icons" ? "icons" : "list",
  );
  const show = (next: View) => {
    localStorage.setItem("file-view", next);
    setView(next);
  };
  // A file the agent changes is read again.
  const version = files?.find((f) => f.path === file)?.updated;
  // A new file has nothing to read until the agent has written it.
  const unwritten = file === working && version === undefined;
  const office = file?.match(/\.(docx|xlsx|pptx)$/i)?.[1].toLowerCase();

  return (
    <div className="doc-card flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl bg-muted">
      <header className="flex h-11 shrink-0 items-center gap-1 px-2">
        {file && (
          <IconButton label="All files" onClick={() => onSelect(undefined)}>
            <ArrowLeftIcon />
          </IconButton>
        )}
        <h2
          className={`truncate px-1 font-medium ${file && file === working ? "text-shimmer" : ""}`}
        >
          {file ?? "Files"}
        </h2>
        <span className="ml-auto flex">
          {!file &&
            VIEWS.map(({ id, label, Icon }) => (
              <IconButton
                key={id}
                label={label}
                aria-pressed={view === id}
                className={`${iconButton} aria-pressed:bg-foreground/10 aria-pressed:text-foreground`}
                onClick={() => show(id)}
              >
                <Icon />
              </IconButton>
            ))}
          {file && (
            <a
              href={fileUrl(projectId, file, true)}
              aria-label="Download"
              title="Download"
              className={iconButton}
            >
              <DownloadIcon />
            </a>
          )}
          <IconButton label="Close" onClick={onClose}>
            <XIcon />
          </IconButton>
        </span>
      </header>
      <div className="relative min-h-0 flex-1">
        {!file ? (
          <Files
            projectId={projectId}
            view={view}
            files={files}
            working={working}
            onSelect={onSelect}
          />
        ) : unwritten ? (
          <p className="p-3 text-muted-foreground">Writing…</p>
        ) : office ? (
          <OfficeViewer
            key={`${file}:${version}`}
            kind={office as "docx" | "xlsx" | "pptx"}
            url={fileUrl(projectId, file)}
            name={file}
          />
        ) : (
          <Viewer
            key={`${file}:${version}`}
            url={fileUrl(projectId, file)}
            name={file}
          />
        )}
      </div>
    </div>
  );
}

function Files({
  projectId,
  view,
  files,
  working,
  onSelect,
}: {
  projectId: string;
  view: View;
  files?: ProjectFile[];
  working?: string;
  onSelect: (path: string) => void;
}) {
  if (!files) return null;
  if (!files.length)
    return <p className="p-3 text-muted-foreground">No files yet.</p>;
  if (view === "icons")
    return (
      <ScrollArea className="h-full">
        <ul className="grid grid-cols-[repeat(auto-fill,144px)] justify-center gap-4 p-3">
          {files.map((f) => (
            <li key={f.path}>
              <FileIcon
                projectId={projectId}
                file={f}
                working={f.path === working}
                onSelect={onSelect}
              />
            </li>
          ))}
        </ul>
      </ScrollArea>
    );
  return (
    <ScrollArea className="h-full">
      <ul className="p-2">
        {files.map((f) => (
          <li key={f.path}>
            <button
              type="button"
              onClick={() => onSelect(f.path)}
              className="flex w-full gap-3 rounded-lg px-2 py-1.5 text-left hover:bg-background"
            >
              <span
                className={`truncate ${f.path === working ? "text-shimmer" : ""}`}
              >
                {f.path}
              </span>
              <span className="ml-auto shrink-0 text-muted-foreground text-xs">
                {new Date(f.updated).toLocaleDateString(undefined, {
                  month: "short",
                  day: "numeric",
                })}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </ScrollArea>
  );
}

/** A file as the card the conversation shows it by, with its name below. */
function FileIcon({
  projectId,
  file: { path, updated },
  working,
  onSelect,
}: {
  projectId: string;
  file: ProjectFile;
  working: boolean;
  onSelect: (path: string) => void;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  // A preview costs a read or a drawing: only for cards that have been seen.
  const seen = useInView(ref, { once: true, margin: "200px" });
  return (
    <button
      ref={ref}
      type="button"
      title={path}
      onClick={() => onSelect(path)}
      className="group block w-full text-center"
    >
      <span className="relative block h-24 overflow-hidden rounded-lg border-2 border-white bg-muted shadow-black/30 shadow-md transition-transform group-hover:-translate-y-0.5 motion-reduce:transition-none">
        {seen && (
          // A file the agent changes is drawn again.
          <Face key={updated} projectId={projectId} path={path} />
        )}
      </span>
      <span
        className={`mt-1.5 block truncate text-xs ${working ? "text-shimmer" : ""}`}
      >
        {baseName(path)}
      </span>
    </button>
  );
}
