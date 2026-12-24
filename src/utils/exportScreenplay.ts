import { saveNativeBlob } from "./nativeSave";

import {
  createFDX,
  createOSF,
  createRTF,
  downloadInterchange,
} from "./screenplayInterchange";

import { loadApplicationPreferences } from "./applicationPreferences";
import {
  Document as DocxDocument,
  Packer,
  Paragraph,
  PageBreak,
  Table,
  TableRow,
  TableCell,
  WidthType,
  BorderStyle,
  TextRun,
  ImageRun,
  AlignmentType,
  Header,
  PageNumber,
  SectionType,
  UnderlineType,
} from "docx";

import {
  titlePage,
  validCoverImage,
  saveProjectAs,
  getFormattedRuns,
} from "../model";

import type {
  FormattedRun,
} from "../model";

import type {
  Project,
  ElementType,
} from "../model";

import type {
  Block,
} from "../model";

import {
  groupDialogue,
} from "./dualDialogue";

import {
  isPageBreak,
} from "./pageBreaks";

import {
  paginateScreenplay,
  renderMeasurement,
} from "./paginationEngine";

import {
  paperDimensions,
  loadEditorPreferences,
} from "./editorPreferences";

import type {
  EditorPreferences,
} from "./editorPreferences";

import {
  pagedPrintCSS,
} from "./pagedPrintStyles";

export type ExportFormat =
  | "pdf"
  | "docx"
  | "fountain"
  | "txt"
  | "takeone"
  | "fdx"
  | "osf"
  | "spmd"
  | "rtf"
  | "html";

export interface ExportOptions {
  paperSize: "A4" | "Letter";
  fontFamily: string;
  kannadaFont: string;
  fontSize: number;
  includeTitlePage: boolean;
  sceneNumbers: boolean;
  pageNumbers: boolean;
  includeMarkers: boolean;
  boldHeadings: boolean;
  underlineHeadings: boolean;
  watermark: string;
}

function baseExportOptions(
  project: Project
): ExportOptions {
  const cover = titlePage(project);

  const preferences =
    loadEditorPreferences();

  return {
    paperSize:
      preferences.paperSize,

    fontFamily:
      preferences.fontFamily,

    kannadaFont:
      "Noto Sans Kannada",

    fontSize:
      preferences.fontSize,

    includeTitlePage:
      cover.include,

    sceneNumbers:
      preferences.sceneNumbers,

    pageNumbers:
      preferences.pageNumbers,

    includeMarkers:
      cover.printMarkers,

    boldHeadings:
      preferences.boldHeadings,

    underlineHeadings:
      preferences.underlineHeadings,

    watermark: "",
  };
}

/* FILE HELPERS */

