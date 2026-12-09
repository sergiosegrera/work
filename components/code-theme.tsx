import { createThemeCss } from "@tanstack/highlight/theme";
import { githubDarkTheme } from "@tanstack/highlight/themes/github-dark";
import { githubLightTheme } from "@tanstack/highlight/themes/github-light";

// Colors for the highlighter's token classes, following the OS. In the base
// layer, so Tailwind's utilities still set a block's padding.
const css = `@layer base {
${createThemeCss({ light: githubLightTheme, lightSelector: ":root" })}
@media (prefers-color-scheme: dark) {
${createThemeCss({ dark: githubDarkTheme, darkSelector: ":root", includeBaseStyles: false })}
}
:root { --th-background: transparent; }
}`;

export function CodeTheme() {
  return (
    <style href="code-theme" precedence="default">
      {css}
    </style>
  );
}
