"use client";

import { useState } from "react";
import { fileUrl, thumbnailUrl } from "@/lib/api";
import { langOf } from "@/lib/highlight";
import { CardStack } from "./card-stack";
import { Markdown } from "./markdown";
import { sibling, useContent } from "./viewer";

/** The colour a kind of file is known by. */
const COLORS: Record<string, string> = {
  docx: "bg-blue-600",
  html: "bg-violet-600",
  pdf: "bg-red-600",
  pptx: "bg-orange-600",
  xlsx: "bg-green-600",
};

export const baseName = (path: string) => path.split("/").pop() ?? path;

/** Presented files, stacked like the images the agent read. */
export function FileCards({
  projectId,
  files,
  onOpenFile,
}: {
  projectId: string;
  files: { id: string; path: string }[];
  onOpenFile: (path: string) => void;
}) {
  return (
    <CardStack
      cards={files.map(({ id, path }) => ({
        id,
        name: baseName(path),
        face: <Face projectId={projectId} path={path} />,
      }))}
      label={
        files.length > 1 ? `${files.length} files` : baseName(files[0].path)
      }
      captioned={files.length > 1}
      Trigger="button"
      onPick={(i) => onOpenFile(files[i].path)}
    />
  );
}

const readStart = async (response: Response) =>
  (await response.text()).slice(0, 600).replaceAll("\t", "  ");

/** The first lines of a source file, which Quick Look won't draw. */
function Source({ url }: { url: string }) {
  const { data } = useContent(url, readStart);
  return (
    <span className="block size-full overflow-hidden whitespace-pre bg-neutral-900 p-2 text-left font-mono text-[7px] text-neutral-200 leading-[1.5]">
      {data}
    </span>
  );
}

const readPage = async (response: Response) =>
  (await response.text())
    // Frontmatter is for machines, and would fill the card.
    .replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, "")
    .slice(0, 1200);

/** The top of a Markdown file, set as a page: Quick Look only shows its text. */
function Page({ url, name }: { url: string; name: string }) {
  const { data = "" } = useContent(url, readPage);
  return (
    <span
      // A picture of a page: nothing in it is there to click.
      inert
      className="block h-[250%] w-[250%] origin-top-left scale-40 overflow-hidden bg-white p-5 text-left text-neutral-900 text-sm [--border:#e4e4e7] [--muted:#f4f4f5]"
    >
      <Markdown fileSrc={(src) => sibling(url, name, src)}>{data}</Markdown>
    </span>
  );
}

/** The file's first page, with a sticker saying what kind it is. */
export function Face({ projectId, path }: { projectId: string; path: string }) {
  const [failed, setFailed] = useState(false);
  const name = baseName(path);
  const extension = name.includes(".")
    ? (name.split(".").pop() as string).toLowerCase()
    : "file";
  const color = COLORS[extension] ?? "bg-neutral-600";
  const picture = /\.(png|jpe?g|gif|webp|svg|avif)$/i.test(name);
  const markdown = /\.(md|markdown)$/i.test(name);
  const source = !/\.(md|markdown|html?)$/i.test(name) && langOf(name);
  return (
    <span className="block size-full bg-white">
      {markdown ? (
        <Page url={fileUrl(projectId, path)} name={path} />
      ) : source ? (
        <Source url={fileUrl(projectId, path)} />
      ) : failed ? (
        // Nothing to show of it: a cover in its colour, never a blank card.
        <span
          className={`flex size-full items-end justify-end p-2.5 text-right font-semibold text-white text-xs ${color}`}
        >
          <span className="line-clamp-3 max-w-18 break-all">{name}</span>
        </span>
      ) : (
        // biome-ignore lint/performance/noImgElement: a local image, nothing to optimise
        <img
          src={
            picture ? fileUrl(projectId, path) : thumbnailUrl(projectId, path)
          }
          alt=""
          onError={() => setFailed(true)}
          className="size-full object-cover object-top"
        />
      )}
      <span
        className={`absolute right-1 bottom-1 rounded-md border-2 border-white px-1.5 font-semibold text-2xs text-white uppercase shadow-sm ${color}`}
      >
        {extension}
      </span>
    </span>
  );
}
