import { Button } from "@ui-sdk/react/button";
import type { ComponentProps } from "react";

export const iconButton =
  "inline-flex size-7 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-foreground/5 hover:text-foreground [&>svg]:size-4";

export function IconButton({
  label,
  ...props
}: ComponentProps<typeof Button> & { label: string }) {
  return (
    <Button
      aria-label={label}
      title={label}
      className={iconButton}
      {...props}
    />
  );
}
