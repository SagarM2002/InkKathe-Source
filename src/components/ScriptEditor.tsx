
import PhoneticToolbar from "./PhoneticToolbar";

import {
  type WritingLanguage,
  loadWritingLanguage,
  saveWritingLanguage,
  convertPreviousWord,
  insertPhoneticText, previousRoman, choosePreviousWord,
} from "../utils/phoneticTyping";

import PhoneticInput from "./PhoneticInput";
import { loadApplicationPreferences } from "../utils/applicationPreferences";
import {
  useEffect,
  useRef,
  useState,
} from "react";

import type { CSSProperties } from "react";

import {
  Schema,
  Fragment,
  Slice,
} from "prosemirror-model";

import type {
  Node as PMNode,
} from "prosemirror-model";

import {
  EditorState,
  TextSelection,
  Plugin,
} from "prosemirror-state";

import type {
  Command,
} from "prosemirror-state";

import { EditorView } from "prosemirror-view";

import {
  history,
  undo,
  redo,
  undoDepth,
  redoDepth,
} from "prosemirror-history";

import { keymap } from "prosemirror-keymap";
import {
  baseKeymap,
  toggleMark,
} from "prosemirror-commands";

import {
  uid,
  readProjects,
  getFormattedRuns,
  textStyles,
} from "../model";

import type {
  TextStyle,
  FormattedRun,
} from "../model";

import type {
  Scene,
  ElementType,
} from "../model";

import EditorSettings from "./EditorSettings";
import FindReplace from "./FindReplace";
import SceneManager from "./SceneManager";
import ScreenplayPreview from "./ScreenplayPreview";

import {
  PAGE_BREAK_MARKER,
} from "../utils/pageBreaks";

import PageNavigation from "./PageNavigation";

import type {
  CursorLocation,
} from "./PageNavigation";

import {
  toggleDualDialogue,
  hasDualMarker,
} from "../utils/dualDialogue";

import {
  dualDialogueLayoutPlugin,
} from "../utils/dualDialogueLayout";

import {
  loadEditorPreferences,
  saveEditorPreferences,
  paperDimensions,
} from "../utils/editorPreferences";

import type {
  EditorPreferences,
} from "../utils/editorPreferences";

import {
  screenplayKinds,
  elementLabels,
  nextElement,
  narrativeMarkers,
  characterExtensions,
  normalizeElement,
  cleanSceneHeading,
  cleanCharacterName,
  isSceneHeading,
  readCharacterNames,
  getSuggestions,
} from "../utils/screenplay";

import type {
  ScreenplayKind,
  Suggestion,
} from "../utils/screenplay";

import "prosemirror-view/style/prosemirror.css";
import "../styles/pagination.css";

interface Props {
  scenes: Scene[];
  onChange: (scenes: Scene[]) => void;
  selected?: string;
  onSelect?: (id: string) => void;
  focusRequest?: number;
  characterNames?: string[];
}

interface Popup {
  items: Suggestion[];
  activeIndex: number;
  top: number;
  left: number;
  position: number;
}