function filename(title: string): string {
  return (
    title
      .replace(/[<>:"/\\|?*\u0000-\u001F]/g, "_")
      .trim()
      .replace(/[. ]+$/, "") ||
    "Untitled screenplay"
  );
}

function saveBlob(
  blob: Blob,
  name: string
): Promise<boolean> {
  return saveNativeBlob(blob, name);
}


function escapeHTML(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function safeFont(value: string): string {
  return value.replace(
    /[^a-zA-Z0-9 _-]/g,
    ""
  );
}

/* TEXT CLEANING */

function cleanText(text: string): string {
  return text
    .replace(/\r\n?/g, "\n")
    .trim();
}

function cleanHeading(heading: string): string {
  return cleanText(heading)
    .replace(
      /^(?:\d+[.)]\s*)+(?=(?:INT\.|EXT\.|I\/E\.))/i,
      ""
    )
    .toUpperCase();
}

function sceneHeading(
  heading: string,
  index: number,
  options: ExportOptions
): string {
  const value = cleanHeading(heading);

  return options.sceneNumbers
    ? `${index + 1}. ${value}`
    : value;
}

function normalizeText(
  type: ElementType,
  text: string
): string {
  const value = cleanText(text);

  if (
    type === "Character" ||
    type === "Transition"
  ) {
    return value.toUpperCase();
  }

  return value;
}

function visibleBlocks(
  project: Project,
  options: ExportOptions
) {
  return project.scenes.map((scene) => ({
    ...scene,

    blocks: scene.blocks.filter(
      (block) =>
        block.text.trim() &&
        (
          isPageBreak(block) ||
          options.includeMarkers ||
          block.type !== "Marker"
        )
    ),
  }));
}

function exportFormattedRuns(
  type: ElementType,
  text: string,
  formatting?: FormattedRun[]
): FormattedRun[] {
  const runs = getFormattedRuns(
    text,
    formatting
  ).map((run) => ({
    text:
      type === "Character" ||
      type === "Transition"
        ? run.text.toUpperCase()
        : run.text,

    styles: run.styles,
  }));

  const combined = runs
    .map((run) => run.text)
    .join("");

  const start =
    combined.length -
    combined.trimStart().length;

  const end =
    combined.trimEnd().length;

  let position = 0;

  const result: FormattedRun[] = [];

  for (const run of runs) {
    const runStart = position;

    const runEnd =
      position + run.text.length;

    position = runEnd;

    const from =
      Math.max(start, runStart);

    const to =
      Math.min(end, runEnd);

    if (to <= from) continue;

    result.push({
      text: run.text.slice(
        from - runStart,
        to - runStart
      ),

      styles: run.styles,
    });
  }

  return result;
}

function formattedHTML(
  type: ElementType,
  text: string,
  formatting?: FormattedRun[]
): string {
  return exportFormattedRuns(
    type,
    text,
    formatting
  )
    .map((run) => {
      let value = escapeHTML(
        run.text.replace(/\r\n?/g, "\n")
      );

      if (run.styles.includes("bold")) {
        value = "<strong>" + value + "</strong>";
      }

      if (run.styles.includes("italic")) {
        value = "<em>" + value + "</em>";
      }

      if (run.styles.includes("underline")) {
        value = "<u>" + value + "</u>";
      }

      if (run.styles.includes("strike")) {
        value = "<s>" + value + "</s>";
      }

      return value;
    })
    .join("");
}

/* PDF DOCUMENT */

export function createPrintHTML(
  project: Project,
  options: ExportOptions
): string {
  const cover = titlePage(project);

  const font = safeFont(
    options.fontFamily
  );

  const kannadaFont = safeFont(
    options.kannadaFont
  );

  const paper =
    options.paperSize === "Letter"
      ? "Letter"
      : "A4";

  const fontSize = Math.max(
    10,
    Math.min(18, options.fontSize)
  );

  const credits = cover.credits
    .filter(
      (credit) => credit.names.trim()
    )
    .map(
      (credit) =>
        `<div class="credit">` +
        `<div class="credit-role">${escapeHTML(cleanText(credit.role))}</div>` +
        `<div class="credit-name">${escapeHTML(cleanText(credit.names))}</div>` +
        `</div>`
    )
    .join("");

  const title = options.includeTitlePage
    ? `
      <section class="cover">

        <div class="cover-main${validCoverImage(cover.coverImage) ? " has-photo" : ""}">
          ${validCoverImage(cover.coverImage) ? `<img alt="Film cover" class="print-cover-image" src="${cover.coverImage}" style="width:${cover.coverImageSize === "small" ? 45 : cover.coverImageSize === "large" ? 90 : 68}mm;height:${cover.coverImageSize === "small" ? 30 : cover.coverImageSize === "large" ? 60 : 45}mm" />` : ""}

          <h1>${escapeHTML(cleanText(project.title))}</h1>

          ${
            cover.subtitle.trim()
              ? `<div class="subtitle">${escapeHTML(cleanText(cover.subtitle))}</div>`
              : ""
          }

          <div class="credits">${credits}</div>

        </div>

        <div class="cover-footer">

          <div>${escapeHTML(cleanText(cover.draft))}</div>

          <div>${escapeHTML(cleanText(cover.contact))}</div>

        </div>

      </section>
    `
    : "";

  const screenplay = visibleBlocks(
    project,
    options
  )
    .map((scene, index) => {
      const heading = cleanHeading(
        scene.heading
      );

      const headingHTML =
        `<h2 class="heading">` +
        (
          options.sceneNumbers
            ? `<span class="scene-number">${index + 1}.</span>`
            : ""
        ) +
        `<span class="heading-text">${escapeHTML(heading)}</span>` +
        `</h2>`;

      function renderBlock(
        block: Block
      ) {
        if (isPageBreak(block)) {
          return '<div class="manual-page-break"></div>';
        }

        return `<p class="${block.type.toLowerCase()}">${formattedHTML(
          block.type,
          block.text,
          block.formatting
        )}</p>`;
      }

      const blocksHTML = groupDialogue(
        scene.blocks
      )
        .map((group) => {
          if (group.kind === "single") {
            return renderBlock(
              group.block
            );
          }

          return (
            '<div class="dual-dialogue">' +

            '<div class="dual-column">' +
            group.left.map(renderBlock).join("") +
            '</div>' +

            '<div class="dual-column">' +
            group.right.map(renderBlock).join("") +
            '</div>' +

            '</div>'
          );
        })
        .join("");

      return (
        `<section class="scene">` +
        headingHTML +
        blocksHTML +
        `</section>`
      );
    })
    .join("");

  return `
<!doctype html>

<html lang="en">

<head>

<meta charset="UTF-8">

<title>${escapeHTML(project.title)}</title>

<style>

  @page {
    size: ${paper};
    margin: 20mm 20mm 20mm 30mm;

    ${
      options.pageNumbers
        ? `
          @top-right {
            content: counter(page);
            font-family: "${font}", monospace;
            font-size: 10pt;
            color: black;
          }
        `
        : `
          @top-right {
            content: none;
          }
        `
    }

    @top-left {
      content: none;
    }

    @bottom-left {
      content: none;
    }

    @bottom-right {
      content: none;
    }
  }

  @page cover-page {
    margin: 20mm;

    @top-right {
      content: none;
    }

    @top-left {
      content: none;
    }

    @bottom-left {
      content: none;
    }

    @bottom-right {
      content: none;
    }
  }

  * {
    box-sizing: border-box;
  }

  html,
  body {
    margin: 0;
    padding: 0;

    background: white;
    color: black;
  }

  body {
    font-family:
      "${font}",
      "${kannadaFont}",
      "Noto Sans Devanagari",
      "Noto Sans Tamil",
      "Noto Sans Telugu", "Noto Sans Malayalam",
      "Tunga",
      "Nirmala UI",
      monospace;

    font-size: ${fontSize}pt;

    line-height: 1.5;

    white-space: normal;

    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }

  /* TITLE PAGE */

  .cover {
    page: cover-page;

    break-after: page;

    min-height: ${
      options.paperSize === "A4"
        ? "248mm"
        : "230mm"
    };

    display: flex;
    flex-direction: column;

    justify-content: space-between;
  }

  .cover-main {
    padding-top: 55mm;
    text-align: center;
  }

  .cover-main.has-photo { padding-top: 12mm; }
  .print-cover-image { display: block; margin: 0 auto 7mm; object-fit: contain; }

  .cover h1 {
    font-size: 22pt;

    font-weight: bold;

    margin: 0 0 8mm;

    white-space: pre-wrap;

    overflow-wrap: anywhere;
  }

  .subtitle {
    font-size: 12pt;

    margin: 0 0 10mm;

    white-space: pre-wrap;
  }

  .credits {
    margin-top: 12mm;
  }

  .credit {
    margin-bottom: 6mm;

    break-inside: avoid;
  }

  .credit-role {
    font-size: 11pt;
    margin-bottom: 2mm;
  }

  .credit-name {
    font-size: 12pt;
    white-space: pre-wrap;
  }

  .cover-footer {
    font-size: 10pt;
    white-space: pre-line;
  }

  /* SCENE FORMATTING */

  .scene {
    margin: 0;
    padding: 0;
  }

  .heading {
    display: block;

    position: relative;

    margin: 18pt 0 9pt;

    padding: 0;

    font-family: inherit;

    font-size: inherit;

    font-weight: ${
      options.boldHeadings
        ? "bold"
        : "normal"
    };

    text-align: left;

    line-height: 1.5;

    white-space: normal;

    overflow-wrap: anywhere;

    break-after: avoid;

    break-inside: avoid;

    text-decoration: none;
  }

  .scene:first-child .heading {
    margin-top: 0;
  }

  .scene-number {
    display: inline-block;

    min-width: 25px;

    margin-right: 5px;

    text-decoration: none;
  }

  .heading-text {
    text-decoration: ${
      options.underlineHeadings
        ? "underline"
        : "none"
    };

    text-underline-offset: 3px;

    text-decoration-thickness: 1px;

    white-space: pre-wrap;
  }

  /* SCREENPLAY PARAGRAPHS */

  p {
    margin: 0 0 9pt;

    padding: 0;

    font-family: inherit;

    font-size: inherit;

    font-weight: normal;

    line-height: 1.5;

    white-space: pre-wrap;

    overflow-wrap: anywhere;

    orphans: 2;
    widows: 2;
  }

  .action {
    margin-left: 0;

    margin-right: 0;

    text-align: left;
  }

  .dual-dialogue {
    display: grid;

    grid-template-columns:
      minmax(0, 1fr) minmax(0, 1fr);

    gap: 6mm;

    margin: 7pt 0 9pt;

    align-items: start;

    break-inside: avoid;
  }

  .dual-dialogue .character {
    margin: 0 0 3pt;

    text-align: center;
  }

  .dual-dialogue .dialogue {
    margin: 0 0 6pt;

    text-align: left;
  }

  .dual-dialogue .parenthetical {
    margin: 0 4mm;

    text-align: left;
  }

  .dual-column {
    min-width: 0;

    overflow-wrap: anywhere;
  }

  .character {
    margin-left: 35%;

    margin-right: 5%;

    margin-top: 7pt;

    margin-bottom: 0;

    text-transform: uppercase;

    text-align: left;

    break-after: avoid;

    break-inside: avoid;
  }

  .dialogue {
    margin-left: 17%;

    margin-right: 18%;

    margin-top: 0;

    margin-bottom: 9pt;

    text-align: left;
  }

  .parenthetical {
    margin-left: 27%;

    margin-right: 28%;

    margin-top: 0;

    margin-bottom: 0;

    text-align: left;

    break-after: avoid;

    break-inside: avoid;
  }

  .transition {
    margin: 12pt 0 9pt;

    text-align: right;

    text-transform: uppercase;
  }

  .manual-page-break {
    display: block;

    height: 0;

    margin: 0;

    padding: 0;

    break-after: page;

    page-break-after: always;
  }

  .marker {
    margin: 15pt 0;

    text-align: center;

    font-weight: bold;

    break-after: avoid;
  }

  /* OPTIONAL WATERMARK */

  .watermark {
    position: fixed;

    top: 42%;

    left: 10%;

    width: 80%;

    transform: rotate(-35deg);

    text-align: center;

    font-size: 36pt;

    font-weight: bold;

    color: rgba(0, 0, 0, 0.08);

    pointer-events: none;

    z-index: 10;
  }

  @media screen {
    body {
      max-width: 170mm;

      margin: 30px auto;

      padding: 20px;
    }
  }

  @media print {
    html,
    body {
      margin: 0;

      padding: 0;

      max-width: none;
    }
  }

</style>

</head>

<body>

  ${
    options.watermark.trim()
      ? `<div class="watermark">${escapeHTML(cleanText(options.watermark))}</div>`
      : ""
  }

  ${title}

  <main>${screenplay}</main>

</body>

</html>
`;
}


async function preparePaginatedPrint(
  printDocument: Document,

  project: Project,

  options: ExportOptions
) {
  const dimensions =
    paperDimensions[
      options.paperSize
    ];

  const font =
    safeFont(
      options.fontFamily
    );

  const kannadaFont =
    safeFont(
      options.kannadaFont
    );

  const preferences: EditorPreferences = {
    paperSize:
      options.paperSize,

    fontFamily:
      options.fontFamily as
        EditorPreferences["fontFamily"],

    fontSize:
      options.fontSize,

    zoom: 100,

    boldHeadings:
      options.boldHeadings,

    underlineHeadings:
      options.underlineHeadings,

    sceneNumbers:
      options.sceneNumbers,

    pageNumbers:
      options.pageNumbers,
  };

  // The iframe does not automatically
  // inherit fonts loaded by the app.

  const fontRules: string[] = [];

  for (
    const sheet of Array.from(
      document.styleSheets
    )
  ) {
    try {
      for (
        const rule of Array.from(
          sheet.cssRules
        )
      ) {
        if (
          rule.type === CSSRule.FONT_FACE_RULE
        ) {
          fontRules.push(
            rule.cssText
          );
        }
      }
    } catch {
      // Cross-origin stylesheets
      // may not expose CSS rules.
    }
  }

  if (fontRules.length) {
    const fontStyle =
      printDocument.createElement(
        "style"
      );

    fontStyle.textContent =
      fontRules.join("\n");

    printDocument.head.appendChild(
      fontStyle
    );
  }

  const style =
    printDocument.createElement(
      "style"
    );

  style.textContent =
    pagedPrintCSS +
    "\n" +
    [
      ":root {",

      "--to-paper-width:" +
        dimensions.width +
        ";",

      "--to-paper-height:" +
        dimensions.height +
        ";",

      '--to-preview-font: "' +
        font +
        '", "' +
        kannadaFont +
        '", "Noto Sans Devanagari", "Noto Sans Tamil", "Noto Sans Telugu", "Noto Sans Malayalam", "Nirmala UI", monospace;',

      "--to-preview-font-size:" +
        options.fontSize +
        "pt;",

      "--to-heading-weight:" +
        (
          options.boldHeadings
            ? "700"
            : "400"
        ) +
        ";",

      "--to-heading-decoration:" +
        (
          options.underlineHeadings
            ? "underline"
            : "none"
        ) +
        ";",

      "}",

      "@page {",

      "size:" +
        (
          options.paperSize === "A4"
            ? "A4"
            : "letter"
        ) +
        ";",

      "margin:0;",

      "@top-left { content:none; }",

      "@top-right { content:none; }",

      "@bottom-left { content:none; }",

      "@bottom-right { content:none; }",

      "}",

      "@page cover-page {",

      "margin:0;",

      "}",

      "html, body {",

      "width:" +
        dimensions.width +
        ";",

      "margin:0 !important;",

      "padding:0 !important;",

      "max-width:none !important;",

      "}",

      ".cover {",

      "box-sizing:border-box;",

      "width:" +
        dimensions.width +
        ";",

      "min-height:0;",

      "height:" +
        dimensions.height +
        ";",

      "padding:20mm;",

      "margin:0;",

      "break-after:page;",

      "page-break-after:always;",

      "}",

      ".cover-footer {",

      "padding-bottom:5mm;",

      "}",

      ".to-print-measurement {",

      "position:absolute;",

      "left:0;",

      "top:0;",

      "visibility:hidden;",

      "pointer-events:none;",

      "}",

      "@media print {",

      ".to-print-measurement {",

      "display:none !important;",

      "}",

      "}",

    ].join("\n");

  printDocument.head.appendChild(
    style
  );

  const { prepareDirectPdfFonts } = await import("./directPdf");
  await prepareDirectPdfFonts(printDocument, options);

  const main =
    printDocument.querySelector(
      "main"
    );

  if (!main) {
    throw new Error(
      "Cannot locate screenplay print container."
    );
  }

  // Remove the old continuous-flow
  // screenplay generated by createPrintHTML.

  main.replaceChildren();

  main.className =
    "to-paged-print-document";

  const measurementPaper =
    printDocument.createElement(
      "div"
    );

  measurementPaper.className =
    "to-preview-paper to-print-measurement";

  const measurementArea =
    printDocument.createElement(
      "div"
    );

  measurementArea.className =
    "to-preview-body";

  measurementPaper.appendChild(
    measurementArea
  );

  printDocument.body.appendChild(
    measurementPaper
  );

  try {
    // Apply actual print typography
    // before measuring any text.

    measurementArea.getBoundingClientRect();

    if (printDocument.fonts) {
      const fontSpec =
        options.fontSize +
        'pt "' +
        font +
        '"';

      await Promise.allSettled([
        printDocument.fonts.load(
          fontSpec
        ),

        printDocument.fonts.load(
          options.fontSize +
          'pt "' +
          kannadaFont +
          '"',

          "ಕನ್ನಡ ಚಿತ್ರಕಥೆ"
        ),
      ]);

      await printDocument.fonts.ready;
    }

    const pagination =
      paginateScreenplay(
        project.scenes,

        preferences,

        measurementArea,

        {
          includeMarkers:
            options.includeMarkers,
        }
      );

    if (
      pagination.warnings.length
    ) {
      console.warn(
        "PDF pagination warnings:",

        pagination.warnings
      );
    }

    // Render actual physical pages,
    // rather than relying on browser
    // paragraph pagination.

    pagination.pages.forEach(
      (lines, index) => {
        const paper =
          printDocument.createElement(
            "section"
          );

        paper.className =
          "to-preview-paper";

        if (options.pageNumbers) {
          const pageNumber =
            printDocument.createElement(
              "span"
            );

          pageNumber.className =
            "to-page-number";

          pageNumber.textContent =
            String(index + 1) + ".";

          paper.appendChild(
            pageNumber
          );
        }

        const body =
          printDocument.createElement(
            "div"
          );

        body.className =
          "to-preview-body";

        for (
          const line of lines
        ) {
          const element =
            printDocument.createElement(
              "p"
            );

          element.className =
            "to-print-line to-print-" +
            line.kind.toLowerCase();

          renderMeasurement(
            element,

            line,

            preferences
          );

          body.appendChild(
            element
          );
        }

        paper.appendChild(body);

        main.appendChild(paper);
      }
    );
  } finally {
    measurementPaper.remove();
  }
}

/* PDF EXPORT */

export async function exportPDF(
  project: Project,
  options: ExportOptions
) {
  const iframe = document.createElement(
    "iframe"
  );

  iframe.style.position = "fixed";
  iframe.style.left = "-10000px";
  iframe.style.top = "0";
  iframe.style.width = "1000px";
  iframe.style.height = "1200px";
  iframe.style.border = "0";

  iframe.setAttribute(
    "aria-hidden",
    "true"
  );

  let timeoutId: number | undefined;

  const loaded = new Promise<void>(
    (resolve, reject) => {
      iframe.onload = () => {
        window.clearTimeout(timeoutId);
        resolve();
      };

      iframe.onerror = () => {
        window.clearTimeout(timeoutId);

        reject(
          new Error(
            "Could not load the print document."
          )
        );
      };

      timeoutId = window.setTimeout(
        () => {
          reject(
            new Error(
              "Print document loading timed out."
            )
          );
        },
        15000
      );
    }
  );

  iframe.srcdoc = createPrintHTML(
    project,
    options
  );

  document.body.appendChild(iframe);

  try {
    await loaded;

    const printWindow =
      iframe.contentWindow;

    const printDocument =
      iframe.contentDocument;

    if (
      !printWindow ||
      !printDocument
    ) {
      throw new Error(
        "Unable to prepare the print document."
      );
    }

    if (printDocument.fonts) {
      await printDocument.fonts.ready;
    }

    await Promise.all(Array.from(printDocument.images).map(img => img.decode().catch(() => {})));
    await preparePaginatedPrint(
      printDocument,

      project,

      options
    );

    const { buildDirectPdf } = await import("./directPdf");
    const blob = await buildDirectPdf(printDocument, options, project.title, project.author || "");
    return await saveBlob(blob, filename(project.title) + ".pdf");
  } catch (error) {
    iframe.remove();

    throw error;
  } finally {
    iframe.remove();
    window.clearTimeout(timeoutId);
  }
}

/* DOCX FONT HANDLING */

function containsKannada(
  text: string
): boolean {
  return /[\u0C80-\u0CFF]/u.test(text);
}

function createRuns(
  text: string,
  options: ExportOptions,
  bold = false,
  underline = false,
  size = options.fontSize,
  italic = false,
  strike = false
): TextRun[] {
  const runs: TextRun[] = [];

  text
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .forEach((line, index) => {
      const segments =
        line.match(
          /[\u0900-\u097F\u200C\u200D]+|[\u0B80-\u0BFF\u200C\u200D]+|[\u0C00-\u0C7F\u200C\u200D]+|[\u0C80-\u0CFF\u200C\u200D]+|[\u0D00-\u0D7F\u200C\u200D]+|[^\u0900-\u097F\u0B80-\u0D7F\u200C\u200D]+|[\s\S]/gu
        ) || [""];

      segments.forEach(
        (segment, segmentIndex) => {
          runs.push(
            new TextRun({
              text: segment,

              font: containsKannada(segment)
                ? options.kannadaFont
                : /[\u0900-\u097F]/u.test(segment) ? "Noto Sans Devanagari"
                : /[\u0B80-\u0BFF]/u.test(segment) ? "Noto Sans Tamil"
                : /[\u0C00-\u0C7F]/u.test(segment) ? "Noto Sans Telugu"
                : /[\u0D00-\u0D7F]/u.test(segment) ? "Noto Sans Malayalam"
                : options.fontFamily,

              size: size * 2,

              bold,
              italics: italic,
              strike,

              underline: underline
                ? {
                    type: UnderlineType.SINGLE,
                  }
                : undefined,

              break:
                index > 0 &&
                segmentIndex === 0
                  ? 1
                  : undefined,
            })
          );
        }
      );
    });

  return runs;
}

function createStyledRuns(
  type: ElementType,
  text: string,
  options: ExportOptions,
  formatting?: FormattedRun[]
): TextRun[] {
  const result: TextRun[] = [];

  for (
    const run of exportFormattedRuns(
      type,
      text,
      formatting
    )
  ) {
    const lines = run.text
      .replace(/\r\n?/g, "\n")
      .split("\n");

    lines.forEach((line, index) => {
      if (index > 0) {
        result.push(
          new TextRun({
            break: 1,
          })
        );
      }

      if (!line) return;

      result.push(
        ...createRuns(
          line,
          options,

          type === "Marker" ||
            run.styles.includes("bold"),

          run.styles.includes("underline"),

          options.fontSize,

          run.styles.includes("italic"),

          run.styles.includes("strike")
        )
      );
    });
  }

  return result.length
    ? result
    : [new TextRun("")];
}

/* DOCX PARAGRAPH FORMATTING */

function screenplayParagraph(
  type: ElementType | "Heading",
  text: string,
  options: ExportOptions,
  formatting?: FormattedRun[]
): Paragraph {
  const isHeading =
    type === "Heading";

  return new Paragraph({
    children:
      type === "Heading"
        ? createRuns(
            text,
            options,
            options.boldHeadings,
            options.underlineHeadings
          )
        : createStyledRuns(
            type,
            text,
            options,
            formatting
          ),

    alignment:
      type === "Transition"
        ? AlignmentType.RIGHT
        : type === "Marker"
          ? AlignmentType.CENTER
          : AlignmentType.LEFT,

    indent: {
      left:
        type === "Character"
          ? 2880
          : type === "Dialogue"
            ? 1440
            : type === "Parenthetical"
              ? 2160
              : 0,

      right:
        type === "Dialogue"
          ? 1440
          : type === "Parenthetical"
            ? 2160
            : 0,
    },

    spacing: {
      before:
        isHeading
          ? 240
          : type === "Character"
            ? 120
            : 0,

      after:
        type === "Character" ||
        type === "Parenthetical"
          ? 0
          : 120,

      line: 360,
    },

    keepNext:
      isHeading ||
      type === "Character" ||
      type === "Parenthetical" ||
      type === "Marker",

    widowControl: true,
  });
}

function createDualDialogueTable(
  left: Block[],
  right: Block[],
  options: ExportOptions
): Table {
  const noBorder = {
    style: BorderStyle.NONE,
    size: 0,
    color: "FFFFFF",
  };

  function createColumn(
    blocks: Block[]
  ) {
    return new TableCell({
      width: {
        size: 50,
        type: WidthType.PERCENTAGE,
      },

      margins: {
        top: 80,
        bottom: 80,
        left: 160,
        right: 160,
      },

      children: blocks.map(
        (block) =>
          new Paragraph({
            children: createStyledRuns(
              block.type,
              block.text,
              options,
              block.formatting
            ),

            alignment:
              block.type === "Character"
                ? AlignmentType.CENTER
                : AlignmentType.LEFT,

            indent: {
              left:
                block.type === "Parenthetical"
                  ? 240
                  : 0,
            },

            spacing: {
              before: 0,

              after:
                block.type === "Dialogue"
                  ? 120
                  : 0,

              line: 360,
            },

            keepNext:
              block.type === "Character" ||
              block.type === "Parenthetical",

            widowControl: true,
          })
      ),
    });
  }

  return new Table({
    width: {
      size: 100,
      type: WidthType.PERCENTAGE,
    },

    borders: {
      top: noBorder,
      bottom: noBorder,
      left: noBorder,
      right: noBorder,
      insideHorizontal: noBorder,
      insideVertical: noBorder,
    },

    rows: [
      new TableRow({
        children: [
          createColumn(left),
          createColumn(right),
        ],
      }),
    ],
  });
}

/* DOCX EXPORT */

export async function exportDOCX(
  project: Project,
  options: ExportOptions
) {
  const cover = titlePage(project);

  const coverParagraphs: Paragraph[] = [];

  if (options.includeTitlePage) {
    if (validCoverImage(cover.coverImage)) {
      const img = new Image(); img.src = cover.coverImage; await img.decode();
      const width = cover.coverImageSize === "small" ? 180 : cover.coverImageSize === "large" ? 360 : 270;
      const ratio = Math.min(width / img.naturalWidth, width * 2 / 3 / img.naturalHeight);
      coverParagraphs.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 600, after: 300 }, children: [new ImageRun({ type: "jpg", data: Uint8Array.from(atob(cover.coverImage.split(",")[1]), ch => ch.charCodeAt(0)), transformation: { width: Math.max(1, Math.round(img.naturalWidth * ratio)), height: Math.max(1, Math.round(img.naturalHeight * ratio)) } })] }));
    }
    coverParagraphs.push(
      new Paragraph({
        children: createRuns(
          cleanText(project.title),
          options,
          true,
          false,
          22
        ),

        alignment: AlignmentType.CENTER,

        spacing: {
          before: validCoverImage(cover.coverImage) ? 200 : 3000,
          after: 300,
        },
      })
    );

    if (cover.subtitle.trim()) {
      coverParagraphs.push(
        new Paragraph({
          children: createRuns(
            cleanText(cover.subtitle),
            options
          ),

          alignment: AlignmentType.CENTER,

          spacing: {
            after: 400,
          },
        })
      );
    }

    for (const credit of cover.credits) {
      if (!credit.names.trim()) continue;

      coverParagraphs.push(
        new Paragraph({
          children: createRuns(
            cleanText(credit.role),
            options
          ),

          alignment: AlignmentType.CENTER,

          spacing: {
            before: 260,
            after: 50,
          },

          keepNext: true,
        })
      );

      coverParagraphs.push(
        new Paragraph({
          children: createRuns(
            cleanText(credit.names),
            options
          ),

          alignment: AlignmentType.CENTER,

          spacing: {
            after: 180,
          },
        })
      );
    }

    if (cover.draft.trim()) {
      coverParagraphs.push(
        new Paragraph({
          children: createRuns(
            cleanText(cover.draft),
            options
          ),

          spacing: {
            before: 900,
          },

          alignment: AlignmentType.CENTER,
        })
      );
    }

    if (cover.contact.trim()) {
      coverParagraphs.push(
        new Paragraph({
          children: createRuns(
            cleanText(cover.contact),
            options,
            false,
            false,
            10
          ),

          spacing: {
            before: 240,
          },
        })
      );
    }
  }

  const scriptParagraphs: (
    Paragraph | Table
  )[] = [];

  visibleBlocks(
    project,
    options
  ).forEach((scene, index) => {
    scriptParagraphs.push(
      screenplayParagraph(
        "Heading",

        sceneHeading(
          scene.heading,
          index,
          options
        ),

        options
      )
    );

    for (
      const group of groupDialogue(
        scene.blocks
      )
    ) {
      if (group.kind === "dual") {
        scriptParagraphs.push(
          createDualDialogueTable(
            group.left,
            group.right,
            options
          )
        );

        continue;
      }

      const block = group.block;

      if (isPageBreak(block)) {
        scriptParagraphs.push(
          new Paragraph({
            children: [
              new PageBreak(),
            ],

            spacing: {
              before: 0,
              after: 0,
            },
          })
        );

        continue;
      }

      scriptParagraphs.push(
        screenplayParagraph(
          block.type,

          block.text,

          options,

          block.formatting
        )
      );
    }
  });

  if (!scriptParagraphs.length) {
    scriptParagraphs.push(
      new Paragraph("")
    );
  }

  const page = {
    size:
      options.paperSize === "A4"
        ? {
            width: 11906,
            height: 16838,
          }
        : {
            width: 12240,
            height: 15840,
          },

    margin: {
      top: 1134,
      bottom: 1134,
      left: 1701,
      right: 1134,
      header: 500,
      footer: 500,
    },
  };

  const doc = new DocxDocument({
    title: project.title,

    creator: project.author,

    description:
      "Screenplay exported using InkKathe",

    sections: [
      ...(
        options.includeTitlePage
          ? [
              {
                properties: {
                  page,
                },

                children: coverParagraphs,
              },
            ]
          : []
      ),

      {
        properties: {
          type: SectionType.NEXT_PAGE,

          page: {
            ...page,

            pageNumbers: {
              start: 1,
            },
          },
        },

        headers: options.pageNumbers
          ? {
              default: new Header({
                children: [
                  new Paragraph({
                    alignment:
                      AlignmentType.RIGHT,

                    children: [
                      new TextRun({
                        children: [
                          PageNumber.CURRENT,
                        ],

                        font: options.fontFamily,

                        size: 20,
                      }),
                    ],
                  }),
                ],
              }),
            }
          : undefined,

        children: scriptParagraphs,
      },
    ],
  });

  const blob = await Packer.toBlob(doc);

  return saveBlob(
    blob,
    `${filename(project.title)}.docx`
  );
}

