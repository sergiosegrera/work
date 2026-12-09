"use client";

import { useEffect, useState } from "react";
import { highlighter, langOf } from "@/lib/highlight";
import { Frontmatter } from "./frontmatter";
import { Markdown } from "./markdown";
import { ScrollArea } from "./scroll-area";

const TEXT_LIMIT = 1_000_000;
// Highlighting marks up every token, which gets slow on very long files.
const HIGHLIGHT_LIMIT = 200_000;

export const note = "p-3 text-muted-foreground";

/** The file's content, fetched once per mount. */
export function useContent<T>(
  url: string,
  read: (response: Response) => Promise<T>,
) {
  const [state, setState] = useState<{ data?: T; error?: string }>({});
  useEffect(() => {
    const controller = new AbortController();
    fetch(url, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("Couldn't read the file");
        setState({ data: await read(response) });
      })
      .catch((error: Error) => {
        if (!controller.signal.aborted) setState({ error: error.message });
      });
    return () => controller.abort();
  }, [url, read]);
  return state;
}

const readText = async (response: Response) => {
  const blob = await response.blob();
  if (blob.size > TEXT_LIMIT) throw new Error("Too large to show");
  const text = await blob.text();
  if (text.includes("\0")) throw new Error("No preview for this kind of file");
  return text;
};

/** The URL of a file named relative to the document served at `url`. */
export function sibling(url: string, name: string, src: string) {
  const folder = name.split("/").map(encodeURIComponent).join("/");
  const { pathname } = new URL(src, `file:///${folder}`);
  const next = new URL(url, location.origin);
  // A stray % is part of the name, not an escape.
  const path = pathname.slice(1).replace(/%(?![\da-f]{2})/gi, "%25");
  next.searchParams.set("path", decodeURIComponent(path));
  return next.pathname + next.search;
}

export function Viewer({ url, name }: { url: string; name: string }) {
  if (/\.(png|jpe?g|gif|webp|svg|avif)$/i.test(name))
    return (
      // biome-ignore lint/performance/noImgElement: a local file, nothing to optimise
      <img src={url} alt={name} className="size-full object-scale-down p-3" />
    );
  // The browser's own toolbar and thumbnails are hidden: just the pages.
  if (/\.pdf$/i.test(name))
    return (
      <iframe
        src={`${url}#toolbar=0&navpanes=0&view=FitH`}
        title={name}
        className="size-full"
      />
    );
  return <TextViewer url={url} name={name} />;
}

function TextViewer({ url, name }: { url: string; name: string }) {
  const { data, error } = useContent(url, readText);
  if (error) return <p className={note}>{error}</p>;
  if (data === undefined) return null;
  // The agent's pages get scripts, but no access to this app.
  if (/\.html?$/i.test(name))
    return (
      <iframe
        srcDoc={data}
        sandbox="allow-scripts"
        title={name}
        className="size-full bg-white"
      />
    );
  const lang = data.length <= HIGHLIGHT_LIMIT ? langOf(name) : undefined;
  if (lang) return <Code source={data} lang={lang} />;
  return (
    <ScrollArea className="h-full">
      {/\.(md|markdown)$/i.test(name) ? (
        <div className="mx-auto max-w-2xl p-6">
          <Frontmatter>{data}</Frontmatter>
          <Markdown fileSrc={(src) => sibling(url, name, src)}>{data}</Markdown>
        </div>
      ) : (
        <pre className="whitespace-pre-wrap p-3 font-mono text-xs">{data}</pre>
      )}
    </ScrollArea>
  );
}

function Code({ source, lang }: { source: string; lang: string }) {
  // A final newline would number an empty line.
  const { html } = highlighter.highlight(source.replace(/\n$/, ""), {
    lang,
    lineNumbers: true,
  });
  return (
    <ScrollArea horizontal className="h-full">
      <div
        className="w-max min-w-full font-mono text-xs leading-5 [&_pre]:overflow-visible [&_pre]:p-3"
        // biome-ignore lint/security/noDangerouslySetInnerHtml: the highlighter escapes the source
        dangerouslySetInnerHTML={{ __html: html }}
      />
    </ScrollArea>
  );
}
