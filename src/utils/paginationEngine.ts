import type {
  CSSProperties,
} from "react";

import {
  getFormattedRuns,
  type Scene,
  type Block,
  type FormattedRun,
} from "../model";

import type {
  EditorPreferences,
} from "./editorPreferences";

import {
  sliceFormatting,
  richTextStyle,
} from "./richText";

import {
  groupDialogue,
} from "./dualDialogue";

import {
  cleanSceneHeading,
} from "./screenplay";

import {
  isPageBreak,
  continuationCue,
} from "./pageBreaks";

export interface PreviewLine {

  generated?: boolean;
  id: string;

  sourceId?: string;

  sourceStart?: number;

  sourceEnd?: number;

  sceneId?: string;
  kind: string;
  text: string;
  sceneNumber?: number;
  formatting?: FormattedRun[];

  dual?: {
    left: PreviewLine[];
    right: PreviewLine[];
  };
}



export function createLines(
  scenes: Scene[],

  includeMarkers = false
): PreviewLine[] {
  const lines: PreviewLine[] = [];

  scenes.forEach((scene, index) => {
    lines.push({
      id: scene.id,

      sourceId: scene.id,

      sceneId: scene.id,

      sourceStart: 0,

      kind: "Heading",
      text: cleanSceneHeading(
        scene.heading
      ),
      sceneNumber: index + 1,
    });

    function toLine(
      block: Block
    ): PreviewLine {
      return {
        id: block.id,

        sourceId: block.id,

        sceneId: scene.id,

        sourceStart: 0,

        sourceEnd: block.text.length,

        kind: block.type,
        text: block.text,
        formatting: block.formatting,
      };
    }

    const groups = groupDialogue(
      scene.blocks
    );

    for (const group of groups) {
      if (group.kind === "single") {
        if (isPageBreak(group.block)) {
          lines.push({
            ...toLine(group.block),

            kind: "PageBreak",
          });
        } else if (
          includeMarkers ||
          group.block.type !== "Marker"
        ) {
          lines.push(
            toLine(group.block)
          );
        }

        continue;
      }

      lines.push({
        id: group.left[0].id + "-dual",

        sourceId: group.left[0].id,

        sceneId: scene.id,

        kind: "Dual",
        text: "",

        dual: {
          left: group.left.map(toLine),
          right: group.right.map(toLine),
        },
      });
    }
  });

  return lines;
}

function displayText(
  line: PreviewLine,
  preferences: EditorPreferences
) {
  if (line.kind === "Heading") {
    const number =
      preferences.sceneNumbers &&
      line.sceneNumber !== undefined
        ? `${line.sceneNumber}. `
        : "";

    return number + line.text.toUpperCase();
  }

  if (
    line.kind === "Character" ||
    line.kind === "Transition"
  ) {
    return line.text.toUpperCase();
  }

  return line.text;
}

export function previewRuns(
  line: PreviewLine,
  preferences: EditorPreferences
): FormattedRun[] {
  if (line.kind === "Heading") {
    return [
      {
        text: displayText(
          line,
          preferences
        ),
        styles: [],
      },
    ];
  }

  return getFormattedRuns(
    line.text,
    line.formatting
  ).map((run) => ({
    text:
      line.kind === "Character" ||
      line.kind === "Transition"
        ? run.text.toUpperCase()
        : run.text,

    styles: run.styles,
  }));
}

export const dualGridStyle: CSSProperties = {
  display: "grid",
  gridTemplateColumns:
    "minmax(0, 1fr) minmax(0, 1fr)",
  gap: "20px",
  alignItems: "start",
  width: "100%",
};

export function dualLineStyle(
  kind: string
): CSSProperties {
  return {
    display: "block",
    whiteSpace: "pre-wrap",
    overflowWrap: "anywhere",

    textAlign:
      kind === "Character"
        ? "center"
        : "left",

    fontStyle:
      kind === "Parenthetical"
        ? "italic"
        : "normal",

    paddingLeft:
      kind === "Parenthetical"
        ? "12px"
        : undefined,

    marginBottom:
      kind === "Dialogue"
        ? "8px"
        : "2px",
  };
}