const schema = new Schema({
  nodes: {
    doc: {
      content: "paragraph+",
    },

    paragraph: {
      content: "inline*",
      group: "block",

      attrs: {
        kind: { default: "Action" },
        id: { default: null },
      },

      parseDOM: [
        {
          tag: "p",

          getAttrs(element) {
            const node = element as HTMLElement;

            const candidate =
              node.getAttribute("data-kind") as ScreenplayKind;

            return {
              kind: screenplayKinds.includes(candidate)
                ? candidate
                : "Action",

              id: node.getAttribute("data-id") || uid(),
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
            class: `sp-${String(
              node.attrs.kind
            ).toLowerCase()}`,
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

      parseDOM: [{ tag: "br" }],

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
        { style: "text-decoration=line-through" },
      ],

      toDOM() {
        return ["s", 0];
      },
    },
  },
});

function paragraph(
  kind: ScreenplayKind,
  text = "",
  id = uid(),
  formatting?: FormattedRun[]
): PMNode {
  const content: PMNode[] = [];

  const runs = getFormattedRuns(
    text,
    formatting
  );

  for (const run of runs) {
    const marks =
      kind === "Heading"
        ? []
        : run.styles.map(
            (style) => schema.marks[style].create()
          );

    normalizeElement(kind, run.text)
      .split("\n")
      .forEach((line, index) => {
        if (index > 0) {
          content.push(
            schema.nodes.hard_break.create()
          );
        }

        if (line) {
          content.push(
            schema.text(line, marks)
          );
        }
      });
  }

  return schema.nodes.paragraph.create(
    { kind, id },
    content
  );
}

function extractFormatting(
  node: PMNode,
  kind: ScreenplayKind
): FormattedRun[] | undefined {
  if (kind === "Heading") {
    return undefined;
  }

  const runs: FormattedRun[] = [];

  node.forEach((child) => {
    const text =
      child.type === schema.nodes.hard_break
        ? "\n"
        : normalizeElement(
            kind,
            child.text || ""
          );

    if (!text) return;

    const styles = textStyles.filter(
      (style) =>
        child.marks.some(
          (mark) => mark.type.name === style
        )
    );

    const previous = runs[runs.length - 1];

    if (
      previous &&
      previous.styles.join(",") === styles.join(",")
    ) {
      previous.text += text;
    } else {
      runs.push({
        text,
        styles,
      });
    }
  });

  return runs.some(
    (run) => run.styles.length > 0
  )
    ? runs
    : undefined;
}

function createDocument(scenes: Scene[]): PMNode {
  const nodes: PMNode[] = [];

  for (const scene of scenes) {
    nodes.push(
      paragraph(
        "Heading",
        cleanSceneHeading(scene.heading),
        scene.id
      )
    );

    for (const block of scene.blocks) {
      nodes.push(
        paragraph(
          block.type,
          block.text,
          block.id,
          block.formatting
        )
      );
    }
  }

  if (!nodes.length) {
    nodes.push(paragraph("Heading"));
  }

  return schema.nodes.doc.create(null, nodes);
}

function extractScenes(doc: PMNode): Scene[] {
  const scenes: Scene[] = [];

  let current: Scene | null = null;

  doc.forEach((node) => {
    const kind = node.attrs.kind as ScreenplayKind;
    const id = String(node.attrs.id || uid());

    const text = normalizeElement(
      kind,
      node.textBetween(
        0,
        node.content.size,
        "\n",
        "\n"
      )
    );

    if (kind === "Heading") {
      current = {
        id,
        heading: cleanSceneHeading(text),
        blocks: [],
      };

      scenes.push(current);
      return;
    }

    if (!current) {
      current = {
        id: `scene-${id}`,
        heading: "",
        blocks: [],
      };

      scenes.push(current);
    }

    current.blocks.push({
      id,
      type: kind as ElementType,
      text,
      formatting: extractFormatting(
        node,
        kind
      ),
    });
  });

  return scenes;
}

function formatText(
  style: TextStyle
): Command {
  return (state, dispatch, view) => {
    if (
      state.selection.$from.parent.attrs.kind
        === "Heading"
    ) {
      return false;
    }

    return toggleMark(
      schema.marks[style]
    )(state, dispatch, view);
  };
}

const clearTextFormatting: Command = (
  state,
  dispatch
) => {
  const { from, to, empty } =
    state.selection;

  if (!dispatch) return true;

  const transaction = state.tr;

  if (empty) {
    transaction.setStoredMarks([]);
  } else {
    for (const style of textStyles) {
      transaction.removeMark(
        from,
        to,
        schema.marks[style]
      );
    }
  }

  dispatch(transaction.scrollIntoView());

  return true;
};

function activeTextStyles(
  state: EditorState
): TextStyle[] {
  const {
    empty,
    from,
    to,
    $from,
  } = state.selection;

  if (empty) {
    const marks =
      state.storedMarks ||
      $from.marks();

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
        from,
        to,
        schema.marks[style]
      )
  );
}

function getKind(state: EditorState): ScreenplayKind {
  return (
    state.selection.$from.parent.attrs.kind ||
    "Action"
  ) as ScreenplayKind;
}

// INKKATHE_DIRECT_ELEMENTS_V1
function classifyPastedLines(text: string, knownNames: string[]) {
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  const names = new Set(knownNames.map(name => name.trim().normalize("NFC").toUpperCase()));
  const result: { kind: ScreenplayKind; text: string }[] = [];
  let speaking = false;
  const isTransition = (s: string) =>
    /^(?:FADE (?:IN|OUT)[:.]?|THE END|CUT TO BLACK\.?|INTERCUT:|[A-Z ]{0,40}TO:)$/i.test(s);
  const isParenthetical = (s: string) => /^\([^()]+\)$/.test(s);
  const isCue = (s: string, index: number) => {
    const next = lines[index + 1]?.trim() || "";
    if (/^@[^:]+$/u.test(s)) return true;
    if (!next || isSceneHeading(next) || isTransition(next)) return false;
    const name = s.replace(/\s*\([^)]+\)\s*$/, "").replace(/\s*\^$/, "").trim();
    if (!name || name.length > 55 || /[?!:;,]/.test(name)) return false;
    if (names.has(name.normalize("NFC").toUpperCase())) return true;
    // A short uppercase Latin name followed by speech is the standard cue.
    // For scripts without letter case, use the known cast or cue indentation.
    const words = name.split(/\s+/u);
    const uppercase = /\p{Lu}/u.test(name) && !/\p{Ll}/u.test(name);
    const indented = /^\s{3,}|^\t/.test(lines[index]);
    return words.length <= 4 &&
      /^[\p{L}\p{M}\p{N}\u200C\u200D.'’& -]+$/u.test(name) &&
      !/[.]$/.test(name) &&
      (uppercase || (indented && !/\p{Ll}/u.test(name)));
  };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) { speaking = false; continue; }
    let kind: ScreenplayKind;
    if (isSceneHeading(line)) { kind = "Heading"; speaking = false; }
    else if (isTransition(line)) { kind = "Transition"; speaking = false; }
    else if (/^@?[^:]{1,55}:\s+.+$/u.test(line)) {
      const colon = line.indexOf(":");
      const cue = line.slice(0, colon).replace(/^@/, "").trim();
      if (line.startsWith("@") || names.has(cue.normalize("NFC").toUpperCase()) ||
          (/\p{Lu}/u.test(cue) && !/\p{Ll}/u.test(cue) && cue.split(/\s+/).length <= 4)) {
        result.push({ kind: "Character", text: cue }, { kind: "Dialogue", text: line.slice(colon + 1).trim() });
        speaking = true; continue;
      }
      kind = speaking ? "Dialogue" : "Action";
    }
    else if (isCue(line, i)) { kind = "Character"; speaking = true; }
    else if (speaking && isParenthetical(line)) kind = "Parenthetical";
    else if (speaking) kind = "Dialogue";
    else kind = "Action";
    result.push({ kind, text: kind === "Character" ? line.replace(/^@/, "") : line });
  }
  return result;
}

function setElement(kind: ScreenplayKind): Command {
  return (state, dispatch) => {
    const { $from } = state.selection;
    const node = $from.parent;
    if (node.type !== schema.nodes.paragraph) return false;
    if (node.attrs.kind === kind) return true;
    const pos = $from.before();
    // A copied character cue and speech may be stored as one paragraph
    // with a hard break. Split only on actual hard breaks, not visual wrapping.
    const parts: PMNode[][] = [[]];
    let active = 0;
    let offset = 0;
    let lineStart = 0;
    node.forEach(child => {
      if (child.type === schema.nodes.hard_break) {
        if ($from.parentOffset > offset) {
          active++;
          lineStart = offset + child.nodeSize;
        }
        parts.push([]);
      } else parts[parts.length - 1].push(child);
      offset += child.nodeSize;
    });
    if (parts.length === 1) {
      dispatch?.(state.tr.setNodeMarkup(pos, undefined, {
        ...node.attrs, kind,
      }).scrollIntoView());
      return true;
    }
    const blocks = parts.map((content, i) =>
      schema.nodes.paragraph.create({
        ...node.attrs,
        id: i === 0 ? node.attrs.id : uid(),
        kind: i === active ? kind : node.attrs.kind,
      }, Fragment.fromArray(content))
    );
    if (dispatch) {
      const tr = state.tr.replaceWith(pos, pos + node.nodeSize, blocks);
      const start = pos + 1 + blocks.slice(0, active)
        .reduce((sum, block) => sum + block.nodeSize, 0);
      const cursor = start + Math.max(0, Math.min(
        $from.parentOffset - lineStart, blocks[active].content.size
      ));
      dispatch(tr.setSelection(TextSelection.create(tr.doc, cursor)).scrollIntoView());
    }
    return true;
  };
}


