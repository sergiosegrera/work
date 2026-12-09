import { Button } from "@ui-sdk/react/button";
import type { ComponentProps } from "react";

/** A short bar on a panel's edge that opens what lies past it. */
export function EdgeGrip({
  side,
  label,
  ...props
}: ComponentProps<typeof Button> & { side: "left" | "right"; label: string }) {
  return (
    <Button
      aria-label={label}
      title={label}
      className={`group -translate-y-1/2 absolute top-1/2 flex h-32 w-4 items-center justify-center outline-none ${side === "left" ? "left-0" : "right-0"}`}
      {...props}
    >
      <span className="h-7 w-[3px] rounded-full bg-foreground/20 transition-[height,background-color] group-hover:h-12 group-hover:bg-foreground/70 group-focus-visible:h-12 group-focus-visible:bg-foreground/70 motion-reduce:transition-none" />
    </Button>
  );
}
