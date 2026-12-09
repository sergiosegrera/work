import { streamingMarkdownExtension } from "@tanstack/markdown/extensions/streaming";
import { Markdown as TanStackMarkdown } from "@tanstack/markdown/react";
import type { ComponentProps } from "react";

const STREAMING = [streamingMarkdownExtension()];

/** Whether a link or a picture points at a file of the project. */
const isFile = (href: string) => !/^([a-z][a-z\d+.-]*:|\/\/|#)/i.test(href);

export function Markdown({
  children,
  onOpenFile,
  fileSrc,
}: {
  children: string;
  onOpenFile?: (path: string) => void;
  /** Where a picture named by a relative path is served from. */
  fileSrc?: (src: string) => string;
}) {
  return (
    <div className="markdown">
      <TanStackMarkdown
        headingIds={false}
        extensions={STREAMING}
        components={{
          img: ({ src, alt = "", ...props }: ComponentProps<"img">) => (
            // biome-ignore lint/performance/noImgElement: nothing to optimise
            <img
              {...props}
              alt={alt}
              src={
                fileSrc && typeof src === "string" && isFile(src)
                  ? fileSrc(src)
                  : src
              }
            />
          ),
          // A link to a file of the project opens it in the side panel.
          a: ({ href = "", ...props }: ComponentProps<"a">) => (
            <a
              {...props}
              href={href}
              target="_blank"
              rel="noreferrer"
              onClick={(event) => {
                if (!onOpenFile || !isFile(href)) return;
                event.preventDefault();
                onOpenFile(decodeURI(href).replace(/^\.\//, ""));
              }}
            />
          ),
        }}
      >
        {children}
      </TanStackMarkdown>
    </div>
  );
}
