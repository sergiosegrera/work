import { createHighlighter } from "@tanstack/highlight/core";
import { c } from "@tanstack/highlight/languages/c";
import { cpp } from "@tanstack/highlight/languages/cpp";
import { csharp } from "@tanstack/highlight/languages/csharp";
import { css } from "@tanstack/highlight/languages/css";
import { diff } from "@tanstack/highlight/languages/diff";
import { dockerfile } from "@tanstack/highlight/languages/dockerfile";
import { go } from "@tanstack/highlight/languages/go";
import { html } from "@tanstack/highlight/languages/html";
import { ini } from "@tanstack/highlight/languages/ini";
import { java } from "@tanstack/highlight/languages/java";
import { js } from "@tanstack/highlight/languages/js";
import { json } from "@tanstack/highlight/languages/json";
import { kotlin } from "@tanstack/highlight/languages/kotlin";
import { lua } from "@tanstack/highlight/languages/lua";
import { makefile } from "@tanstack/highlight/languages/makefile";
import { php } from "@tanstack/highlight/languages/php";
import { python } from "@tanstack/highlight/languages/python";
import { r } from "@tanstack/highlight/languages/r";
import { ruby } from "@tanstack/highlight/languages/ruby";
import { rust } from "@tanstack/highlight/languages/rust";
import { scss } from "@tanstack/highlight/languages/scss";
import { shell } from "@tanstack/highlight/languages/shell";
import { sql } from "@tanstack/highlight/languages/sql";
import { swift } from "@tanstack/highlight/languages/swift";
import { toml } from "@tanstack/highlight/languages/toml";
import { ts } from "@tanstack/highlight/languages/ts";
import { tsx } from "@tanstack/highlight/languages/tsx";
import { yaml } from "@tanstack/highlight/languages/yaml";

export const highlighter = createHighlighter({
  languages: [
    c,
    cpp,
    csharp,
    css,
    diff,
    dockerfile,
    go,
    html,
    ini,
    java,
    js,
    json,
    kotlin,
    lua,
    makefile,
    php,
    python,
    r,
    ruby,
    rust,
    scss,
    shell,
    sql,
    swift,
    toml,
    ts,
    tsx,
    yaml,
  ],
});

const LANGS: Record<string, string> = {
  c: "c",
  h: "c",
  cpp: "cpp",
  cc: "cpp",
  hpp: "cpp",
  cs: "csharp",
  css: "css",
  diff: "diff",
  patch: "diff",
  dockerfile: "dockerfile",
  go: "go",
  html: "html",
  htm: "html",
  xml: "html",
  svg: "html",
  ini: "ini",
  java: "java",
  js: "js",
  mjs: "js",
  cjs: "js",
  json: "json",
  kt: "kotlin",
  lua: "lua",
  makefile: "makefile",
  php: "php",
  py: "python",
  r: "r",
  rb: "ruby",
  rs: "rust",
  scss: "scss",
  sh: "shell",
  bash: "shell",
  zsh: "shell",
  sql: "sql",
  swift: "swift",
  toml: "toml",
  ts: "ts",
  mts: "ts",
  cts: "ts",
  tsx: "tsx",
  jsx: "tsx",
  yml: "yaml",
  yaml: "yaml",
};

/** What the highlighter knows a file as, by its extension or whole name. */
export const langOf = (path: string) =>
  LANGS[path.split(/[./]/).pop()?.toLowerCase() ?? ""];