const handleEnter: Command = (state, dispatch) => {
  const transaction = state.tr;

  if (!state.selection.empty) {
    transaction.deleteSelection();
  }

  const { $from } = transaction.selection;

  if (!$from.parent.isTextblock) return false;

  let kind = $from.parent.attrs.kind as ScreenplayKind;

  const text = $from.parent.textContent;

  const atEnd =
    $from.parentOffset === $from.parent.content.size;

  if (kind === "Action" && isSceneHeading(text)) {
    kind = "Heading";

    transaction.setNodeMarkup(
      $from.before(),
      undefined,
      {
        ...$from.parent.attrs,
        kind,
      }
    );
  }

  if (
    !text.trim() &&
    (
      kind === "Character" ||
      kind === "Dialogue" ||
      kind === "Parenthetical"
    )
  ) {
    transaction.setNodeMarkup(
      $from.before(),
      undefined,
      {
        ...$from.parent.attrs,
        kind: "Action",
      }
    );

    dispatch?.(transaction.scrollIntoView());

    return true;
  }

  const followingKind = atEnd
    ? nextElement[kind] || "Action"
    : kind === "Heading"
      ? "Action"
      : kind;

  const position = transaction.selection.from;

  transaction.split(position, 1, [
    {
      type: schema.nodes.paragraph,

      attrs: {
        kind: followingKind,
        id: uid(),
      },
    },
  ]);

  transaction.setSelection(
    TextSelection.create(
      transaction.doc,
      position + 2
    )
  );

  dispatch?.(transaction.scrollIntoView());

  return true;
};

function cycleElement(direction: number): Command {
  return (state, dispatch, view) => {
    const kind = getKind(state);

    const text =
      state.selection.$from.parent.textContent.trim();

    if (
      direction === 1 &&
      !text &&
      kind === "Action"
    ) {
      return setElement("Character")(
        state,
        dispatch,
        view
      );
    }

    const index = screenplayKinds.indexOf(kind);

    const target =
      (
        index +
        direction +
        screenplayKinds.length
      ) % screenplayKinds.length;

    return setElement(screenplayKinds[target])(
      state,
      dispatch,
      view
    );
  };
}

function characterExtension(extension: string): Command {
  return (state, dispatch) => {
    const { $from } = state.selection;

    if (getKind(state) !== "Character") {
      return false;
    }

    const name = cleanCharacterName(
      $from.parent.textContent
    );

    if (!name) return false;

    const marker =
      hasDualMarker(
        $from.parent.textContent
      )
        ? " ^"
        : "";

    const text = (
      extension
        ? `${name} (${extension})`
        : name
    ) + marker;

    dispatch?.(
      state.tr
        .insertText(
          text,
          $from.start(),
          $from.end()
        )
        .scrollIntoView()
    );

    return true;
  };
}

function uniqueIdPlugin() {
  return new Plugin({
    appendTransaction(
      transactions,
      _oldState,
      newState
    ) {
      if (
        !transactions.some(
          (transaction) => transaction.docChanged
        )
      ) {
        return null;
      }

      const seen = new Set<string>();
      const transaction = newState.tr;

      let changed = false;

      newState.doc.forEach((node, position) => {
        let id = node.attrs.id;

        if (!id || seen.has(id)) {
          id = uid();

          transaction.setNodeMarkup(
            position,
            undefined,
            {
              ...node.attrs,
              id,
            }
          );

          changed = true;
        }

        seen.add(id);
      });

      return changed
        ? transaction.setMeta("addToHistory", false)
        : null;
    },
  });
}

function activeSceneId(state: EditorState): string {
  let id = "";

  state.doc.forEach((node, position) => {
    if (
      position < state.selection.from &&
      node.attrs.kind === "Heading"
    ) {
      id = String(node.attrs.id);
    }
  });

  return id;
}

function getSavedCharacterNames(
  scenes: Scene[]
): string[] {
  const sceneIds = new Set(
    scenes.map((scene) => scene.id)
  );

  const matches = readProjects().filter(
    (project) =>
      project.scenes.some(
        (scene) => sceneIds.has(scene.id)
      )
  );

  if (matches.length !== 1) return [];

  return readCharacterNames(
    matches[0].notes?.["characters.v1"]
  );
}

