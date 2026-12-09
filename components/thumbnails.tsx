"use client";

import {
  Dialog,
  DialogBackdrop,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from "@ui-sdk/react/dialog";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { useState } from "react";
import { CardStack } from "./card-stack";
import { IconButton } from "./icon-button";
import type { Tool } from "./tool-call";

/** The images the agent read, as a stack that opens a viewer. */
export function Thumbnails({
  chatId,
  steps,
  live,
}: {
  chatId: string;
  steps: Tool[];
  /** Seen in the turn still under way. */
  live: boolean;
}) {
  // Held by id: images arriving would shift a position under the open viewer.
  const [picked, setPicked] = useState<string>();
  // Newest first, so the pile shows what was seen last.
  const images = steps.toReversed().map((step) => ({
    id: step.id,
    name: step.input,
    src: `/api/chats/${chatId}/images/${encodeURIComponent(step.id)}`,
  }));
  const index = Math.max(
    0,
    images.findIndex((image) => image.id === picked),
  );
  const current = images[index];
  const go = (by: number) =>
    setPicked(images[(index + by + images.length) % images.length].id);

  return (
    <Dialog>
      <CardStack
        cards={images.map(({ id, name, src }) => ({
          id,
          name,
          face: (
            // biome-ignore lint/performance/noImgElement: a local image, nothing to optimise
            <img
              src={src}
              alt=""
              className="size-full object-cover object-top"
            />
          ),
        }))}
        label={`Viewed ${images.length === 1 ? "an image" : `${images.length} images`}`}
        quiet={!live}
        Trigger={DialogTrigger}
        onPick={(i) => setPicked(images[i].id)}
      />
      <DialogBackdrop className="dialog-fade fixed inset-0 bg-black/60" />
      <DialogContent
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft") go(-1);
          if (e.key === "ArrowRight") go(1);
        }}
        className="dialog-fade dialog-pop fixed inset-0 m-auto h-fit max-h-[90vh] w-fit max-w-[90vw] overflow-hidden rounded-xl bg-muted p-2 text-foreground"
      >
        <div className="flex items-center gap-3 pb-2">
          <DialogTitle className="w-0 min-w-40 flex-1 truncate px-1 text-muted-foreground text-xs">
            {current.name}
          </DialogTitle>
          {images.length > 1 && (
            <div className="flex shrink-0 items-center gap-1 text-muted-foreground text-xs tabular-nums">
              <IconButton label="Previous image" onClick={() => go(-1)}>
                <ChevronLeftIcon />
              </IconButton>
              {index + 1} / {images.length}
              <IconButton label="Next image" onClick={() => go(1)}>
                <ChevronRightIcon />
              </IconButton>
            </div>
          )}
        </div>
        {/* biome-ignore lint/performance/noImgElement: a local image, nothing to optimise */}
        <img
          src={current.src}
          alt={current.name}
          className="mx-auto max-h-[calc(90vh-4rem)] max-w-full rounded-lg"
        />
      </DialogContent>
    </Dialog>
  );
}
