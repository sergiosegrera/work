import { parseMarkdown } from "@tanstack/markdown/parser";
import { parse, stringify } from "yaml";

const isMap = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** A value as text: a list of plain values on one line, anything deeper as YAML. */
function format(value: unknown) {
  if (value === null) return "";
  if (Array.isArray(value) && value.every((item) => typeof item !== "object"))
    return value.join(", ");
  return typeof value === "object" ? stringify(value).trim() : String(value);
}

/** The file's keys and values, or its text if it isn't a YAML mapping. */
function read(source: string) {
  try {
    const data: unknown = parse(source);
    if (isMap(data)) return Object.entries(data);
  } catch {}
  return source;
}

/** The frontmatter of a Markdown file, which the renderer leaves out. */
export function Frontmatter({ children }: { children: string }) {
  const { frontmatter } = parseMarkdown(children);
  if (!frontmatter?.trim()) return null;
  const data = read(frontmatter);
  if (typeof data === "string")
    return (
      <pre className="mb-6 whitespace-pre-wrap border-border border-b pb-3 font-mono text-muted-foreground text-xs">
        {data}
      </pre>
    );
  return (
    <table className="mb-6 w-full text-left text-xs">
      <tbody>
        {data.map(([key, value]) => (
          <tr key={key} className="border-border border-b align-top">
            <th className="w-px whitespace-nowrap py-1.5 pr-6 font-normal text-muted-foreground">
              {key}
            </th>
            <td className="wrap-anywhere whitespace-pre-wrap py-1.5">
              {format(value)}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
