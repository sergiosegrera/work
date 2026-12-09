"use client";

import { motion, useReducedMotion } from "motion/react";
import { type ElementType, type ReactNode, useState } from "react";

/** How many cards the stack shows; one more card stands for the rest. */
const MAX_CARDS = 5;
/** A card's size, and how far apart the stacked and fanned cards sit. */
const SIZES = {
  default: { width: 144, height: 96, stacked: 5, fanned: 68 },
  small: { width: 86, height: 58, stacked: 3, fanned: 41 },
};

/** Where a card rests: in a loose pile, or along an arc. */
function place(
  i: number,
  count: number,
  open: boolean,
  { stacked, fanned }: (typeof SIZES)["default"],
) {
  if (count === 1) return { x: 0, y: 0, rotate: 0 };
  // Only the top three peek out of the pile; the rest hide behind the third.
  const depth = Math.min(i, 2);
  if (!open) return { x: depth * stacked, y: 0, rotate: depth * 2.5 };
  const off = i - (count - 1) / 2;
  return { x: i * fanned, y: off * off * 2.5, rotate: off * 5 };
}

/** Cards in a loose pile that fans out under the pointer. */
export function CardStack({
  cards: all,
  label,
  captioned = false,
  quiet = false,
  Trigger,
  onPick,
}: {
  cards: { id: string; name: string; face: ReactNode }[];
  /** Said beside the pile, until it fans out over it. */
  label?: string;
  /** Name the card under the pointer below the fan. */
  captioned?: boolean;
  /** Smaller, and faded while shut: for what is no longer news. */
  quiet?: boolean;
  /** The button each card is. */
  Trigger: ElementType;
  onPick: (index: number) => void;
}) {
  const [open, setOpen] = useState(false);
  const [hovered, setHovered] = useState<number>();
  const reduce = useReducedMotion();
  const size = SIZES[quiet ? "small" : "default"];
  // The card after the last one shown counts what is left, itself included.
  const rest = all.length - MAX_CARDS;
  const cards = all.slice(0, rest > 0 ? MAX_CARDS + 1 : MAX_CARDS);
  const pointed = open && hovered !== undefined ? hovered : undefined;

  // It arrives with a fade alone: a filter would make the moving cards flicker.
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className={`flex items-center gap-4 px-0.5 pt-3 ${captioned ? "pb-8" : "pb-3"}`}
    >
      {/* biome-ignore lint/a11y/noStaticElementInteractions: only spreads the cards, which are buttons themselves */}
      <div
        className={`relative shrink-0 transition-[opacity,width,height] duration-300 motion-reduce:transition-none ${quiet && !open ? "opacity-60" : ""}`}
        style={{
          width: size.width + Math.min(cards.length - 1, 2) * size.stacked,
          height: size.height,
        }}
        onPointerEnter={() => setOpen(true)}
        // Picked by where the pointer is, not by which card is under it:
        // cards that move would take the hover back and forth.
        onPointerMove={(e) => {
          const x = e.clientX - e.currentTarget.getBoundingClientRect().left;
          const slot = Math.floor(x / size.fanned);
          setHovered(Math.max(0, Math.min(slot, cards.length - 1)));
        }}
        onPointerLeave={() => {
          setOpen(false);
          setHovered(undefined);
        }}
        // Focus handed back by the viewer after a click leaves the pile shut.
        onFocus={(e) => {
          if (e.target.matches(":focus-visible")) setOpen(true);
        }}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
        }}
      >
        {/* Holds the hover over the gaps and corners of the open fan. */}
        {open && cards.length > 1 && (
          <div
            className="absolute -top-4 -bottom-4 -left-8"
            style={{
              width: size.width + (cards.length - 1) * size.fanned + 64,
            }}
          />
        )}
        {captioned && pointed !== undefined && (
          <span className="absolute top-full left-0 mt-3 w-max max-w-sm truncate text-xs">
            {pointed === MAX_CARDS && rest > 0
              ? `${rest} more`
              : cards[pointed]?.name}
          </span>
        )}
        {cards.map((card, i) => {
          const at = place(i, cards.length, open, size);
          const lifted = open && hovered === i;
          const more = i === MAX_CARDS;
          return (
            <motion.div
              key={card.id}
              initial={false}
              animate={{
                ...at,
                y: lifted ? at.y - 6 : at.y,
                width: size.width,
                height: size.height,
              }}
              transition={
                reduce
                  ? { duration: 0 }
                  : { type: "spring", duration: 0.4, bounce: 0.15 }
              }
              style={{
                zIndex: lifted ? cards.length + 1 : cards.length - i,
              }}
              className="absolute top-0 left-0 origin-bottom will-change-transform"
            >
              <Trigger
                type="button"
                title={more ? `${rest} more` : card.name}
                aria-label={more ? `${rest} more` : card.name}
                onClick={() => onPick(i)}
                onFocus={() => setHovered(i)}
                className="relative block size-full overflow-hidden rounded-lg border-2 border-white bg-muted shadow-black/30 shadow-md"
              >
                {card.face}
                {more && (
                  // The count sits in the strip the card before leaves bare.
                  <span className="absolute inset-0 flex justify-end bg-black/70 font-medium text-lg text-white tabular-nums">
                    <span
                      className="flex items-center justify-center"
                      style={{ width: size.fanned }}
                    >
                      +{rest}
                    </span>
                  </span>
                )}
              </Trigger>
            </motion.div>
          );
        })}
      </div>
      {label && (
        <motion.span
          initial={false}
          animate={{ opacity: open && cards.length > 1 ? 0 : 1 }}
          transition={{ duration: 0.12 }}
          className="min-w-0 truncate text-muted-foreground text-xs tracking-tight"
        >
          {label}
        </motion.span>
      )}
    </motion.div>
  );
}
