import { join } from "node:path";
import { BACKGROUND_CONTEXT as ctx } from "@earendil-works/chord/context";
import { createModels } from "@earendil-works/pi-ai/models";
import { openrouterProvider } from "@earendil-works/pi-ai/providers/openrouter";
import {
  createRegistry,
  defineExtension,
  defineTool,
  Harness,
  section,
} from "@earendil-works/pi-durable";
import { NodeExecutionEnv } from "@earendil-works/pi-durable/env/node";
import { SqliteStorage } from "@earendil-works/pi-durable/storage/sqlite";
import { CodingTools } from "@earendil-works/pi-durable/tools";
import { obj, str } from "@earendil-works/pi-schema";
import { Browser } from "./browser";
import { bunSqliteDatabase } from "./bun-sqlite";
import { MODEL, STATE } from "./config";
import { inside } from "./files";
import "./store"; // makes STATE before the harness opens its database there

// Empty Office files to start from: BetterOffice only edits existing ones.
const BLANK = join(import.meta.dir, "blank");

const present = defineTool({
  name: "present",
  description:
    "Show a file of the project to the user in the side panel. Use it for every document or artifact you make for them.",
  parameters: obj({
    path: str({ description: "Path of the file, in the project" }),
  }),
  replay: "safe",
  async execute({ path }, api) {
    const file = api.env && (await inside(api.env.cwd, path));
    if (!file) throw new Error(`No file at ${path} in the project`);
    return { output: [{ type: "text", text: `Showing ${path}` }] };
  },
});

const Cowork = defineExtension({
  name: "cowork",
  tools: [present],
  sections: [
    section(
      "preamble",
      () =>
        `You are a coworker who helps with documents, research, analysis and code. You work in one project folder, your working directory: read and write files there and nowhere else unless asked.

Make deliverables as files, then call present on each so the user sees it. The panel renders .docx, .xlsx, .pptx, .pdf, .md, .html, images and plain text. To work on Office files or PDFs, write a Python script and run it with uv, which fetches what it needs: uv run --with betteroffice-pptx script.py. Keep throwaway scripts in .scratch/. Use paths relative to the project.

For Office files use BetterOffice (betteroffice-docx, betteroffice-xlsx, betteroffice-pptx; imported as betteroffice_docx and so on), not python-docx, openpyxl or python-pptx. Open with Presentation, Workbook or Document .open_path(path), save with .save_path(path), and check your work by rendering to PNG and reading the image. Look up other methods with help().

It can't create a file from nothing, so for a new deck or workbook open a blank one and save it in the project:
- ${join(BLANK, "blank.pptx")}: 16:9, no slides. deck.insert_slide(index), then deck.add_text_box, add_shape and add_picture on deck.slide_ids[index]; geometry is in EMU. deck.set_slide_background(slide_id, {"type": "solid", "color": {"rgb": "102A2C"}}). Render with deck.render_png({"slide": index}).bytes.
- ${join(BLANK, "blank.xlsx")}: one sheet, "Sheet". wb.set_many(0, {"A1": "Item", "B2": "=SUM(A1:A2)"}), wb.set_style(0, "A1:B1", bold=True); wb.apply_ops for sheets, column widths, merges and number formats (see betteroffice_xlsx.ops). Render with wb.render_png({"sheet": 0, "range": "used"}).write(path).

Laying out slides:
- Text boxes wrap their own text. Put a whole paragraph or list in one box, sized to fit it; never wrap lines yourself or measure text with another library.
- Text colours are "#RRGGBB"; a slide background colour is "RRGGBB", without the #.
- A box's text is the story f"story:{shape_id}:0". For mixed styles: deck.set_story_paragraphs(story, [{"runs": [{"text": "Title", "style": {"bold": True, "fontSizePt": 24, "color": "#102A2C"}}]}]). Give every run its size and colour: they don't come from the box.
- bullet: True draws no marker in a new box, so type "• " yourself.
- Keep to the built-in fonts: files you register aren't saved in the deck, so the user sees other ones.
- After each build, run this over every slide and fix what it prints, then look at the renders (it doesn't see text spilling out of a shape drawn behind it):

for i in range(deck.slide_count):
    drawn = deck.render_slide(i).to_dict()["primitives"]
    boxes = [b for b in drawn if b["kind"] == "textBox" and b["lines"]]
    ink = []  # what each box's text covers, which can reach past the box
    for b in boxes:
        lines = b["lines"]
        text = "".join(r["text"] for r in lines[0]["runs"])[:30]
        if b.get("overflow"):
            print(i + 1, "overflows its box:", text)
        ink.append((min(l["x"] for l in lines), lines[0]["y"], max(l["x"] + l["width"] for l in lines), lines[-1]["y"] + lines[-1]["height"], text))
    for n, a in enumerate(ink):
        for c in ink[n + 1:]:
            if min(a[2], c[2]) - max(a[0], c[0]) > 6 and min(a[3], c[3]) - max(a[1], c[1]) > 6:
                print(i + 1, "text overlaps:", a[4], "/", c[4])

In Word files it only reads, renders (doc.render_png({"page": 0}).bytes) and rewrites the text of existing paragraphs (doc.replace_text_at(index, text)). To create a .docx or change its structure, use python-docx. For PDFs use reportlab.

Keep replies short.`,
      { tag: false },
    ),
    section("cwd", (input) => input.env?.cwd),
  ],
});

const models = createModels();
models.setProvider(openrouterProvider());

const registry = createRegistry();
registry.install(CodingTools);
registry.install(Cowork);
registry.install(Browser);

export const harness = await Harness.open(
  await SqliteStorage.open(bunSqliteDatabase(join(STATE, "agent.sqlite"))),
  {
    models,
    registry,
    env: ({ cwd }) => {
      if (!cwd) throw new Error("This chat has no project folder");
      return new NodeExecutionEnv({ cwd });
    },
  },
  ctx,
);
// Finish whatever the last process left unfinished.
harness.resume();

export async function createChat(cwd: string) {
  const conversation = await harness.createConversation(
    {
      ownership: { kind: "ownerless" },
      // Thinking on, so the chat has it to show.
      agent: { model: MODEL, thinkingLevel: "low", cwd },
    },
    ctx,
  );
  return conversation.id;
}
