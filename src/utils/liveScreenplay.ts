import {
  Schema,
  type Node as PMNode,
} from "prosemirror-model";

import {
  type Scene,
  type ElementType,
  type FormattedRun,
  type TextStyle,
  getFormattedRuns,
  textStyles,
  uid,
} from "../model";

import {
  mergeRuns,
} from "./richText";

import {
  toggleMark,
} from "prosemirror-commands";

import type {
  Command,
  EditorState,
} from "prosemirror-state";

export type LiveElement =
  | "Heading"
  | ElementType;

export const liveElements: LiveElement[] = [
  "Heading",
  "Action",
  "Character",
  "Dialogue",
  "Parenthetical",
  "Transition",
  "Marker",
];

export const liveSchema = new Schema({
  nodes: {
    doc: {
      content: "paragraph+",
    },

    paragraph: {
      content: "inline*",

      group: "block",

      attrs: {
        kind: {
          default: "Action",
        },

        id: {
          default: "",
        },
      },

      parseDOM: [
        {
          tag: "p",

          getAttrs(dom) {
            const element =
              dom as HTMLElement;

            return {
              kind:
                element.dataset.kind ||
                "Action",

              id:
                element.dataset.id ||
                "",
            };
          },
        },
      ],

      toDOM(node) {
        return [
          "p",
          {
            "data-kind": node.attrs.kind,

            "data-id": node.attrs.id,

            class:
              "live-line live-" +
              String(
                node.attrs.kind
              ).toLowerCase(),
          },
          0,
        ];
      },
    },

    text: {
      group: "inline",
    },

    hard_break: {
      inline: true,

      group: "inline",

      selectable: false,

      parseDOM: [
        {
          tag: "br",
        },
      ],

      toDOM() {
        return ["br"];
      },
    },
  },

  marks: {
    bold: {
      parseDOM: [
        { tag: "strong" },
        { tag: "b" },
        { style: "font-weight=bold" },
      ],

      toDOM() {
        return ["strong", 0];
      },
    },

    italic: {
      parseDOM: [
        { tag: "em" },
        { tag: "i" },
        { style: "font-style=italic" },
      ],

      toDOM() {
        return ["em", 0];
      },
    },

    underline: {
      parseDOM: [
        { tag: "u" },
        { style: "text-decoration=underline" },
      ],

      toDOM() {
        return ["u", 0];
      },
    },

    strike: {
      parseDOM: [
        { tag: "s" },
        { tag: "strike" },
        { tag: "del" },
      ],

      toDOM() {
        return ["s", 0];
      },
    },
  },
});

export function makeLiveParagraph(
  kind: LiveElement,
  text = "",
  id = uid(),
  formatting?: FormattedRun[]
): PMNode {
  const content: PMNode[] = [];

  for (
    const run of getFormattedRuns(
      text,
      formatting
    )
  ) {
    const marks =
      kind === "Heading"
        ? []
        : run.styles.map(
            (style) =>
              liveSchema.marks[style].create()
          );

    run.text
      .split("\n")
      .forEach((line, index) => {
        if (index > 0) {
          content.push(
            liveSchema.nodes.hard_break.create()
          );
        }

        if (line) {
          content.push(
            liveSchema.text(
              line,
              marks
            )
          );
        }
      });
  }

  return liveSchema.nodes.paragraph.create(
    {
      kind,
      id,
    },
    content
  );
}

function extractLiveFormatting(
  node: PMNode
): FormattedRun[] | undefined {
  if (node.attrs.kind === "Heading") {
    return undefined;
  }

  const runs: FormattedRun[] = [];

  node.forEach((child) => {
    const text =
      child.type ===
        liveSchema.nodes.hard_break
        ? "\n"
        : child.text || "";

    if (!text) return;

    const styles = textStyles.filter(
      (style) =>
        child.marks.some(
          (mark) =>
            mark.type.name === style
        )
    );

    runs.push({
      text,
      styles,
    });
  });

  const merged = mergeRuns(runs);

  return merged.some(
    (run) => run.styles.length
  )
    ? merged
    : undefined;
}