export default function ScriptEditor({
  scenes,
  onChange,
  selected,
  onSelect,
  focusRequest,
  characterNames,
}: Props) {
  const mount = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLDivElement>(null);

  const view = useRef<EditorView | null>(null);

  const [
    writingLanguage,
    setWritingLanguage,
  ] = useState<WritingLanguage>(
    loadWritingLanguage
  );

  const [currentWord, setCurrentWord] = useState("");
  const writingLanguageRef =
    useRef<WritingLanguage>(
      writingLanguage
    );

  const [
    automaticPhonetic,
    setAutomaticPhonetic,
  ] = useState(true);

  const automaticPhoneticRef =
    useRef(true);

  writingLanguageRef.current =
    writingLanguage;

  automaticPhoneticRef.current =
    automaticPhonetic;

  function changeWritingLanguage(
    language: WritingLanguage
  ) {
    writingLanguageRef.current =
      language;

    setWritingLanguage(language);

    saveWritingLanguage(language);
  }

  function changeAutomaticPhonetic(
    enabled: boolean
  ) {
    automaticPhoneticRef.current =
      enabled;

    setAutomaticPhonetic(enabled);

    view.current?.focus();
  }

  function insertComposedText(
    text: string
  ): boolean {
    const editor = view.current;

    if (!editor) return false;

    return insertPhoneticText(
      editor,
      text,
      writingLanguageRef.current
    );
  }



  const initialScenes = useRef(scenes);
  const sceneCache = useRef(scenes);

  const namesRef = useRef<string[]>([]);

  const callbacks = useRef({
    onChange,
    onSelect,
  });

  callbacks.current = {
    onChange,
    onSelect,
  };

  const [kind, setKind] =
    useState<ScreenplayKind>("Action");

  const [activeFormatting, setActiveFormatting] =
    useState<TextStyle[]>([]);

  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);
  const [ready, setReady] = useState(false);

  const [showSettings, setShowSettings] = useState(false);
  const [showFind, setShowFind] = useState(false);
  const [showScenes, setShowScenes] = useState(false);
  const [showPreview, setShowPreview] = useState(false);

  const [focusMode, setFocusMode] = useState(false);

  const [preferences, setPreferences] =
    useState<EditorPreferences>(
      loadEditorPreferences
    );

  const [liveScenes, setLiveScenes] =
    useState<Scene[]>(scenes);

  const [
    cursorLocation,
    setCursorLocation,
  ] = useState<CursorLocation | null>(
    null
  );

  const [wordCount, setWordCount] =
    useState(0);

  const [popup, setPopup] =
    useState<Popup | null>(null);

  const popupRef =
    useRef<Popup | null>(null);

  const compositionRef = useRef(false);

  useEffect(() => {
    saveEditorPreferences(preferences);
  }, [preferences]);

  useEffect(() => {
    function refreshWritingPreferences() {
      setPreferences(loadEditorPreferences());
    }

    window.addEventListener(
      "take-one-writing-preferences-changed",
      refreshWritingPreferences
    );

    return () => {
      window.removeEventListener(
        "take-one-writing-preferences-changed",
        refreshWritingPreferences
      );
    };
  }, []);

  useEffect(() => {
    namesRef.current =
      characterNames ||
      getSavedCharacterNames(scenes);
  }, [scenes, characterNames]);

  function updatePopup(value: Popup | null) {
    popupRef.current = value;
    setPopup(value);
  }

  function closePopup() {
    updatePopup(null);
  }

  function refreshSuggestions(editor: EditorView) {
    if (
      !editor.hasFocus() ||
      editor.composing ||
      compositionRef.current
    ) {
      closePopup();
      return;
    }

    const { selection } = editor.state;
    const { $from } = selection;

    if (
      !selection.empty ||
      $from.parentOffset !== $from.parent.content.size
    ) {
      closePopup();
      return;
    }

    const node = $from.parent;

    let element = node.attrs.kind as ScreenplayKind;

    const text = node.textContent;

    if (
      element === "Action" &&
      isSceneHeading(text)
    ) {
      element = "Heading";
    }

    if (
      ![
        "Heading",
        "Character",
        "Transition",
        "Marker",
      ].includes(element)
    ) {
      closePopup();
      return;
    }

    const currentId = node.attrs.id;

    const knownScenes = sceneCache.current
      .map((scene) => ({
        ...scene,

        heading:
          scene.id === currentId
            ? ""
            : scene.heading,

        blocks: scene.blocks.filter(
          (block) => block.id !== currentId
        ),
      }));

    const items = getSuggestions(
      element,
      text,
      knownScenes,
      namesRef.current
    ).slice(0, 8);

    if (!items.length) {
      closePopup();
      return;
    }

    const coordinates = editor.coordsAtPos(
      selection.from
    );

    const estimatedHeight =
      Math.min(320, items.length * 42 + 30);

    const top =
      coordinates.bottom + estimatedHeight >
      window.innerHeight
        ? Math.max(
            8,
            coordinates.top - estimatedHeight
          )
        : coordinates.bottom + 6;

    updatePopup({
      items,
      activeIndex: 0,
      top,

      left: Math.max(
        8,
        Math.min(
          coordinates.left,
          window.innerWidth - 350
        )
      ),

      position: selection.from,
    });
  }

  function acceptSuggestion(
    editor: EditorView,
    suggestion: Suggestion
  ) {
    if (editor.composing) return;

    const previousPopup = popupRef.current;

    if (
      previousPopup &&
      previousPopup.position !==
        editor.state.selection.from
    ) {
      closePopup();
      return;
    }

    const { $from } = editor.state.selection;

    let element =
      $from.parent.attrs.kind as ScreenplayKind;

    const transaction = editor.state.tr;

    if (
      element === "Action" &&
      isSceneHeading(suggestion.value)
    ) {
      element = "Heading";

      transaction.setNodeMarkup(
        $from.before(),
        undefined,
        {
          ...$from.parent.attrs,
          kind: element,
        }
      );
    }

    closePopup();

    const preserveMarker =
      element === "Character" &&
      hasDualMarker(
        $from.parent.textContent
      );

    const suggestedText =
      normalizeElement(
        element,
        suggestion.value
      );

    transaction.insertText(
      suggestedText +
        (
          preserveMarker &&
          !hasDualMarker(suggestedText)
            ? " ^"
            : ""
        ),
      $from.start(),
      $from.end()
    );

    editor.dispatch(
      transaction.scrollIntoView()
    );

    editor.focus();
    closePopup();
  }

  function refreshState(
    editor: EditorView,
    updated?: Scene[]
  ) {
    setKind(getKind(editor.state));

    const cursor =
      editor.state.selection.$from;

    const sourceId =
      cursor.parent.attrs.id;

    if (
      typeof sourceId === "string"
    ) {
      setCursorLocation({
        sourceId,

        offset:
          cursor.parentOffset,
      });
    } else {
      setCursorLocation(null);
    }

    setActiveFormatting(
      activeTextStyles(editor.state)
    );

    setCanUndo(
      undoDepth(editor.state) > 0
    );

    setCanRedo(
      redoDepth(editor.state) > 0
    );

    if (updated) {
      sceneCache.current = updated;

      setLiveScenes(updated);

      const text = updated
        .flatMap((scene) => [
          scene.heading,

          ...scene.blocks
            .filter(
              (block) => block.type !== "Marker"
            )
            .map((block) => block.text),
        ])
        .join(" ")
        .trim();

      setWordCount(
        text
          ? text.split(/\s+/u).length
          : 0
      );
    }
  }

  useEffect(() => {
    if (!mount.current) return;

    const editor = new EditorView(
      mount.current,
      {
        state: EditorState.create({
          schema,

          doc: createDocument(
            initialScenes.current
          ),

          plugins: [
            history(),

            uniqueIdPlugin(),

            dualDialogueLayoutPlugin(),

            keymap({
              Enter: handleEnter,

              Tab: cycleElement(1),

              "Shift-Tab": cycleElement(-1),

              "Mod-Shift-d": toggleDualDialogue,

              "Mod-b": formatText("bold"),

              "Mod-i": formatText("italic"),

              "Mod-u": formatText("underline"),

              "Mod-Shift-x": formatText("strike"),

              "Mod-Shift-Space": clearTextFormatting,

              "Mod-z": undo,

              "Mod-y": redo,

              "Mod-Shift-z": redo,

              "Mod-1": setElement("Heading"),

              "Mod-2": setElement("Action"),

              "Mod-3": setElement("Character"),

              "Mod-4": setElement("Dialogue"),

              "Mod-5": setElement("Parenthetical"),

              "Mod-6": setElement("Transition"),

              "Mod-7": setElement("Marker"),

              "Mod-Shift-v":
                characterExtension("V.O."),

              "Mod-Shift-o":
                characterExtension("O.S."),

              "Mod-Shift-c":
                characterExtension("CONT'D"),

              "Shift-Enter": (
                state,
                dispatch
              ) => {
                dispatch?.(
                  state.tr
                    .replaceSelectionWith(
                      schema.nodes.hard_break.create()
                    )
                    .scrollIntoView()
                );

                return true;
              },
            }),

            keymap(baseKeymap),
          ],
        }),

        attributes: {
          class: "take-one-screenplay",
          spellcheck: "false",
          lang: loadApplicationPreferences().writingLanguage,
          "aria-label": "Screenplay editor",
        },

        dispatchTransaction(transaction) {
          const result =
            editor.state.applyTransaction(
              transaction
            );

          editor.updateState(result.state);

          const changed =
            result.transactions.some(
              (item) => item.docChanged
            );

          const updated = changed
            ? extractScenes(editor.state.doc)
            : undefined;

          refreshState(editor, updated);

          if (updated) {
            callbacks.current.onChange(updated);
          }

          const sceneId =
            activeSceneId(editor.state);

          if (sceneId) {
            callbacks.current.onSelect?.(
              sceneId
            );
          }

          refreshSuggestions(editor);
          setCurrentWord(previousRoman(editor)?.word || "");
        },

        handlePaste(editor, event, slice) {
          const clipboard = event.clipboardData;
          if (!clipboard) return false;
          const html = clipboard.getData("text/html");
          // Preserve native InkKathe clipboard blocks and their rich text.
          if (/data-pm-slice\s*=/.test(html) && /data-kind\s*=/.test(html)) return false;
          const plain = clipboard.getData("text/plain");
          if (!/[^\s][\s\S]*[\r\n][\s\S]*[^\s]/.test(plain)) {
            // Leave ordinary single-line paste to ProseMirror.
            // A rich clipboard can contain line breaks not present in plain text.
            if (!/^@[^:]{1,55}:\s+.+$/u.test(plain.trim()) && (plain.trim() || slice.content.childCount < 2)) return false;
          }
          const text = plain || slice.content.textBetween(0, slice.content.size, "\n", "\n");
          const blocks = classifyPastedLines(text, namesRef.current);
          if (blocks.length < 2) return false;
          const nodes = blocks.map(block => paragraph(block.kind, block.text));
          const state = editor.state;
          // Insert complete screenplay paragraphs, not an inline soft-break blob.
          const tr = state.tr.replaceSelection(new Slice(Fragment.fromArray(nodes), 0, 0));
          editor.dispatch(tr.setMeta("paste", true).setMeta("uiEvent", "paste").scrollIntoView());
          return true;
        },

        handleTextInput(
          editor,
          from,
          to,
          text
        ) {
          if (
            editor.composing ||
            compositionRef.current
          ) {
            return false;
          }

          const kind = getKind(editor.state);

          const normalized = normalizeElement(
            kind,
            text
          );

          if (normalized === text) {
            return false;
          }

          editor.dispatch(
            editor.state.tr
              .insertText(
                normalized,
                from,
                to
              )
              .scrollIntoView()
          );

          return true;
        },

        handleKeyDown(editor, event) {

          // INKKATHE_PHONETIC_KEYBOARD

          if (
            !event.isComposing &&
            !editor.composing &&
            !compositionRef.current &&
            event.keyCode !== 229
          ) {
            const language =
              writingLanguageRef.current;

            const activeKind =
              getKind(editor.state);

            const naturalText =
              activeKind === "Action" ||
              activeKind === "Dialogue" ||
              activeKind === "Parenthetical";

            const isSpace =
              event.code === "Space" ||
              event.key === " ";

            const manualConversion =
              isSpace &&
              event.ctrlKey &&
              event.shiftKey &&
              !event.altKey &&
              !event.metaKey;

            if (
              language !== "English" &&
              naturalText &&
              manualConversion
            ) {
              event.preventDefault();

              convertPreviousWord(
                editor,
                language,
                false
              );

              return true;
            }

            if (
              language !== "English" &&
              naturalText &&
              automaticPhoneticRef.current &&
              isSpace &&
              !event.ctrlKey &&
              !event.metaKey &&
              !event.altKey &&
              !event.shiftKey
            ) {
              const converted =
                convertPreviousWord(
                  editor,
                  language,
                  true
                );

              if (converted) {
                event.preventDefault();
                return true;
              }
            }
          }


          if (
            event.isComposing ||
            editor.composing ||
            compositionRef.current ||
            event.keyCode === 229
          ) {
            return false;
          }

          const current = popupRef.current;

          if (!current) return false;

          if (
            event.ctrlKey ||
            event.metaKey ||
            event.altKey ||
            event.shiftKey
          ) {
            return false;
          }

          if (
            event.key === "ArrowDown" ||
            event.key === "ArrowUp"
          ) {
            const direction =
              event.key === "ArrowDown"
                ? 1
                : -1;

            updatePopup({
              ...current,

              activeIndex:
                (
                  current.activeIndex +
                  direction +
                  current.items.length
                ) % current.items.length,
            });

            return true;
          }

          if (
            event.key === "Enter" ||
            event.key === "Tab"
          ) {
            const item =
              current.items[current.activeIndex];

            if (item) {
              acceptSuggestion(editor, item);
            }

            return true;
          }

          if (event.key === "Escape") {
            closePopup();
            return true;
          }

          return false;
        },

        handleDOMEvents: {
          blur() {
            closePopup();
            return false;
          },

          focus(editor) {
            if (!characterNames) {
              namesRef.current =
                getSavedCharacterNames(
                  sceneCache.current
                );
            }

            refreshSuggestions(editor);

            return false;
          },

          compositionstart() {
            compositionRef.current = true;

            closePopup();

            return false;
          },

          compositionend(editor) {
            compositionRef.current = false;

            requestAnimationFrame(() => {
              if (!editor.isDestroyed) {
                refreshSuggestions(editor);
              }
            });

            return false;
          },
        },
      }
    );

    view.current = editor;

    setReady(true);

    refreshState(
      editor,
      extractScenes(editor.state.doc)
    );

    return () => {
      editor.destroy();

      view.current = null;
      popupRef.current = null;
    };
  }, []);

  function navigateToPageText(
    sourceId: string,

    offset: number
  ) {
    const editor = view.current;

    if (!editor) return;

    let target:
      number | undefined;

    editor.state.doc.forEach(
      (node, position) => {
        if (
          node.attrs.id !==
            sourceId
        ) {
          return;
        }

        target =
          position +
          1 +
          Math.max(
            0,

            Math.min(
              offset,

              node.content.size
            )
          );
      }
    );

    if (
      target === undefined
    ) {
      return;
    }

    const position = target;

    setShowPreview(false);

    window.requestAnimationFrame(
      () => {
        const active =
          view.current;

        if (
          !active ||
          active.isDestroyed
        ) {
          return;
        }

        const safePosition =
          Math.max(
            0,

            Math.min(
              position,

              active.state.doc.content.size
            )
          );

        active.dispatch(
          active.state.tr
            .setSelection(
              TextSelection.near(
                active.state.doc.resolve(
                  safePosition
                )
              )
            )

            .setMeta(
              "addToHistory",

              false
            )

            .scrollIntoView()
        );

        closePopup();

        active.focus();
      }
    );
  }

  function navigateToScene(id: string) {
    const editor = view.current;

    if (!editor) return;

    let target: number | null = null;

    editor.state.doc.forEach(
      (node, position) => {
        if (node.attrs.id === id) {
          target = position + 1;
        }
      }
    );

    if (target === null) return;

    editor.dispatch(
      editor.state.tr
        .setSelection(
          TextSelection.create(
            editor.state.doc,
            target
          )
        )
        .scrollIntoView()
    );

    editor.focus();
    closePopup();
  }

  useEffect(() => {
    if (!selected) return;

    const frame = requestAnimationFrame(() => {
      navigateToScene(selected);
    });

    return () =>
      cancelAnimationFrame(frame);
  }, [selected, focusRequest]);

  useEffect(() => {
    function handleShortcut(
      event: KeyboardEvent
    ) {
      if (
        !mount.current
          ?.getClientRects().length
      ) {
        return;
      }

      if (
        event.isComposing ||
        compositionRef.current
      ) {
        return;
      }

      if (
        (event.ctrlKey || event.metaKey) &&
        ["f", "h"].includes(
          event.key.toLowerCase()
        )
      ) {
        event.preventDefault();

        closePopup();
        setShowFind(true);

        return;
      }

      if (
        event.key === "F11" &&
        !event.ctrlKey &&
        !event.metaKey
      ) {
        event.preventDefault();

        closePopup();

        setFocusMode(
          (previous) => !previous
        );

        return;
      }

      if (event.key === "Escape") {
        if (event.defaultPrevented) return;

        setFocusMode(false);
        setShowSettings(false);
        setShowScenes(false);
        setShowPreview(false);
        setShowFind(false);

        closePopup();
      }
    }

    window.addEventListener(
      "keydown",
      handleShortcut
    );

    return () => {
      window.removeEventListener(
        "keydown",
        handleShortcut
      );
    };
  }, []);

  useEffect(() => {
    const element = canvas.current;

    if (!element) return;

    element.addEventListener(
      "scroll",
      closePopup
    );

    window.addEventListener(
      "resize",
      closePopup
    );

    return () => {
      element.removeEventListener(
        "scroll",
        closePopup
      );

      window.removeEventListener(
        "resize",
        closePopup
      );
    };
  }, []);

  function run(command: Command) {
    const editor = view.current;

    if (!editor || editor.composing) return;

    closePopup();

    command(
      editor.state,
      editor.dispatch,
      editor
    );

    editor.focus();

    refreshSuggestions(editor);
  }

  function insert(
    element: ScreenplayKind,
    text = ""
  ) {
    const editor = view.current;

    if (!editor || editor.composing) return;

    let position =
      editor.state.selection.$from.after();

    if (element === "Heading") {
      position = editor.state.doc.content.size;

      const currentId =
        activeSceneId(editor.state);

      let found = false;

      editor.state.doc.forEach(
        (node, offset) => {
          if (node.attrs.kind !== "Heading") {
            return;
          }

          if (node.attrs.id === currentId) {
            found = true;
          } else if (
            found &&
            offset < position
          ) {
            position = offset;
          }
        }
      );
    }

    const nodes = [
      paragraph(element, text),
    ];

    if (element === "Heading") {
      nodes.push(paragraph("Action"));
    }

    const transaction =
      editor.state.tr.insert(
        position,
        Fragment.fromArray(nodes)
      );

    transaction.setSelection(
      TextSelection.create(
        transaction.doc,
        position + 1 + nodes[0].content.size
      )
    );

    editor.dispatch(
      transaction.scrollIntoView()
    );

    editor.focus();

    refreshSuggestions(editor);
  }

  function toggleManualPageBreak() {
    const current = view.current;

    if (
      !current ||
      current.composing
    ) {
      return;
    }

    const cursor =
      current.state.selection.$from;

    if (cursor.depth < 1) {
      return;
    }

    const parent = cursor.parent;

    const isBreak =
      parent.attrs.kind === "Marker" &&
      parent.textContent
        .trim()
        .toUpperCase() ===
          PAGE_BREAK_MARKER;

    if (isBreak) {
      const start = cursor.before(1);

      const end = cursor.after(1);

      if (
        current.state.doc.childCount > 1
      ) {
        current.dispatch(
          current.state.tr
            .delete(start, end)
            .scrollIntoView()
        );

        current.focus();
      }

      return;
    }

    const nextPosition =
      cursor.after(1);

    const following =
      current.state.doc.nodeAt(
        nextPosition
      );

    if (
      following &&
      following.attrs.kind === "Marker" &&
      following.textContent
        .trim()
        .toUpperCase() ===
          PAGE_BREAK_MARKER
    ) {
      current.dispatch(
        current.state.tr
          .delete(
            nextPosition,

            nextPosition +
              following.nodeSize
          )
          .scrollIntoView()
      );

      current.focus();

      return;
    }

    insert(
      "Marker",
      PAGE_BREAK_MARKER
    );
  }

  function reorderScenes(updated: Scene[]) {
    const editor = view.current;

    if (!editor) return;

    const currentId =
      activeSceneId(editor.state);

    const nextDocument =
      createDocument(updated);

    editor.dispatch(
      editor.state.tr.replaceWith(
        0,
        editor.state.doc.content.size,
        nextDocument.content
      )
    );

    if (currentId) {
      navigateToScene(currentId);
    }

    closePopup();
  }

  function changeZoom(amount: number) {
    setPreferences((previous) => ({
      ...previous,

      zoom: Math.min(
        150,
        Math.max(
          50,
          previous.zoom + amount
        )
      ),
    }));

    closePopup();
  }

  const pageStyle = {
    "--paper-width":
      paperDimensions[
        preferences.paperSize
      ].width,

    "--paper-height":
      paperDimensions[
        preferences.paperSize
      ].height,

    "--script-font-size":
      `${preferences.fontSize}pt`,

    "--script-font":
      `"${preferences.fontFamily}", "Noto Sans Kannada", "Noto Sans Devanagari", "Noto Sans Tamil", "Noto Sans Telugu", "Noto Sans Malayalam", "Tunga", "Nirmala UI", monospace`,

    zoom: preferences.zoom / 100,
  } as CSSProperties;

  return (
    <div
      className={
        "professional-editor" +
        (focusMode ? " screenplay-focus-mode" : "")
      }

      style={{
        display: "flex",
        flexDirection: "column",
        flex: 1,
        minHeight: 0,
        minWidth: 0,

        position: focusMode
          ? "fixed"
          : "relative",

        inset: focusMode ? 0 : undefined,

        zIndex: focusMode ? 700 : undefined,

        background: focusMode
          ? "#202024"
          : undefined,
      }}
    >
      <div
        className="professional-toolbar"
        style={{
          flexWrap: "wrap",
          gap: 6,
        }}
      >
        <style>{`
          @media screen {
            .configurable-script-page .ProseMirror.take-one-screenplay p.sp-heading {
              display: block;
              box-sizing: border-box;
              width: 100%;
              background: #eae7df !important;
              color: #171717 !important;
              font-weight: 700 !important;
              text-transform: uppercase;
              text-decoration: none !important;
              border: 0 !important;
              border-radius: 3px;
              padding: 8px 10px !important;
            }
            .configurable-script-page .ProseMirror.take-one-screenplay p.sp-heading::before {
              top: 8px !important;
              text-decoration: none !important;
            }
          }
        `}</style>

        <PhoneticInput getView={() => view.current} language={writingLanguage} onLanguageChange={changeWritingLanguage} />

<div className="toolbar-group">
          <button
            title="Undo (Ctrl+Z)"
            disabled={!canUndo}
            onMouseDown={(event) =>
              event.preventDefault()
            }
            onClick={() => run(undo)}
          >
            ↶
          </button>

          <button
            title="Redo (Ctrl+Y)"
            disabled={!canRedo}
            onMouseDown={(event) =>
              event.preventDefault()
            }
            onClick={() => run(redo)}
          >
            ↷
          </button>
        </div>

        <span className="toolbar-divider" />

        <div
          className="toolbar-group"
          aria-label="Text formatting"
        >
          {textStyles.map((style) => {
            const labels = {
              bold: "Bold (Ctrl+B)",
              italic: "Italic (Ctrl+I)",
              underline: "Underline (Ctrl+U)",
              strike: "Strikethrough (Ctrl+Shift+X)",
            };

            const symbols = {
              bold: "B",
              italic: "I",
              underline: "U",
              strike: "S",
            };

            const active =
              activeFormatting.includes(style);

            return (
              <button
                key={style}
                title={labels[style]}
                aria-label={labels[style]}
                aria-pressed={active}
                disabled={!ready || kind === "Heading"}
                onMouseDown={(event) =>
                  event.preventDefault()
                }
                onClick={() =>
                  run(formatText(style))
                }
                style={{
                  minWidth: 30,
                  fontWeight:
                    style === "bold" ? 700 : 400,
                  fontStyle:
                    style === "italic" ? "italic" : "normal",
                  textDecoration:
                    style === "underline"
                      ? "underline"
                      : style === "strike"
                        ? "line-through"
                        : "none",
                  background:
                    active ? "#c4a46e" : undefined,
                  color:
                    active ? "#171717" : undefined,
                }}
              >
                {symbols[style]}
              </button>
            );
          })}

          <button
            title="Clear formatting (Ctrl+Shift+Space)"
            aria-label="Clear formatting"
            disabled={!ready}
            onMouseDown={(event) =>
              event.preventDefault()
            }
            onClick={() =>
              run(clearTextFormatting)
            }
          >
            Clear
          </button>
        </div>

        <span className="toolbar-divider" />

        <div className="toolbar-group">
          <div
            role="group"
            aria-label="Screenplay elements"
            style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 4 }}
          >
            {screenplayKinds.filter(element => element !== "Marker").map(element => (
              <button
                type="button"
                key={element}
                aria-pressed={kind === element}
                title={elementLabels[element] + " (Ctrl+" + (screenplayKinds.indexOf(element) + 1) + ")"}
                disabled={!ready}
                onMouseDown={event => event.preventDefault()}
                onClick={() => run(setElement(element))}
                style={{
                  background: kind === element ? "#c4a46e" : "transparent",
                  color: kind === element ? "#171717" : "inherit",
                  border: "1px solid " + (kind === element ? "#c4a46e" : "var(--line, #3a3b40)"),
                  fontWeight: kind === element ? 600 : 400,
                }}
              >
                {elementLabels[element]}
              </button>
            ))}
          </div>

          <button
            title="Toggle dual dialogue (Ctrl+Shift+D)"
            disabled={!ready}
            onMouseDown={(event) =>
              event.preventDefault()
            }
            onClick={() => {
              const current = view.current;

              if (!current) return;

              if (
                !toggleDualDialogue(
                  current.state
                )
              ) {
                window.alert(
                  "Place the cursor inside the second character's speech. Both consecutive characters must have dialogue."
                );

                return;
              }

              run(toggleDualDialogue);
            }}
          >
            Dual dialogue
          </button>

          <button
            title="Insert or remove a page break after the current paragraph"
            disabled={!ready}
            onMouseDown={(event) =>
              event.preventDefault()
            }
            onClick={toggleManualPageBreak}
          >
            Page Break
          </button>

          <button
            title="Add a scene"
            onMouseDown={(event) =>
              event.preventDefault()
            }
            onClick={() => insert("Heading")}
          >
            + Scene
          </button>

          <select
            value=""
            aria-label="Narrative marker"

            onChange={(event) => {
              const value = event.target.value;

              if (value) {
                insert(
                  "Marker",
                  value === "CUSTOM MARKER"
                    ? ""
                    : value
                );
              }
            }}
          >
            <option value="">
              + Marker
            </option>

            {narrativeMarkers.map((item) => (
              <option
                key={item}
                value={item}
              >
                {item}
              </option>
            ))}
          </select>

          {kind === "Character" && (
            <select
              value=""
              aria-label="Character extension"
              title="Character extension"

              onChange={(event) => {
                const extension =
                  event.target.value;

                run(
                  characterExtension(
                    extension === "REMOVE"
                      ? ""
                      : extension
                  )
                );
              }}
            >
              <option value="" disabled>
                Extension
              </option>

              {characterExtensions.map(
                (extension) => (
                  <option
                    key={extension}
                    value={extension}
                  >
                    ({extension})
                  </option>
                )
              )}

              <option value="REMOVE">
                Remove extension
              </option>
            </select>
          )}
        </div>

        <div className="page-toolbar-controls">

          <PhoneticToolbar
            currentWord={currentWord}
            onChoose={(roman, spelling) => !!view.current && choosePreviousWord(view.current, roman, spelling)}
            language={writingLanguage}

            onLanguageChange={(language) => { changeWritingLanguage(language); view.current?.focus(); }}

            automatic={
              automaticPhonetic
            }

            onAutomaticChange={
              changeAutomaticPhonetic
            }

            onInsert={
              insertComposedText
            }
          />


          <button
            onClick={() => {
              setShowFind(false);
              closePopup();
              setShowScenes(true);
            }}
          >
            Scenes
          </button>

          <button
            title="Find and replace (Ctrl+H)"

            onClick={() => {
              closePopup();

              setShowFind(
                (previous) => !previous
              );
            }}
          >
            Find
          </button>

          <button
            onClick={() => {
              setShowFind(false);
              closePopup();
              setFocusMode(false);
              setShowPreview(true);
            }}
          >
            Page View
          </button>

          <select
            value={preferences.paperSize}
            aria-label="Paper size"

            onChange={(event) => {
              const paperSize =
                event.target.value as
                  | "A4"
                  | "Letter";

              setPreferences(
                (previous) => ({
                  ...previous,
                  paperSize,
                })
              );
            }}
          >
            <option value="A4">A4</option>

            <option value="Letter">
              Letter
            </option>
          </select>

          <button
            title="Zoom out"
            disabled={preferences.zoom <= 50}
            onClick={() => changeZoom(-10)}
          >
            −
          </button>

          <select
            value={preferences.zoom}
            aria-label="Zoom"

            onChange={(event) =>
              setPreferences(
                (previous) => ({
                  ...previous,
                  zoom: Number(event.target.value),
                })
              )
            }
          >
            {Array.from(
              { length: 11 },
              (_, index) =>
                50 + index * 10
            ).map((value) => (
              <option
                key={value}
                value={value}
              >
                {value}%
              </option>
            ))}
          </select>

          <button
            title="Zoom in"
            disabled={preferences.zoom >= 150}
            onClick={() => changeZoom(10)}
          >
            +
          </button>

          <button
            onClick={() => {
              closePopup();
              setFocusMode(false);
              setShowSettings(true);
            }}
          >
            Preferences
          </button>

          <button
            title="Distraction-free writing (F11)"
            aria-pressed={focusMode}
            onClick={() => {
              closePopup();

              setFocusMode(
                (previous) => !previous
              );

              view.current?.focus();
            }}
          >
            {focusMode
              ? "Exit Focus"
              : "Focus"}
          </button>
        </div>
      </div>

      <div
        ref={canvas}
        className="script-canvas to-live-pagination-canvas"

        style={{
          flex: 1,
          minHeight: 0,
          overflow: "auto",
          position: "relative",
        }}
      >
        <div
          ref={mount}

          className={[
            "script-page",
            "configurable-script-page",

            preferences.boldHeadings
              ? ""
              : "no-bold-heading",

            preferences.underlineHeadings
              ? ""
              : "no-underline-heading",

            preferences.sceneNumbers
              ? ""
              : "no-scene-numbers",
          ].join(" ")}

          style={pageStyle}
        />

        <PageNavigation
          scenes={liveScenes}
          preferences={preferences}
          editor={view}
          canvas={canvas}
          cursor={cursorLocation}
          ready={ready}
        />
      </div>

      <div id="to-page-navigation-host" />

      <div className="to-script-status">
        <span>
          {liveScenes.length} scenes
          {" · "}
          {wordCount} words
          {" · "}
          {elementLabels[kind]}
        </span>

        <span>
          {preferences.paperSize}
          {" · "}
          {preferences.fontSize} pt
          {" · "}
          {preferences.zoom}%
          {" · "}
          Unicode
        </span>
      </div>

      {popup && (
        <div
          className="screenplay-autocomplete"
          role="listbox"
          aria-label="Screenplay suggestions"

          style={{
            position: "fixed",
            top: popup.top,
            left: popup.left,
            zIndex: 800,
            minWidth: 240,
            maxWidth: 340,
            maxHeight: 320,
            overflowY: "auto",
            background: "#242428",
            color: "#ededf0",
            border: "1px solid #424248",
            borderRadius: 6,
            boxShadow: "0 8px 25px #0004",
          }}
        >
          <div
            className="to-suggestion-label"
            style={{
              fontSize: 10,
              letterSpacing: 1,
              padding: "10px 12px",
              opacity: 0.6,
            }}
          >
            SUGGESTIONS
          </div>

          {popup.items.map((item, index) => (
            <button
              key={`${item.value}-${index}`}
              role="option"

              aria-selected={
                popup.activeIndex === index
              }

              onMouseDown={(event) =>
                event.preventDefault()
              }

              onClick={() => {
                if (view.current) {
                  acceptSuggestion(
                    view.current,
                    item
                  );
                }
              }}

              className={[
                "to-suggestion-item",

                popup.activeIndex === index
                  ? "active"
                  : "",
              ].join(" ")}

              style={{
                width: "100%",
                display: "flex",
                flexDirection: "column",
                alignItems: "flex-start",
                padding: "9px 12px",
                border: "none",

                background:
                  popup.activeIndex === index
                    ? "#3b3b43"
                    : "transparent",

                color: "#ededf0",
                textAlign: "left",
                cursor: "pointer",
                gap: 3,
              }}
            >
              <span>{item.label}</span>

              <small
                style={{
                  opacity: 0.6,
                  fontSize: 10,
                }}
              >
                {item.category}
              </small>
            </button>
          ))}

          <div
            style={{
              padding: "8px 12px",
              borderTop: "1px solid #424248",
              fontSize: 10,
              opacity: 0.65,
            }}
          >
            ↑ ↓ Navigate · Enter Select · Esc Dismiss
          </div>
        </div>
      )}

      {showFind && ready && view.current && (
        <FindReplace
          view={view.current}

          onClose={() => {
            setShowFind(false);
            view.current?.focus();
          }}
        />
      )}

      {showSettings && (
        <EditorSettings
          preferences={preferences}
          onChange={setPreferences}

          onClose={() => {
            setShowSettings(false);
            view.current?.focus();
          }}
        />
      )}

      {showScenes && (
        <SceneManager
          scenes={liveScenes}
          selected={selected}
          onSelect={navigateToScene}
          onReorder={reorderScenes}

          onClose={() => {
            setShowScenes(false);
            view.current?.focus();
          }}
        />
      )}

      {showPreview && (
        <ScreenplayPreview
          scenes={liveScenes}
          preferences={preferences}

          onNavigate={navigateToPageText}

          onClose={() => {
            setShowPreview(false);
            view.current?.focus();
          }}
        />
      )}
    </div>
  );
}