export function renderMeasurement(
  element: HTMLElement,
  line: PreviewLine,
  preferences: EditorPreferences
) {
  element.replaceChildren();

  if (line.dual) {
    const grid =
      document.createElement("span");

    Object.assign(
      grid.style,
      dualGridStyle
    );

    for (const column of [
      line.dual.left,
      line.dual.right,
    ]) {
      const side =
        document.createElement("span");

      for (const child of column) {
        const row =
          document.createElement("span");

        Object.assign(
          row.style,
          dualLineStyle(child.kind)
        );

        renderMeasurement(
          row,
          child,
          preferences
        );

        side.appendChild(row);
      }

      grid.appendChild(side);
    }

    element.appendChild(grid);

    return;
  }

  const runs = previewRuns(
    line,
    preferences
  );

  if (
    !runs.some((run) => run.text.length)
  ) {
    element.textContent = "\u00a0";
    return;
  }

  for (const run of runs) {
    const span =
      document.createElement("span");

    span.textContent = run.text;

    Object.assign(
      span.style,
      richTextStyle(run.styles)
    );

    element.appendChild(span);
  }
}

export function previewSlice(
  line: PreviewLine,
  start: number,
  end: number
): PreviewLine {
  return {
    ...line,

    sourceStart:
      (line.sourceStart || 0) + start,

    sourceEnd:
      (line.sourceStart || 0) + end,

    text: line.text.slice(
      start,
      end
    ),

    formatting: sliceFormatting(
      line.text,
      line.formatting,
      start,
      end
    ),
  };
}





// ===========================================
// PAGINATION RESULT
// ===========================================

export interface PageLocation {
  page: number;

  sourceId: string;

  sceneId?: string;

  from: number;

  to: number;
}

export interface PaginationResult {
  pages: PreviewLine[][];

  pageCount: number;

  locations: PageLocation[];

  warnings: string[];
}

interface PaginationOptions {
  signal?: AbortSignal;

  includeMarkers?: boolean;
}

function createPrintElement(
  line: PreviewLine,
  preferences: EditorPreferences
): HTMLParagraphElement {
  const element =
    document.createElement("p");

  element.className =
    "to-print-line to-print-" +
    line.kind.toLowerCase();

  renderMeasurement(
    element,
    line,
    preferences
  );

  return element;
}

function graphemeEnds(
  text: string
): number[] {
  const segmenter =
    new Intl.Segmenter(
      undefined,
      {
        granularity: "grapheme",
      }
    );

  return Array.from(
    segmenter.segment(text),

    (item) =>
      item.index +
      item.segment.length
  );
}

function keepWithNext(
  line: PreviewLine
): boolean {
  return (
    line.kind === "Heading" ||
    line.kind === "Character" ||
    line.kind === "Parenthetical"
  );
}

function canSplit(
  line: PreviewLine
): boolean {
  return (
    line.kind === "Action" ||
    line.kind === "Dialogue"
  );
}

function buildPageLocations(
  pages: PreviewLine[][]
): PageLocation[] {
  const locations: PageLocation[] = [];

  function visit(
    line: PreviewLine,
    page: number
  ) {
    if (line.dual) {
      for (const child of [
        ...line.dual.left,
        ...line.dual.right,
      ]) {
        visit(child, page);
      }

      return;
    }

    if (
      line.generated ||
      line.kind === "PageBreak"
    ) {
      return;
    }

    locations.push({
      page,

      sourceId:
        line.sourceId ||
        line.id,

      sceneId: line.sceneId,

      from:
        line.sourceStart ?? 0,

      to:
        line.sourceEnd ??
        line.text.length,
    });
  }

  pages.forEach(
    (lines, index) => {
      lines.forEach(
        (line) => visit(
          line,
          index + 1
        )
      );
    }
  );

  return locations;
}

// ===========================================
// MAIN PAGINATION FUNCTION
// ===========================================

