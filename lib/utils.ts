/** What the added icons call to join class names. */
export const cn = (...names: (string | undefined)[]) =>
  names.filter(Boolean).join(" ");
