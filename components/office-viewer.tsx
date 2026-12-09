"use client";

import { DocxEditor, type DocxEditorRef } from "@betteroffice/docx-react";
import { PptxEditor } from "@betteroffice/pptx-react";
import { type XlsxAsyncEditorApi, XlsxEditor } from "@betteroffice/xlsx-react";
import "@betteroffice/docx-react/styles.css";
import { useCallback, useRef } from "react";
import { useFit } from "./use-fit";
import { note, useContent } from "./viewer";

const readBytes = async (response: Response) =>
  new Uint8Array(await response.arrayBuffer());

export function OfficeViewer({
  kind,
  url,
  name,
}: {
  kind: "docx" | "xlsx" | "pptx";
  url: string;
  name: string;
}) {
  const { data, error } = useContent(url, readBytes);
  if (error) return <p className={note}>{error}</p>;
  if (!data) return <p className={note}>Opening…</p>;
  return (
    <div className="absolute inset-x-2 top-0 bottom-2 overflow-hidden rounded-lg">
      {kind === "docx" && <Docx data={data} name={name} />}
      {kind === "xlsx" && <Xlsx data={data} name={name} />}
      {kind === "pptx" && (
        <PptxEditor
          file={data}
          fileName={name}
          fonts={[]}
          readOnly
          showToolbar={false}
        />
      )}
    </div>
  );
}

// What the Word viewer puts around a page: 20px each side, and the padding
// above and below it (see .doc-card in globals.css).
const DOCX_MARGIN = { x: 40, y: 16 };

/** A whole page shows in the panel, whatever the page's or the panel's size. */
function Docx({ data, name }: { data: Uint8Array; name: string }) {
  const editor = useRef<DocxEditorRef>(null);
  const fit = useCallback((box: HTMLElement) => {
    const view = box.querySelector(".docx-editor__scroll-container");
    const page = box.querySelector<HTMLElement>(".canvas-page");
    if (!view || !page?.offsetWidth || !editor.current) return false;
    const zoom = Math.min(
      1.5,
      (view.clientWidth - DOCX_MARGIN.x) / page.offsetWidth,
      (view.clientHeight - DOCX_MARGIN.y) / page.offsetHeight,
    );
    editor.current.setZoom(Math.max(0.3, zoom));
    return true;
  }, []);
  const { ref, refit } = useFit(fit);

  return (
    <div ref={ref} className="size-full">
      <DocxEditor
        ref={editor}
        onReady={refit}
        documentBuffer={data}
        documentName={name}
        readOnly
        showToolbar={false}
        showRuler={false}
        showOutlineButton={false}
        colorMode="system"
      />
    </div>
  );
}

/**
 * Sheets shrink until their used columns show, down to half size; past that
 * they scroll, which beats unreadable.
 */
function Xlsx({ data, name }: { data: Uint8Array; name: string }) {
  const api = useRef<XlsxAsyncEditorApi>(null);
  const zoom = useRef(1);
  const fit = useCallback((box: HTMLElement) => {
    const scroller = box.querySelector('[data-testid="xlsx-scroll"]');
    const sheet = scroller?.firstElementChild as HTMLElement | undefined;
    if (!api.current || !scroller || !sheet?.offsetWidth) return false;
    const natural = sheet.offsetWidth / zoom.current;
    const scale = Math.max(0.5, Math.min(1, scroller.clientWidth / natural));
    if (Math.abs(scale - zoom.current) < 0.01) return true;
    zoom.current = scale;
    void api.current.commands.execute("zoom", { scale });
    return true;
  }, []);
  const { ref, refit } = useFit(fit);

  return (
    <div ref={ref} className="size-full">
      <XlsxEditor
        file={data}
        fileName={name}
        readOnly
        showToolbar={false}
        onReady={(ready) => {
          api.current = ready;
          refit();
        }}
      />
    </div>
  );
}
