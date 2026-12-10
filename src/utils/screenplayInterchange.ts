import { saveNativeBlob } from "./nativeSave";

import {
  uid,
  project as createProject,
  titlePage,
  getFormattedRuns,
} from "../model";

import type {
  Project,
  Scene,
  Block,
  ElementType,
  FormattedRun,
  TextStyle,
} from "../model";

import type {
  ExportOptions,
} from "./exportScreenplay";

type Paragraph = {
  type: string;
  text: string;
  formatting?: FormattedRun[];
  number?: string;
};

export interface ImportResult {
  project: Project;
  warnings: string[];
}

const XML_HEADER =
  '<?xml version="1.0" encoding="UTF-8"?>';

function escapeXML(text: string): string {
  return text
    .replace(
      /[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g,
      ""
    )
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function cleanFilename(name: string): string {
  return (
    name
      .replace(/[<>:"/\\|?*\u0000-\u001F]/g, "_")
      .replace(/[. ]+$/, "")
      .trim() || "Untitled"
  );
}

export async function downloadInterchange(
  content: string,
  title: string,
  extension: string,
  mime: string
): Promise<boolean> {
  return saveNativeBlob(
    new Blob(
      [content],
      {
        type: mime,
      }
    ),
    cleanFilename(title) + "." + extension
  );
}


function paragraphs(
  p: Project,
  options: ExportOptions
): Paragraph[] {
  const result: Paragraph[] = [];

  p.scenes.forEach((scene, index) => {
    if (scene.heading.trim()) {
      result.push({
        type: "Scene Heading",
        text: scene.heading.trim(),
        number: options.sceneNumbers
          ? String(index + 1)
          : undefined,
      });
    }

    scene.blocks.forEach((block) => {
      if (!block.text.trim()) return;

      if (
        block.type === "Marker" &&
        !options.includeMarkers
      ) {
        return;
      }

      const dual =
        block.type === "Character" &&
        /\s*\^+\s*$/.test(block.text);

      const text = dual
        ? block.text.replace(/\s*\^+\s*$/, "")
        : block.text;

      result.push({
        type:
          block.type === "Marker"
            ? "Action"
            : block.type,

        text,

        formatting: dual
          ? undefined
          : block.formatting,
      });
    });
  });

  return result;
}

const FDX_STYLES: Record<TextStyle, string> = {
  bold: "Bold",
  italic: "Italic",
  underline: "Underline",
  strike: "Strikeout",
};

function fdxParagraph(
  paragraph: Paragraph,
  alignment?: string
): string {
  const attributes = [
    'Type="' +
      escapeXML(paragraph.type) + '"',
  ];

  if (paragraph.number) {
    attributes.push(
      'Number="' +
      escapeXML(paragraph.number) + '"'
    );
  }

  if (alignment) {
    attributes.push(
      'Alignment="' +
      escapeXML(alignment) + '"'
    );
  }

  const runs = getFormattedRuns(
    paragraph.text,
    paragraph.formatting
  );

  const children = runs.map(run => {
    const styles = run.styles
      .map(style => FDX_STYLES[style])
      .filter(Boolean)
      .join("+");

    const styleAttribute = styles
      ? ' Style="' + styles + '"'
      : "";

    return (
      "<Text" +
      styleAttribute +
      ">" +
      escapeXML(run.text) +
      "</Text>"
    );
  }).join("");

  return (
    "<Paragraph " +
    attributes.join(" ") +
    ">" +
    children +
    "</Paragraph>"
  );
}

/* ==========================
   FINAL DRAFT EXPORT
========================== */

export function createFDX(
  p: Project,
  options: ExportOptions
): string {
  const cover = titlePage(p);

  const content = paragraphs(
    p,
    options
  )
    .map(item => fdxParagraph(item))
    .join("\n");

  const titleItems: Paragraph[] = [
    {
      type: "General",
      text: p.title,
    },
  ];

  if (cover.subtitle.trim()) {
    titleItems.push({
      type: "General",
      text: cover.subtitle,
    });
  }

  for (const credit of cover.credits) {
    if (!credit.names.trim()) continue;

    titleItems.push({
      type: "General",
      text: credit.role,
    });

    titleItems.push({
      type: "General",
      text: credit.names,
    });
  }

  if (cover.draft.trim()) {
    titleItems.push({
      type: "General",
      text: cover.draft,
    });
  }

  if (cover.contact.trim()) {
    titleItems.push({
      type: "General",
      text: cover.contact,
    });
  }

  const titleXML = options.includeTitlePage
    ? (
      "<TitlePage><Content>" +
      titleItems
        .map(item =>
          fdxParagraph(item, "Center")
        )
        .join("\n") +
      "</Content></TitlePage>"
    )
    : "";

  return [
    XML_HEADER,
    '<FinalDraft DocumentType="Script" Template="No" Version="3">',
    "<Content>",
    content,
    "</Content>",
    titleXML,
    "</FinalDraft>",
  ].join("\n");
}

/* ==========================
   OPEN SCREENPLAY XML EXPORT
========================== */

export function createOSF(
  p: Project,
  options: ExportOptions
): string {
  const cover = titlePage(p);

  function para(
    text: string,
    type: string,
    bookmark?: string,
    number?: string
  ): string {
    const attributes =
      (bookmark
        ? ' bookmark="' +
          escapeXML(bookmark) + '"'
        : "") +
      (number
        ? ' number="' +
          escapeXML(number) + '"'
        : "");

    return (
      "<para" +
      attributes +
      ">" +
      '<style basestyle="' +
      escapeXML(type) +
      '"/>' +
      "<text>" +
      escapeXML(text) +
      "</text></para>"
    );
  }

  const body = paragraphs(p, options)
    .map(item =>
      para(
        item.text,
        item.type,
        undefined,
        item.number
      )
    )
    .join("\n");

  const coverItems: string[] = [];

  if (options.includeTitlePage) {
    coverItems.push(
      para(p.title, "Action", "Title")
    );

    if (cover.subtitle) {
      coverItems.push(
        para(cover.subtitle, "Action")
      );
    }

    for (const credit of cover.credits) {
      if (!credit.names.trim()) continue;

      coverItems.push(
        para(credit.role, "Action")
      );

      coverItems.push(
        para(
          credit.names,
          "Action",
          "Author"
        )
      );
    }

    if (cover.draft) {
      coverItems.push(
        para(cover.draft, "Action", "Draft")
      );
    }

    if (cover.contact) {
      coverItems.push(
        para(cover.contact, "Action", "Contact")
      );
    }
  }

  return [
    XML_HEADER,
    '<document type="Open Screenplay Format document" version="40">',
    '<info uuid="' + uid() + '"/>',
    "<settings/>",
    "<styles/>",
    "<paragraphs>",
    body,
    "</paragraphs>",
    "<titlepage>",
    coverItems.join("\n"),
    "</titlepage>",
    "<lists/>",
    "</document>",
  ].join("\n");
}

/* ==========================
   RICH TEXT EXPORT
========================== */

function rtfEscape(text: string): string {
  let result = "";

  for (let index = 0; index < text.length; index++) {
    const code = text.charCodeAt(index);
    const character = text[index];

    if (
      character === "\\" ||
      character === "{" ||
      character === "}"
    ) {
      result += "\\" + character;
    } else if (character === "\r") {
      continue;
    } else if (character === "\n") {
      result += "\\line ";
    } else if (character === "\t") {
      result += "\\tab ";
    } else if (code < 32) {
      continue;
    } else if (code <= 126) {
      result += character;
    } else {
      const signed =
        code > 32767
          ? code - 65536
          : code;

      result += "\\u" + signed + "?";
    }
  }

  return result;
}

function rtfRuns(
  text: string,
  formatting?: FormattedRun[]
): string {
  return getFormattedRuns(
    text,
    formatting
  ).map(run => {
    let controls = "";

    if (run.styles.includes("bold")) {
      controls += "\\b";
    }

    if (run.styles.includes("italic")) {
      controls += "\\i";
    }

    if (run.styles.includes("underline")) {
      controls += "\\ul";
    }

    if (run.styles.includes("strike")) {
      controls += "\\strike";
    }

    return (
      "{" +
      controls +
      (controls ? " " : "") +
      rtfEscape(run.text) +
      "}"
    );
  }).join("");
}

export function createRTF(
  p: Project,
  options: ExportOptions
): string {
  const cover = titlePage(p);

  const font =
    options.fontFamily.replace(
      /[\\{};]/g,
      ""
    ) || "Courier New";

  const regionalFont =
    options.kannadaFont.replace(
      /[\\{};]/g,
      ""
    ) || "Nirmala UI";

  const paper = options.paperSize === "A4"
    ? "\\paperw11907\\paperh16840"
    : "\\paperw12240\\paperh15840";

  const fontSize = Math.round(
    Math.max(
      10,
      Math.min(18, options.fontSize)
    ) * 2
  );

  const lines = [
    "{\\rtf1\\ansi\\ansicpg1252\\deff0\\uc1",
    "{\\fonttbl{\\f0\\fmodern " +
      font +
      ";}{\\f1 " +
      regionalFont +
      ";}}",
    paper,
    "\\margl2160\\margr1440\\margt1440\\margb1440",
    "\\f0\\fs" + fontSize,
  ];

  function chooseFont(text: string): string {
    return /[\u0900-\u0DFF]/u.test(text)
      ? "\\f1 "
      : "\\f0 ";
  }

  if (options.includeTitlePage) {
    lines.push(
      "\\pard\\qc\\sb1800\\b " +
      chooseFont(p.title) +
      rtfEscape(p.title) +
      "\\b0\\par"
    );

    if (cover.subtitle) {
      lines.push(
        "\\pard\\qc " +
        chooseFont(cover.subtitle) +
        rtfEscape(cover.subtitle) +
        "\\par"
      );
    }

    for (const credit of cover.credits) {
      if (!credit.names.trim()) continue;

      lines.push(
        "\\pard\\qc\\sb240 " +
        chooseFont(credit.role) +
        rtfEscape(credit.role) +
        "\\par"
      );

      lines.push(
        "\\pard\\qc " +
        chooseFont(credit.names) +
        rtfEscape(credit.names) +
        "\\par"
      );
    }

    if (cover.draft) {
      lines.push(
        "\\pard\\qc\\sb240 " +
        chooseFont(cover.draft) +
        rtfEscape(cover.draft) +
        "\\par"
      );
    }

    if (cover.contact) {
      lines.push(
        "\\pard\\ql\\sb600 " +
        chooseFont(cover.contact) +
        rtfEscape(cover.contact) +
        "\\par"
      );
    }

    lines.push("\\page");
  }

  for (const item of paragraphs(p, options)) {
    let layout = "\\pard\\ql\\sb120 ";

    switch (item.type) {
      case "Scene Heading":
        layout = "\\pard\\ql\\sb240\\keepn ";

        if (options.boldHeadings) {
          layout += "\\b ";
        }

        if (options.underlineHeadings) {
          layout += "\\ul ";
        }
        break;

      case "Character":
        layout =
          "\\pard\\ql\\li2880\\sb120\\keepn ";
        break;

      case "Dialogue":
        layout =
          "\\pard\\ql\\li1440\\ri1440 ";
        break;

      case "Parenthetical":
        layout =
          "\\pard\\ql\\li2160\\ri1800\\keepn ";
        break;

      case "Transition":
        layout = "\\pard\\qr\\sb120 ";
        break;
    }

    const prefix = item.number
      ? item.number + ". "
      : "";

    lines.push(
      "{" +
      layout +
      chooseFont(item.text) +
      rtfEscape(prefix) +
      rtfRuns(item.text, item.formatting) +
      "\\par}"
    );
  }

  lines.push("}");

  return lines.join("\n");
}

/* ==========================
   SHARED IMPORT FUNCTIONS
========================== */

function parseXML(source: string): XMLDocument {
  if (/<!DOCTYPE|<!ENTITY/i.test(source)) {
    throw new Error(
      "XML documents containing DTD or entity declarations are not supported."
    );
  }

  const document = new DOMParser()
    .parseFromString(
      source,
      "application/xml"
    );

  if (
    document.querySelector("parsererror")
  ) {
    throw new Error(
      "The selected XML file is invalid or damaged."
    );
  }

  return document;
}

function directChildren(
  element: Element,
  name: string
): Element[] {
  return Array.from(
    element.children
  ).filter(child =>
    child.tagName.toLowerCase() ===
    name.toLowerCase()
  );
}

function mapBlockType(
  type: string
): ElementType {
  switch (type.toLowerCase()) {
    case "character":
      return "Character";

    case "dialogue":
      return "Dialogue";

    case "parenthetical":
      return "Parenthetical";

    case "transition":
      return "Transition";

    case "marker":
    case "note":
      return "Marker";

    default:
      return "Action";
  }
}

function makeProject(
  name: string,
  author: string,
  items: Paragraph[]
): Project {
  const p = createProject(
    name || "Imported screenplay",
    author,
    "Feature film"
  );

  const scenes: Scene[] = [];

  let current: Scene | undefined;

  for (const item of items) {
    if (
      item.type.toLowerCase() === "scene heading"
    ) {
      current = {
        id: uid(),
        heading: item.text,
        blocks: [],
      };

      scenes.push(current);
      continue;
    }

    if (!current) {
      current = {
        id: uid(),
        heading: "",
        blocks: [],
      };

      scenes.push(current);
    }

    const block: Block = {
      id: uid(),
      type: mapBlockType(item.type),
      text: item.text,
    };

    if (item.formatting?.length) {
      block.formatting = item.formatting;
    }

    current.blocks.push(block);
  }

  if (!scenes.length) {
    throw new Error(
      "No readable screenplay content was found."
    );
  }

  for (const scene of scenes) {
    if (!scene.blocks.length) {
      scene.blocks.push({
        id: uid(),
        type: "Action",
        text: "",
      });
    }
  }

  p.scenes = scenes;

  return p;
}

/* ==========================
   FINAL DRAFT IMPORT
========================== */

export function importFDX(
  source: string,
  fallbackTitle: string
): ImportResult {
  const xml = parseXML(source);

  const root = xml.documentElement;

  if (root.tagName !== "FinalDraft") {
    throw new Error(
      "This is not a Final Draft screenplay."
    );
  }

  const content =
    directChildren(root, "Content")[0];

  if (!content) {
    throw new Error(
      "Final Draft screenplay content was not found."
    );
  }

  const warnings = new Set<string>();

  const items: Paragraph[] = [];

  function readParagraph(
    element: Element
  ): Paragraph {
    const type =
      element.getAttribute("Type") ||
      "Action";

    const formatted: FormattedRun[] =
      directChildren(element, "Text")
        .map(node => {
          const attribute =
            node.getAttribute("Style") ||
            "";

          const styles = (
            Object.keys(FDX_STYLES) as
              TextStyle[]
          ).filter(style =>
            attribute
              .split("+")
              .some(value =>
                value.toLowerCase() ===
                FDX_STYLES[style].toLowerCase()
              )
          );

          return {
            text: node.textContent || "",
            styles,
          };
        });

    return {
      type,
      text: formatted
        .map(run => run.text)
        .join(""),
      formatting: formatted,
      number:
        element.getAttribute("Number") ||
        undefined,
    };
  }

  const known = [
    "Scene Heading",
    "Action",
    "Character",
    "Dialogue",
    "Parenthetical",
    "Transition",
    "General",
  ];

  for (const node of Array.from(
    content.querySelectorAll("Paragraph")
  )) {
    if (
      node.querySelector("Paragraph")
    ) {
      continue;
    }

    const item = readParagraph(node);

    if (!item.text.trim()) continue;

    if (!known.includes(item.type)) {
      warnings.add(
        "Unsupported paragraph types were converted to action."
      );
    }

    if (item.number) {
      warnings.add(
        "Scene numbers will be regenerated by InkKathe."
      );
    }

    items.push(item);
  }

  if (content.querySelector("DualDialogue")) {
    warnings.add(
      "Dual dialogue was imported as sequential speeches."
    );
  }

  const cover =
    root.querySelector(
      "TitlePage > Content"
    );

  const coverLines = cover
    ? directChildren(cover, "Paragraph")
        .map(node =>
          readParagraph(node).text.trim()
        )
        .filter(Boolean)
    : [];

  const title =
    coverLines[0] || fallbackTitle;

  let author = "";

  const credits: {
    id: string;
    role: string;
    names: string;
  }[] = [];

  for (
    let index = 1;
    index < coverLines.length - 1;
    index++
  ) {
    if (
      /(?:written|story|screenplay|directed|created|produced|dialogue|dialogues)\s+by|^by$/i
        .test(coverLines[index])
    ) {
      const role = coverLines[index];
      const names = coverLines[index + 1];

      credits.push({
        id: uid(),
        role,
        names,
      });

      if (
        !author &&
        /written|screenplay|^by$/i.test(role)
      ) {
        author = names;
      }

      index++;
    }
  }

  const p = makeProject(
    title,
    author,
    items
  );

  p.titlePage = {
    ...titlePage(p),
    include: Boolean(cover),
    credits: credits.length
      ? credits
      : titlePage(p).credits,
  };

  if (coverLines.length) {
    p.notes["Imported title page"] =
      coverLines.join("\n");
  }

  warnings.add(
    "Original title-page layout, revision metadata and page settings are not reproduced exactly."
  );

  return {
    project: p,
    warnings: Array.from(warnings),
  };
}

/* ==========================
   OPEN SCREENPLAY XML IMPORT
========================== */

export function importOSF(
  source: string,
  fallbackTitle: string
): ImportResult {
  const xml = parseXML(source);

  const root = xml.documentElement;

  if (
    root.tagName.toLowerCase() !== "document" ||
    !/Open Screenplay Format/i.test(
      root.getAttribute("type") || ""
    )
  ) {
    throw new Error(
      "This XML file is not an Open Screenplay Format document."
    );
  }

  const body =
    directChildren(root, "paragraphs")[0];

  if (!body) {
    throw new Error(
      "Screenplay paragraphs were not found."
    );
  }

  function readText(node: Element): string {
    return directChildren(node, "text")
      .map(text => text.textContent || "")
      .join("");
  }

  const items = Array.from(
    body.querySelectorAll("para")
  ).map(node => ({
    type:
      directChildren(node, "style")[0]
        ?.getAttribute("basestyle") ||
      "Action",

    text: readText(node),
  })).filter(item =>
    item.text.trim()
  );

  const cover =
    directChildren(root, "titlepage")[0];

  const coverParagraphs = cover
    ? directChildren(cover, "para")
    : [];

  function bookmarked(name: string) {
    return coverParagraphs
      .filter(node =>
        node.getAttribute("bookmark")
          ?.toLowerCase() === name.toLowerCase()
      )
      .map(readText)
      .filter(Boolean)
      .join("\n");
  }

  const p = makeProject(
    bookmarked("Title") || fallbackTitle,
    bookmarked("Author"),
    items
  );

  p.titlePage = {
    ...titlePage(p),
    include: Boolean(coverParagraphs.length),
    draft: bookmarked("Draft"),
    contact: bookmarked("Contact"),
  };

  if (coverParagraphs.length) {
    p.notes["Imported title page"] =
      coverParagraphs
        .map(readText)
        .join("\n");
  }

  return {
    project: p,
    warnings: [
      "OSF import preserves basic screenplay elements and text. Review styles, scene numbering, title-page credits and notes.",
    ],
  };
}

/* ==========================
   FOUNTAIN / PLAIN TEXT IMPORT
========================== */

const headingPattern =
  /^(?:(?:INT|EXT)\.?[ \t]*\/[ \t]*(?:INT|EXT)\.?|INT\.?|EXT\.?|I\/E\.?|EST\.?)(?:\s|$)/i;

function removeSceneNumber(
  text: string
): string {
  return text.replace(
    /\s*#[^#\r\n]+#\s*$/,
    ""
  ).trim();
}

export function importFountain(
  source: string,
  fallbackTitle: string
): ImportResult {
  const lines = source
    .replace(/^\uFEFF/, "")
    .replace(/\r\n?/g, "\n")
    .split("\n");

  const metadata = new Map<string, string>();

  const items: Paragraph[] = [];

  const warnings = new Set<string>();

  let index = 0;
  let previousKey = "";

  // Parse the optional title-page metadata.

  while (
    index < lines.length &&
    !lines[index].trim()
  ) {
    index++;
  }

  const firstLine = lines[index] || "";

  if (
    /^(title|credit|author|authors|written by|draft date|contact|copyright|subtitle)\s*:/i
      .test(firstLine)
  ) {
    while (index < lines.length) {
      const line = lines[index];

      if (!line.trim()) {
        index++;
        break;
      }

      const pair =
        /^([A-Za-z][A-Za-z ]*):\s*(.*)$/
          .exec(line);

      if (pair) {
        previousKey =
          pair[1].trim().toLowerCase();

        metadata.set(
          previousKey,
          pair[2].trim()
        );
      } else if (
        /^\s+/.test(line) &&
        previousKey
      ) {
        const old =
          metadata.get(previousKey) || "";

        metadata.set(
          previousKey,
          [old, line.trim()]
            .filter(Boolean)
            .join("\n")
        );
      } else {
        break;
      }

      index++;
    }
  }

  let inDialogue = false;

  function add(
    type: string,
    text: string
  ) {
    if (!text.trim()) return;

    items.push({ type, text });
  }

  while (index < lines.length) {
    const raw = lines[index];
    const line = raw.trim();

    const next =
      (lines[index + 1] || "").trim();

    const previousBlank =
      index === 0 ||
      !lines[index - 1].trim();

    index++;

    if (!line) {
      inDialogue = false;
      continue;
    }

    if (
      line.startsWith(".") &&
      !line.startsWith("..")
    ) {
      add(
        "Scene Heading",
        removeSceneNumber(line.slice(1))
      );

      inDialogue = false;
      continue;
    }

    if (headingPattern.test(line)) {
      add(
        "Scene Heading",
        removeSceneNumber(line)
      );

      inDialogue = false;
      continue;
    }

    if (/^={3,}$/.test(line)) {
      add("Marker", "PAGE BREAK");

      warnings.add(
        "Review imported manual page breaks."
      );

      inDialogue = false;
      continue;
    }

    if (/^\[\[.*\]\]$/.test(line)) {
      add(
        "Marker",
        line.slice(2, -2)
      );

      inDialogue = false;
      continue;
    }

    if (/^[#=]/.test(line)) {
      add("Marker", line);

      inDialogue = false;
      continue;
    }

    if (line.startsWith("!")) {
      add("Action", line.slice(1));

      inDialogue = false;
      continue;
    }

    if (
      line.startsWith(">") &&
      !line.endsWith("<")
    ) {
      add(
        "Transition",
        line.slice(1).trim()
      );

      inDialogue = false;
      continue;
    }

    if (
      !inDialogue &&
      /\bTO:$|^FADE OUT[.:]?$/i.test(line) &&
      line.toUpperCase() === line
    ) {
      add("Transition", line);
      continue;
    }

    const isForcedCharacter =
      line.startsWith("@");

    const isUppercaseCharacter =
      previousBlank &&
      Boolean(next) &&
      line.length <= 80 &&
      /\p{Lu}/u.test(line) &&
      !/\p{Ll}/u.test(line) &&
      !/[.!?]$/.test(line) &&
      !headingPattern.test(next);

    if (
      isForcedCharacter ||
      (!inDialogue && isUppercaseCharacter)
    ) {
      add(
        "Character",
        isForcedCharacter
          ? line.slice(1)
          : line
      );

      inDialogue = true;
      continue;
    }

    if (
      inDialogue &&
      line.startsWith("(") &&
      line.endsWith(")")
    ) {
      add("Parenthetical", line);
      continue;
    }

    if (inDialogue) {
      const last = items[items.length - 1];

      if (last?.type === "Dialogue") {
        last.text += "\n" + line;
      } else {
        add("Dialogue", line);
      }

      continue;
    }

    const last = items[items.length - 1];

    if (
      !previousBlank &&
      last?.type === "Action"
    ) {
      last.text += "\n" + line;
    } else {
      add("Action", line);
    }
  }

  const author =
    metadata.get("author") ||
    metadata.get("authors") ||
    metadata.get("written by") ||
    "";

  const p = makeProject(
    metadata.get("title") ||
      fallbackTitle,
    author,
    items
  );

  p.titlePage = {
    ...titlePage(p),

    include: metadata.size > 0,

    subtitle:
      metadata.get("subtitle") || "",

    draft:
      metadata.get("draft date") || "",

    contact:
      metadata.get("contact") || "",
  };

  const recognizedFields = new Set([
    "title",
    "subtitle",
    "author",
    "authors",
    "draft date",
    "contact",
  ]);

  const additionalCredits = Array.from(
    metadata.entries()
  ).filter(([key, value]) =>
    /by$/.test(key) &&
    Boolean(value) &&
    !recognizedFields.has(key)
  );

  if (additionalCredits.length) {
    p.titlePage.credits =
      additionalCredits.map(
        ([role, names]) => ({
          id: uid(),
          role:
            role.charAt(0).toUpperCase() +
            role.slice(1),
          names,
        })
      );
  }

  if (metadata.size) {
    p.notes["Imported title page"] =
      Array.from(metadata.entries())
        .map(([key, value]) =>
          key + ": " + value
        )
        .join("\n");
  }

  warnings.add(
    "Review auto-detected character names, dialogue and Fountain emphasis markup."
  );

  warnings.add(
    "Unforced regional-language character names may require manual formatting."
  );

  return {
    project: p,
    warnings: Array.from(warnings),
  };
}

/* ==========================
   IMPORT CONTROLLER
========================== */

export async function importScreenplayFile(
  file: File
): Promise<ImportResult> {
  if (file.size > 25 * 1024 * 1024) {
    throw new Error(
      "The selected screenplay exceeds the 25 MB import limit."
    );
  }

  const extension =
    file.name.split(".").pop()?.toLowerCase() ||
    "";

  const title = file.name.replace(
    /\.[^.]+$/,
    ""
  );

  const bytes = new Uint8Array(
    await file.arrayBuffer()
  );

  let source: string;

  if (
    bytes[0] === 0xFF &&
    bytes[1] === 0xFE
  ) {
    source =
      new TextDecoder("utf-16le")
        .decode(bytes);
  } else if (
    bytes[0] === 0xFE &&
    bytes[1] === 0xFF
  ) {
    source =
      new TextDecoder("utf-16be")
        .decode(bytes);
  } else {
    try {
      source = new TextDecoder(
        "utf-8",
        { fatal: true }
      ).decode(bytes);
    } catch {
      throw new Error(
        "Unsupported text encoding. Convert the screenplay to UTF-8 before importing."
      );
    }
  }

  if (!source.trim()) {
    throw new Error(
      "The selected file is empty."
    );
  }

  switch (extension) {
    case "fdx":
      return importFDX(
        source,
        title
      );

    case "xml":
      return importOSF(
        source,
        title
      );

    case "fountain":
    case "spmd":
    case "txt":
      return importFountain(
        source,
        title
      );

    default:
      throw new Error(
        "Unsupported screenplay format."
      );
  }
}