function selectionContainsHeading(
  state: EditorState
): boolean {
  if (
    state.selection.$from.parent.attrs.kind ===
      "Heading"
  ) {
    return true;
  }

  let found = false;

  state.doc.nodesBetween(
    state.selection.from,
    state.selection.to,

    (node) => {
      if (
        node.type === liveSchema.nodes.paragraph &&
        node.attrs.kind === "Heading"
      ) {
        found = true;
      }
    }
  );

  return found;
}

export function formatLiveText(
  style: TextStyle
): Command {
  return (state, dispatch, view) => {
    if (
      selectionContainsHeading(state)
    ) {
      return false;
    }

    return toggleMark(
      liveSchema.marks[style]
    )(state, dispatch, view);
  };
}

export const clearLiveFormatting: Command = (
  state,
  dispatch
) => {
  if (!dispatch) return true;

  const transaction = state.tr;

  if (state.selection.empty) {
    transaction.setStoredMarks([]);
  } else {
    for (const style of textStyles) {
      transaction.removeMark(
        state.selection.from,
        state.selection.to,
        liveSchema.marks[style]
      );
    }
  }

  dispatch(
    transaction.scrollIntoView()
  );

  return true;
};

export function activeLiveFormatting(
  state: EditorState
): TextStyle[] {
  const selection = state.selection;

  if (selection.empty) {
    const marks =
      state.storedMarks ||
      selection.$from.marks();

    return textStyles.filter(
      (style) =>
        marks.some(
          (mark) => mark.type.name === style
        )
    );
  }

  return textStyles.filter(
    (style) =>
      state.doc.rangeHasMark(
        selection.from,
        selection.to,
        liveSchema.marks[style]
      )
  );
}

export function scenesToLiveDoc(
  scenes: Scene[]
): PMNode {
  const paragraphs: PMNode[] = [];

  for (const scene of scenes) {
    paragraphs.push(
      makeLiveParagraph(
        "Heading",
        scene.heading,
        scene.id
      )
    );

    for (const block of scene.blocks) {
      paragraphs.push(
        makeLiveParagraph(
          block.type,
          block.text,
          block.id,
          block.formatting
        )
      );
    }
  }

  if (!paragraphs.length) {
    paragraphs.push(
      makeLiveParagraph(
        "Heading",
        "INT. LOCATION - DAY"
      )
    );

    paragraphs.push(
      makeLiveParagraph("Action")
    );
  }

  return liveSchema.nodes.doc.create(
    null,
    paragraphs
  );
}

export function liveDocToScenes(
  doc: PMNode
): Scene[] {
  const scenes: Scene[] = [];

  const usedIds = new Set<string>();

  let active: Scene | null = null;

  function uniqueId(
    value: unknown,
    fallback: string
  ) {
    let result =
      typeof value === "string" && value
        ? value
        : fallback;

    while (usedIds.has(result)) {
      result += "-copy";
    }

    usedIds.add(result);

    return result;
  }

  doc.forEach((node, _offset, index) => {
    const kind =
      node.attrs.kind as LiveElement;

    const text = node.textBetween(
      0,
      node.content.size,
      "\n",
      "\n"
    );

    const id = uniqueId(
      node.attrs.id,
      `live-paragraph-${index}`
    );

    if (kind === "Heading") {
      active = {
        id,
        heading: text,
        blocks: [],
      };

      scenes.push(active);

      return;
    }

    if (!active) {
      active = {
        id: uniqueId(
          "",
          "live-opening-scene"
        ),

        heading: "",
        blocks: [],
      };

      scenes.push(active);
    }

  const type: ElementType =
  liveElements.includes(kind)
    ? kind
    : "Action";

    active.blocks.push({
      id,
      type,
      text,
      formatting:
        extractLiveFormatting(node),
    });
  });

  return scenes;
}

export function nextLiveElement(
  current: LiveElement
): LiveElement {
  switch (current) {
    case "Heading":
      return "Action";

    case "Character":
      return "Dialogue";

    case "Dialogue":
      return "Action";

    case "Parenthetical":
      return "Dialogue";

    case "Transition":
      return "Heading";

    case "Marker":
      return "Action";

    default:
      return "Action";
  }
}