export function paginateScreenplay(
  scenes: Scene[],

  preferences: EditorPreferences,

  area: HTMLElement,

  options: PaginationOptions = {}
): PaginationResult {
  const maxHeight =
    area.clientHeight;

  if (maxHeight <= 0) {
    throw new Error(
      "Pagination measurement area has no usable height."
    );
  }

  const pages: PreviewLine[][] = [];

  const warnings: string[] = [];

  let current: PreviewLine[] = [];

  const characterByBlock =
    new Map<string, string>();

  for (const scene of scenes) {
    let speaker = "";

    for (const block of scene.blocks) {
      if (block.type === "Character") {
        speaker = block.text;
      } else if (
        block.type === "Dialogue" ||
        block.type === "Parenthetical"
      ) {
        if (speaker) {
          characterByBlock.set(
            block.id,
            speaker
          );
        }
      } else if (
        block.type !== "Marker"
      ) {
        speaker = "";
      }
    }
  }

  function getSpeaker(
    line: PreviewLine
  ): string | undefined {
    if (line.kind !== "Dialogue") {
      return undefined;
    }

    return characterByBlock.get(
      line.sourceId || line.id
    );
  }

  function createMore(
    line: PreviewLine
  ): PreviewLine {
    return {
      id: line.id + "-more",

      kind: "More",

      text: "(MORE)",

      generated: true,

      sceneId: line.sceneId,
    };
  }

  function createContinued(
    line: PreviewLine,
    speaker: string
  ): PreviewLine {
    return {
      id: line.id + "-continued",

      kind: "Character",

      text: continuationCue(speaker),

      generated: true,

      sceneId: line.sceneId,
    };
  }

  area.replaceChildren();

  function checkCancelled() {
    if (options.signal?.aborted) {
      throw new DOMException(
        "Pagination cancelled",
        "AbortError"
      );
    }
  }

  function fits(): boolean {
    return (
      area.scrollHeight <=
      maxHeight + 1
    );
  }

  function pushPage() {
    if (current.length) {
      pages.push(current);
    }

    current = [];

    area.replaceChildren();
  }

  function testLines(
    lines: PreviewLine[]
  ): boolean {
    const elements = lines.map(
      (line) =>
        createPrintElement(
          line,
          preferences
        )
    );

    area.append(...elements);

    const result = fits();

    elements.forEach(
      (element) => element.remove()
    );

    return result;
  }

  function add(
    line: PreviewLine
  ) {
    area.appendChild(
      createPrintElement(
        line,
        preferences
      )
    );

    current.push(line);
  }

  // Find how much formatted text
  // can fit in the remaining space.

  function findFittingLength(
    line: PreviewLine,

    reserveMore = false
  ): number {
    const ends = graphemeEnds(
      line.text
    );

    let low = 0;

    let high =
      ends.length - 1;

    let best = 0;

    while (low <= high) {
      checkCancelled();

      const middle = Math.floor(
        (low + high) / 2
      );

      const length = ends[middle];

      const candidate = previewSlice(
        line,
        0,
        length
      );

      if (
        testLines(
          reserveMore
            ? [
                candidate,

                createMore(line),
              ]
            : [candidate]
        )
      ) {
        best = length;

        low = middle + 1;
      } else {
        high = middle - 1;
      }
    }

    if (!best) {
      return 0;
    }

    // Prefer a nearby word boundary.
    // Never cut a Kannada grapheme.

    const minimum = Math.floor(
      best * 0.65
    );

    for (
      let index = ends.length - 1;
      index >= 0;
      index--
    ) {
      const end = ends[index];

      if (end > best) {
        continue;
      }

      if (end < minimum) {
        break;
      }

      const start =
        index === 0
          ? 0
          : ends[index - 1];

      const segment =
        line.text.slice(
          start,
          end
        );

      if (
        /\s/u.test(segment)
      ) {
        return end;
      }
    }

    return best;
  }

  // =========================================
  // FIT A SINGLE SCREENPLAY ELEMENT
  // =========================================

  function fitLine(
    input: PreviewLine
  ) {
    checkCancelled();

    if (input.kind === "PageBreak") {
      pushPage();

      return;
    }

    if (
      testLines([input])
    ) {
      add(input);
      return;
    }

    // Keep a normal dual dialogue
    // section together when possible.

    if (input.dual) {
      if (current.length) {
        pushPage();
      }

      if (
        testLines([input])
      ) {
        add(input);
        return;
      }

      warnings.push(
        "Long dual dialogue rendered sequentially: " +
        (input.sourceId || input.id)
      );

      for (const child of [
        ...input.dual.left,
        ...input.dual.right,
      ]) {
        fitLine(child);
      }

      return;
    }

    // Headings, character cues,
    // transitions and parentheticals
    // normally remain intact.

    if (
      !canSplit(input) &&
      current.length
    ) {
      pushPage();

      if (
        testLines([input])
      ) {
        add(input);
        return;
      }
    }

    let remainder = input;

    let fragment = 0;

    const speaker = getSpeaker(input);

    let continuedFromPreviousPage =
      false;

    while (true) {
      checkCancelled();

      const part: PreviewLine = {
        ...remainder,

        id:
          input.id +
          "-part-" +
          fragment,
      };

      if (
        continuedFromPreviousPage &&
        speaker
      ) {
        const cue = createContinued(
          part,
          speaker
        );

        const firstEnd =
          graphemeEnds(part.text)[0] || 0;

        const opening = previewSlice(
          part,
          0,
          firstEnd
        );

        if (
          testLines([cue, opening])
        ) {
          add(cue);
        }

        continuedFromPreviousPage =
          false;
      }

      if (
        testLines([part])
      ) {
        add(part);

        return;
      }

      let fitted =
        findFittingLength(
          part,

          Boolean(speaker)
        );

      // Ensure progress if the selected
      // page settings cannot fit MORE.

      if (
        !fitted &&
        !current.length
      ) {
        fitted =
          findFittingLength(part);
      }

      if (
        fitted > 0 &&
        fitted < part.text.length
      ) {
        const fragmentText =
          part.text.slice(
            0,
            fitted
          );

        const clusterCount =
          graphemeEnds(
            fragmentText
          ).length;

        // Avoid leaving only a tiny
        // fragment at the page bottom.

        if (
          current.length &&
          clusterCount < 12
        ) {
          pushPage();

          continue;
        }
      }

      if (!fitted) {
        if (current.length) {
          pushPage();

          continue;
        }

        // Defensive fallback for
        // unusually large font sizes.

        fitted =
          graphemeEnds(
            part.text
          )[0] || 0;

        if (!fitted) {
          add(part);

          warnings.push(
            "An empty element exceeds page height."
          );

          pushPage();

          return;
        }

        warnings.push(
          "A text fragment exceeds the available page height."
        );
      }

      if (
        fitted >= part.text.length
      ) {
        add(part);

        pushPage();

        return;
      }

      const firstPart = previewSlice(
        part,
        0,
        fitted
      );

      add(firstPart);

      if (speaker) {
        const more =
          createMore(part);

        if (
          testLines([more])
        ) {
          add(more);

          continuedFromPreviousPage =
            true;
        } else {
          warnings.push(
            "Continuation label could not fit: " +
              part.id
          );
        }
      }

      remainder = {
        ...previewSlice(
          part,
          fitted,
          part.text.length
        ),

        sceneNumber: undefined,
      };

      pushPage();

      fragment++;
    }
  }

  // =========================================
  // PROTECT CHARACTER CUES AND HEADINGS
  // =========================================

  function openingFragment(
    line: PreviewLine
  ): PreviewLine {
    if (
      !canSplit(line) ||
      line.dual
    ) {
      return line;
    }

    const ends =
      graphemeEnds(line.text);

    if (ends.length <= 40) {
      return line;
    }

    return previewSlice(
      line,
      0,
      ends[39]
    );
  }

  function protectedGroup(
    lines: PreviewLine[],
    start: number
  ): PreviewLine[] {
    const group = [
      lines[start],
    ];

    let index = start;

    while (index + 1 < lines.length) {
      if (
        !keepWithNext(
          lines[index]
        )
      ) {
        break;
      }

      index++;

      const next = lines[index];

      if (
        next.kind === "PageBreak"
      ) {
        break;
      }

      if (
        keepWithNext(next)
      ) {
        group.push(next);

        continue;
      }

      group.push(
        openingFragment(next)
      );

      break;
    }

    return group;
  }

  // =========================================
  // PROCESS SCREENPLAY
  // =========================================

  try {
    const lines =
      createLines(
        scenes,

        options.includeMarkers || false
      );

    for (
      let index = 0;
      index < lines.length;
      index++
    ) {
      checkCancelled();

      const line = lines[index];

      if (
        current.length &&
        keepWithNext(line)
      ) {
        const group =
          protectedGroup(
            lines,
            index
          );

        if (
          !testLines(group)
        ) {
          pushPage();
        }
      }

      fitLine(line);
    }

    pushPage();

    if (!pages.length) {
      pages.push([]);
    }

    return {
      pages,

      pageCount:
        pages.length,

      locations:
        buildPageLocations(
          pages
        ),

      warnings,
    };
  } finally {
    area.replaceChildren();
  }
}

// ===========================================
// PAGE NAVIGATION UTILITIES
// ===========================================

export function findPageForBlock(
  result: PaginationResult,

  sourceId: string,

  offset = 0
): number | undefined {
  const matches =
    result.locations.filter(
      (location) =>
        location.sourceId ===
        sourceId
    );

  if (!matches.length) {
    return undefined;
  }

  const exact = matches.find(
    (location) =>
      offset >= location.from &&
      (
        offset < location.to ||

        location.from === location.to
      )
  );

  return (
    exact ||
    matches[matches.length - 1]
  ).page;
}

export function findPagesForScene(
  result: PaginationResult,

  sceneId: string
): number[] {
  return [
    ...new Set(
      result.locations
        .filter(
          (location) =>
            location.sceneId ===
              sceneId
        )
        .map(
          (location) =>
            location.page
        )
    ),
  ];
}