/* FOUNTAIN EXPORT */

export function createFountain(
  project: Project,
  options: ExportOptions
): string {
  const cover = titlePage(project);

  const lines: string[] = [];

  if (options.includeTitlePage) {
    lines.push(
      `Title: ${cleanText(project.title)}`
    );

    if (cover.subtitle.trim()) {
      lines.push(
        `Subtitle: ${cleanText(cover.subtitle)}`
      );
    }

    for (const credit of cover.credits) {
      const names = credit.names.trim();

      if (!names) continue;

      lines.push(`${credit.role}:`);

      names.split("\n").forEach(
        (name) => {
          lines.push(`    ${name}`);
        }
      );
    }

    if (cover.draft.trim()) {
      lines.push(
        `Draft date: ${cleanText(cover.draft)}`
      );
    }

    if (cover.contact.trim()) {
      lines.push("Contact:");

      cover.contact
        .split("\n")
        .forEach((line) => {
          lines.push(`    ${line}`);
        });
    }

    lines.push("");
  }

  visibleBlocks(
    project,
    options
  ).forEach((scene, index) => {
    const heading =
      cleanHeading(scene.heading);

    lines.push("");

    lines.push(
      `.${heading}${
        options.sceneNumbers
          ? ` #${index + 1}#`
          : ""
      }`
    );

    lines.push("");

    for (const block of scene.blocks) {
      const text = normalizeText(
        block.type,
        block.text
      );

      switch (block.type) {
        case "Action":
          lines.push(`!${text}`);
          lines.push("");
          break;

        case "Character":
          if (
            lines.length &&
            lines[lines.length - 1] !== ""
          ) {
            lines.push("");
          }

          lines.push(`@${text}`);
          break;

        case "Dialogue":
          lines.push(text);
          break;

        case "Parenthetical":
          lines.push(
            text.startsWith("(")
              ? text
              : `(${text})`
          );
          break;

        case "Transition":
          lines.push("");
          lines.push(`>${text}`);
          lines.push("");
          break;

        case "Marker":
          lines.push("");

          lines.push(
            isPageBreak(block)
              ? "==="

              : `[[${text}]]`
          );

          lines.push("");

          break;
      }
    }

    lines.push("");
  });

  return lines.join("\n").trim();
}

export async function exportFountain(
  project: Project,
  options: ExportOptions
) {
  return saveBlob(
    new Blob(
      [
        createFountain(
          project,
          options
        ),
      ],

      {
        type: "text/plain;charset=utf-8",
      }
    ),

    `${filename(project.title)}.fountain`
  );
}

/* PLAIN TEXT EXPORT */

export function createPlainText(
  project: Project,
  options: ExportOptions
): string {
  const cover = titlePage(project);

  const lines: string[] = [];

  if (options.includeTitlePage) {
    lines.push(
      cleanText(project.title),
      ""
    );

    if (cover.subtitle.trim()) {
      lines.push(
        cleanText(cover.subtitle),
        ""
      );
    }

    for (const credit of cover.credits) {
      if (!credit.names.trim()) continue;

      lines.push(
        cleanText(credit.role),

        cleanText(credit.names),

        ""
      );
    }

    if (cover.draft.trim()) {
      lines.push(
        cleanText(cover.draft)
      );
    }

    if (cover.contact.trim()) {
      lines.push(
        cleanText(cover.contact)
      );
    }

    lines.push("", "");
  }

  visibleBlocks(
    project,
    options
  ).forEach((scene, index) => {
    lines.push(
      sceneHeading(
        scene.heading,
        index,
        options
      ),

      ""
    );

    for (const block of scene.blocks) {
      const text = normalizeText(
        block.type,
        block.text
      );

      switch (block.type) {
        case "Character":
          lines.push(
            `                    ${text}`
          );
          break;

        case "Dialogue":
          lines.push(
            text
              .split("\n")
              .map(
                (line) => `          ${line}`
              )
              .join("\n"),

            ""
          );
          break;

        case "Parenthetical":
          lines.push(
            `              ${text}`
          );
          break;

        case "Marker":
          lines.push(
            isPageBreak(block)
              ? "\f"

              : `[${text}]`,

            ""
          );

          break;

        case "Transition":
          lines.push(
            `                              ${text}`,

            ""
          );
          break;

        default:
          lines.push(text, "");
          break;
      }
    }

    lines.push("");
  });

  return lines.join("\n");
}

export async function exportTXT(
  project: Project,
  options: ExportOptions
) {
  return saveBlob(
    new Blob(
      [
        "\uFEFF",

        createPlainText(
          project,
          options
        ),
      ],

      {
        type: "text/plain;charset=utf-8",
      }
    ),

    `${filename(project.title)}.txt`
  );
}

/* MAIN EXPORT CONTROLLER */

export async function exportScreenplay(
  project: Project,
  format: ExportFormat,
  options: ExportOptions
): Promise<boolean> {
  switch (format) {
    case "pdf":
      return exportPDF(project, options);

    case "docx":
      return exportDOCX(project, options);

    case "fountain":
      return exportFountain(project, options);

    case "txt":
      return exportTXT(project, options);

    case "fdx":
      return downloadInterchange(
        createFDX(project, options),
        project.title,
        "fdx",
        "application/xml;charset=utf-8"
      );

    case "osf":
      return downloadInterchange(
        createOSF(project, options),
        project.title,
        "xml",
        "application/xml;charset=utf-8"
      );

    case "spmd":
      return downloadInterchange(
        createFountain(project, options),
        project.title,
        "spmd",
        "text/plain;charset=utf-8"
      );

    case "rtf":
      return downloadInterchange(
        createRTF(project, options),
        project.title,
        "rtf",
        "application/rtf"
      );

    case "html":
      return downloadInterchange(
        createPrintHTML(project, options),
        project.title,
        "html",
        "text/html;charset=utf-8"
      );

    case "takeone":
      return saveProjectAs(project);

    default:
      throw new Error(
        "Unsupported screenplay export format."
      );
  }
}


export function defaultExportOptions(
  project: Project
): ExportOptions {
  const original = baseExportOptions(project);

  const application =
    loadApplicationPreferences();

  return {
    ...original,

    includeTitlePage:
      application.exportTitlePage === "project"
        ? original.includeTitlePage
        : application.exportTitlePage === "yes",

    includeMarkers:
      application.exportMarkers === "project"
        ? original.includeMarkers
        : application.exportMarkers === "yes",

    watermark: application.watermark,
  };
}
