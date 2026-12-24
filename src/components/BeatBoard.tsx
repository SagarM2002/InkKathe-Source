import { availableBeatTemplates } from "../utils/beatTemplates";
import { useState } from "react";

import {
  Plus,
  Trash2,
  Copy,
  LayoutGrid,
  List,
  ArrowUp,
  ArrowDown,
  Download,
  Search,
  GripVertical,
  Clock,
  CheckCircle2,
  X,
  Link2,
  FileText,
} from "lucide-react";

import type { Project } from "../model";

import {
  readCharacters,
  CHARACTER_KEY,
} from "./CharacterBible";

export const BEAT_BOARD_KEY = "beatBoard.v1";

type BeatStatus =
  | "Planned"
  | "Outlined"
  | "Written"
  | "Needs revision"
  | "Locked";

type Beat = {
  id: string;
  sectionId: string;
  title: string;
  heading: string;
  summary: string;
  purpose: string;
  conflict: string;
  emotionStart: string;
  emotionEnd: string;
  setup: string;
  payoff: string;
  notes: string;
  status: BeatStatus;
  color: string;
  duration: number;
  sceneId: string;
  characterIds: string[];
};

type Section = {
  id: string;
  name: string;
  description: string;
  color: string;
};

type Board = {
  version: number;
  sections: Section[];
  beats: Beat[];
};

interface Props {
  project: Project;

  value: string;

  onChange: (value: string) => void;

  onNavigateScene: (id: string) => void;

  onCreateScene: (
    heading: string,
    summary: string,
    beatId: string,
    boardValue: string
  ) => string;
}

const colors = [
  "#bda272",
  "#799abd",
  "#b77d89",
  "#7ea18a",
  "#a38dbb",
  "#bd8e6d",
  "#88909c",
];

const statuses: BeatStatus[] = [
  "Planned",
  "Outlined",
  "Written",
  "Needs revision",
  "Locked",
];

const statusColors: Record<
  BeatStatus,
  string
> = {
  Planned: "#92949e",
  Outlined: "#799abd",
  Written: "#7ea18a",
  "Needs revision": "#d0966e",
  Locked: "#bda272",
};

function uid() {
  return crypto.randomUUID();
}

function createSection(
  name: string,
  index: number
): Section {
  return {
    id: uid(),
    name,
    description: "",
    color: colors[index % colors.length],
  };
}

function createBeat(
  sectionId: string
): Beat {
  return {
    id: uid(),
    sectionId,
    title: "",
    heading: "",
    summary: "",
    purpose: "",
    conflict: "",
    emotionStart: "",
    emotionEnd: "",
    setup: "",
    payoff: "",
    notes: "",
    status: "Planned",
    color: colors[0],
    duration: 0,
    sceneId: "",
    characterIds: [],
  };
}

function readBoard(value: string): Board {
  try {
    const data = JSON.parse(value);

    if (
      !Array.isArray(data.sections) ||
      !Array.isArray(data.beats)
    ) {
      throw new Error("Invalid board");
    }

    return {
      version: 1,
      sections: data.sections,
      beats: data.beats.map((beat: Beat) => ({
        ...createBeat(beat.sectionId),
        ...beat,
        characterIds: Array.isArray(
          beat.characterIds
        )
          ? beat.characterIds
          : [],
      })),
    };
  } catch {
    return {
      version: 1,
      sections: [
        {
          id: "initial-section",
          name: "Sequence 01",
          description: "",
          color: colors[0],
        },
      ],
      beats: [],
    };
  }
}

export default function BeatBoard({
  project,
  value,
  onChange,
  onNavigateScene,
  onCreateScene,
}: Props) {
  const board = readBoard(value);
  const templates = availableBeatTemplates(project.kind);
  const [chosenTemplate, setChosenTemplate] = useState(templates[0]?.id || "free");
  function addTemplate() {
    const template = templates.find(t => t.id === chosenTemplate) || templates[0];
    if (!template) return;
    const section = createSection(template.name, board.sections.length);
    const beats = template.beats.map(([title, purpose]) => ({
      ...createBeat(section.id), title, purpose, color: section.color,
    }));
    save({...board, sections: [...board.sections, section], beats: [...board.beats, ...beats]});
    setSelectedId(beats[0]?.id || "");
  }

  const characters = readCharacters(
    project.notes?.[CHARACTER_KEY] || ""
  );

  const [view, setView] = useState<
    "board" | "list"
  >("board");

  const [selectedId, setSelectedId] =
    useState("");

  const [search, setSearch] =
    useState("");

  const [filter, setFilter] =
    useState("All");

  const [dragId, setDragId] =
    useState("");

  const [dropSection, setDropSection] =
    useState("");

  const selected = board.beats.find(
    (beat) => beat.id === selectedId
  );

  const orderedBeats = board.sections.flatMap(
    (section) =>
      board.beats.filter(
        (beat) => beat.sectionId === section.id
      )
  );

  const totalDuration = board.beats.reduce(
    (total, beat) =>
      total + (Number(beat.duration) || 0),
    0
  );

  const completed = board.beats.filter(
    (beat) =>
      beat.status === "Written" ||
      beat.status === "Locked"
  ).length;

  const progress = board.beats.length
    ? Math.round(
        (completed / board.beats.length) * 100
      )
    : 0;

  function save(next: Board) {
    onChange(JSON.stringify(next));
  }

  function patchBeat(
    id: string,
    changes: Partial<Beat>
  ) {
    save({
      ...board,
      beats: board.beats.map((beat) =>
        beat.id === id
          ? { ...beat, ...changes }
          : beat
      ),
    });
  }

  function patchSection(
    id: string,
    changes: Partial<Section>
  ) {
    save({
      ...board,
      sections: board.sections.map(
        (section) =>
          section.id === id
            ? { ...section, ...changes }
            : section
      ),
    });
  }

  function addSection() {
    const section = createSection(
      `Sequence ${String(
        board.sections.length + 1
      ).padStart(2, "0")}`,
      board.sections.length
    );

    save({
      ...board,
      sections: [
        ...board.sections,
        section,
      ],
    });
  }

  function addBeat(sectionId: string) {
    const beat = createBeat(sectionId);

    save({
      ...board,
      beats: [
        ...board.beats,
        beat,
      ],
    });

    setSelectedId(beat.id);
    setSearch("");
    setFilter("All");
  }

  function duplicateBeat(beat: Beat) {
    const copy: Beat = {
      ...beat,
      id: uid(),
      title: `${beat.title || "Untitled"} (Copy)`,
      sceneId: "",
      characterIds: [...beat.characterIds],
    };

    const beats = [...board.beats];

    const index = beats.findIndex(
      (item) => item.id === beat.id
    );

    beats.splice(index + 1, 0, copy);

    save({
      ...board,
      beats,
    });

    setSelectedId(copy.id);
  }

  function removeBeat(id: string) {
    if (
      !window.confirm(
        "Delete this beat? Its linked screenplay scene will remain unchanged."
      )
    ) {
      return;
    }

    save({
      ...board,
      beats: board.beats.filter(
        (beat) => beat.id !== id
      ),
    });

    if (selectedId === id) {
      setSelectedId("");
    }
  }

  function removeSection(id: string) {
    const section = board.sections.find(
      (item) => item.id === id
    );

    const count = board.beats.filter(
      (beat) => beat.sectionId === id
    ).length;

    if (
      !window.confirm(
        `Delete "${section?.name}" and its ${count} beat cards? Screenplay scenes will not be deleted.`
      )
    ) {
      return;
    }

    save({
      ...board,
      sections: board.sections.filter(
        (item) => item.id !== id
      ),
      beats: board.beats.filter(
        (beat) => beat.sectionId !== id
      ),
    });

    if (selected?.sectionId === id) {
      setSelectedId("");
    }
  }

  function moveSection(
    id: string,
    direction: number
  ) {
    const sections = [...board.sections];

    const index = sections.findIndex(
      (item) => item.id === id
    );

    const target = index + direction;

    if (
      index < 0 ||
      target < 0 ||
      target >= sections.length
    ) {
      return;
    }

    [
      sections[index],
      sections[target],
    ] = [
      sections[target],
      sections[index],
    ];

    save({
      ...board,
      sections,
    });
  }

  function moveBeat(
    id: string,
    direction: number
  ) {
    const beat = board.beats.find(
      (item) => item.id === id
    );

    if (!beat) return;

    const items = board.beats.filter(
      (item) =>
        item.sectionId === beat.sectionId
    );

    const index = items.findIndex(
      (item) => item.id === id
    );

    const target = index + direction;

    if (
      target < 0 ||
      target >= items.length
    ) {
      return;
    }

    const beats = [...board.beats];

    const first = beats.findIndex(
      (item) => item.id === id
    );

    const second = beats.findIndex(
      (item) =>
        item.id === items[target].id
    );

    [beats[first], beats[second]] = [
      beats[second],
      beats[first],
    ];

    save({
      ...board,
      beats,
    });
  }

  function dropBeat(
    sectionId: string,
    targetId?: string
  ) {
    if (!dragId || dragId === targetId) {
      setDragId("");
      setDropSection("");
      return;
    }

    const dragged = board.beats.find(
      (beat) => beat.id === dragId
    );

    if (!dragged) return;

    const beats = board.beats.filter(
      (beat) => beat.id !== dragId
    );

    const updated = {
      ...dragged,
      sectionId,
    };

    if (targetId) {
      const index = beats.findIndex(
        (beat) => beat.id === targetId
      );

      beats.splice(
        index < 0 ? beats.length : index,
        0,
        updated
      );
    } else {
      beats.push(updated);
    }

    save({
      ...board,
      beats,
    });

    setDragId("");
    setDropSection("");
  }

  function changeCharacter(
    characterId: string
  ) {
    if (!selected) return;

    const ids = selected.characterIds.includes(
      characterId
    )
      ? selected.characterIds.filter(
          (id) => id !== characterId
        )
      : [
          ...selected.characterIds,
          characterId,
        ];

    patchBeat(selected.id, {
      characterIds: ids,
    });
  }

  function createSceneFromBeat() {
    if (!selected) return;

    if (
      project.scenes.some(
        (scene) =>
          scene.id === selected.sceneId
      )
    ) {
      onNavigateScene(selected.sceneId);
      return;
    }

    if (
      !window.confirm(
        "Append this beat as a new screenplay scene? The screenplay editor's current undo history will be reset."
      )
    ) {
      return;
    }

    onCreateScene(
  selected.heading.trim().toUpperCase() ||
    selected.title.trim().toUpperCase() ||
    "INT. LOCATION - DAY",
  selected.summary,
  selected.id,
  JSON.stringify(board)
);
  }

  function exportBoard() {
    const content = [
      project.title.toUpperCase(),
      "BEAT SHEET",
      `${board.beats.length} beats`,
      `Estimated runtime: ${totalDuration} minutes`,
      "",
    ];

    let number = 0;

    board.sections.forEach((section) => {
      content.push(
        "",
        section.name.toUpperCase(),
        section.description,
        ""
      );

      board.beats
        .filter(
          (beat) =>
            beat.sectionId === section.id
        )
        .forEach((beat) => {
          number++;

          const names = characters
            .filter((character) =>
              beat.characterIds.includes(
                character.id
              )
            )
            .map((character) => character.name);

          content.push(
            `${String(number).padStart(
              2,
              "0"
            )}. ${beat.title || "Untitled beat"}`,
            beat.heading,
            `Status: ${beat.status}`,
            `Duration: ${beat.duration} min`,
            "",
            beat.summary,
            "",
            `Characters: ${names.join(", ")}`,
            `Purpose: ${beat.purpose}`,
            `Conflict: ${beat.conflict}`,
            `Emotional beginning: ${beat.emotionStart}`,
            `Emotional ending: ${beat.emotionEnd}`,
            `Setup: ${beat.setup}`,
            `Payoff: ${beat.payoff}`,
            `Notes: ${beat.notes}`,
            ""
          );
        });
    });

    const blob = new Blob(
      [content.join("\n")],
      {
        type: "text/plain;charset=utf-8",
      }
    );

    const url = URL.createObjectURL(blob);

    const link =
      document.createElement("a");

    link.href = url;

    link.download =
      `${project.title || "Project"} - Beat Sheet.txt`;

    link.click();

    setTimeout(
      () => URL.revokeObjectURL(url),
      1000
    );
  }

  function matches(beat: Beat) {
    const text = [
      beat.title,
      beat.heading,
      beat.summary,
      beat.purpose,
      beat.notes,
    ]
      .join(" ")
      .toLowerCase();

    return (
      text.includes(search.toLowerCase()) &&
      (
        filter === "All" ||
        beat.status === filter
      )
    );
  }

  const textFields: {
    key: keyof Beat;
    label: string;
    placeholder: string;
  }[] = [
    {
      key: "summary",
      label: "What happens?",
      placeholder:
        "Describe the events of this beat.",
    },
    {
      key: "purpose",
      label: "Narrative purpose",
      placeholder:
        "Why does this beat belong in the film?",
    },
    {
      key: "conflict",
      label: "Conflict and stakes",
      placeholder:
        "What does the character want? What prevents it?",
    },
    {
      key: "emotionStart",
      label: "Emotional beginning",
      placeholder:
        "How does the scene begin emotionally?",
    },
    {
      key: "emotionEnd",
      label: "Emotional ending",
      placeholder:
        "What changes by the end?",
    },
    {
      key: "setup",
      label: "Setup",
      placeholder:
        "What information or detail is planted?",
    },
    {
      key: "payoff",
      label: "Payoff",
      placeholder:
        "Which earlier setup is resolved?",
    },
    {
      key: "notes",
      label: "Writer's notes",
      placeholder:
        "Ideas, alternatives and observations.",
    },
  ];

  function renderCard(beat: Beat) {
    const number =
      orderedBeats.findIndex(
        (item) => item.id === beat.id
      ) + 1;

    const linked = project.scenes.some(
      (scene) => scene.id === beat.sceneId
    );

    return (
      <div
        key={beat.id}
        className={
          "bb-card " +
          (
            selectedId === beat.id
              ? "selected"
              : ""
          )
        }
        style={{
          borderTopColor: beat.color,
          opacity:
            dragId === beat.id ? 0.45 : 1,
        }}
        draggable
        onDragStart={(event) => {
          setDragId(beat.id);

          event.dataTransfer.effectAllowed =
            "move";

          event.dataTransfer.setData(
            "text/plain",
            beat.id
          );
        }}
        onDragEnd={() => {
          setDragId("");
          setDropSection("");
        }}
        onDragOver={(event) => {
          event.preventDefault();
          event.stopPropagation();
        }}
        onDrop={(event) => {
          event.preventDefault();
          event.stopPropagation();

          dropBeat(
            beat.sectionId,
            beat.id
          );
        }}
      >
        <div className="bb-card-top">
          <span className="bb-number">
            {String(number).padStart(2, "0")}
          </span>

          <span className="bb-card-icons">
            {linked && <Link2 size={13} />}
            <GripVertical size={15} />
          </span>
        </div>

        <button
          className="bb-card-content"
          onClick={() =>
            setSelectedId(beat.id)
          }
        >
          <strong>
            {beat.title || "Untitled beat"}
          </strong>

          {beat.heading && (
            <small className="bb-heading">
              {beat.heading}
            </small>
          )}

          <p>
            {beat.summary ||
              "Add a description..."}
          </p>
        </button>

        <div className="bb-card-footer">
          <span
            style={{
              color: statusColors[beat.status],
            }}
          >
            <i
              style={{
                background:
                  statusColors[beat.status],
              }}
            />

            {beat.status}
          </span>

          <span>
            <Clock size={12} />
            {beat.duration || 0}m
          </span>
        </div>

        <div className="bb-card-actions">
          <button
            title="Move up"
            onClick={() =>
              moveBeat(beat.id, -1)
            }
          >
            <ArrowUp size={13} />
          </button>

          <button
            title="Move down"
            onClick={() =>
              moveBeat(beat.id, 1)
            }
          >
            <ArrowDown size={13} />
          </button>

          <button
            title="Duplicate"
            onClick={() =>
              duplicateBeat(beat)
            }
          >
            <Copy size={13} />
          </button>

          <button
            title="Delete"
            onClick={() =>
              removeBeat(beat.id)
            }
          >
            <Trash2 size={13} />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="bb-root">
      <style>{`
        .bb-root {
          --bb-bg: #141518;
          --bb-panel: #191a1e;
          --bb-card: #232429;
          --bb-border: #32333b;
          --bb-text: #e6e6ea;
          --bb-muted: #9698a2;
          --bb-accent: #c8ae7e;

          display: flex;
          flex-direction: column;
          flex: 1;
          width: 100%;
          height: 100%;
          min-width: 0;
          min-height: 0;
          overflow: hidden;
          background: var(--bb-bg);
          color: var(--bb-text);
          text-align: left;
        }

        .bb-root * {
          box-sizing: border-box;
        }

        .bb-root button,
        .bb-root input,
        .bb-root textarea,
        .bb-root select {
          font-family: inherit;
        }

        .bb-header {
          padding: 26px 28px 18px;
          border-bottom: 1px solid var(--bb-border);
        }

        .bb-eyebrow {
          font-size: 10px;
          letter-spacing: 2px;
          color: var(--bb-muted);
          font-weight: 600;
        }

        .bb-header h1 {
          font-size: 28px;
          font-weight: 500;
          margin: 9px 0 6px;
          color: var(--bb-text);
        }

        .bb-header p {
          color: var(--bb-muted);
          font-size: 12px;
          margin: 0;
          line-height: 1.7;
        }

        .bb-header-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 14px;
        }

        .bb-actions {
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 8px;
        }

        .bb-button {
          background: var(--bb-card);
          color: var(--bb-text);
          border: 1px solid var(--bb-border);
          border-radius: 5px;
          padding: 9px 12px;
          font-size: 12px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 7px;
          cursor: pointer;
        }

        .bb-button:hover {
          border-color: var(--bb-accent);
        }

        .bb-primary {
          background: var(--bb-accent);
          color: #171717;
          border-color: var(--bb-accent);
        }

        .bb-active {
          border-color: #76664b;
          color: var(--bb-accent);
        }

        .bb-statistics {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 30px;
          margin-top: 24px;
        }

        .bb-stat small {
          display: block;
          color: var(--bb-muted);
          font-size: 11px;
          margin-bottom: 6px;
        }

        .bb-stat strong {
          font-size: 23px;
          font-weight: 400;
        }

        .bb-progress {
          width: 150px;
          height: 4px;
          border-radius: 5px;
          overflow: hidden;
          background: #36373d;
          margin-top: 8px;
        }

        .bb-progress > div {
          height: 100%;
          background: var(--bb-accent);
          transition: width 150ms ease;
        }

        .bb-toolbar {
          display: flex;
          flex-wrap: wrap;
          gap: 10px;
          align-items: center;
          padding: 13px 25px;
          border-bottom: 1px solid var(--bb-border);
        }

        .bb-search {
          display: flex;
          align-items: center;
          gap: 8px;
          background: var(--bb-panel);
          border: 1px solid var(--bb-border);
          color: var(--bb-muted);
          padding: 8px 10px;
          border-radius: 5px;
        }

        .bb-search input {
          width: 150px;
          background: transparent;
          outline: none;
          border: 0;
          color: var(--bb-text);
          font-size: 12px;
        }

        .bb-select {
          background: var(--bb-panel);
          color: var(--bb-text);
          border: 1px solid var(--bb-border);
          padding: 8px 11px;
          border-radius: 5px;
          font-size: 12px;
        }

        .bb-body {
          display: flex;
          flex: 1;
          min-height: 0;
          min-width: 0;
          overflow: hidden;
        }

        .bb-board {
          flex: 1;
          min-width: 0;
          min-height: 0;
          overflow: auto;
          display: flex;
          align-items: flex-start;
          gap: 16px;
          padding: 22px;
        }

        .bb-column {
          width: 272px;
          min-width: 272px;
          background: var(--bb-panel);
          border: 1px solid var(--bb-border);
          border-radius: 7px;
          padding: 13px;
          transition: border-color 150ms ease;
        }

        .bb-column.drop-target {
          border-color: var(--bb-accent);
        }

        .bb-column-header {
          border-left: 3px solid;
          padding-left: 10px;
          margin-bottom: 14px;
        }

        .bb-column-name {
          display: flex;
          align-items: center;
          gap: 6px;
        }

        .bb-column-name input {
          width: 100%;
          min-width: 0;
          border: 0;
          outline: 0;
          background: transparent;
          color: var(--bb-text);
          font-size: 14px;
          font-weight: 500;
        }

        .bb-column-description {
          display: block;
          background: transparent;
          border: 0;
          width: 100%;
          color: var(--bb-muted);
          outline: none;
          font-size: 11px;
          margin-top: 7px;
          padding: 0;
        }

        .bb-column-controls {
          display: flex;
          align-items: center;
          gap: 6px;
          margin-top: 10px;
        }

        .bb-column-controls button,
        .bb-card-actions button {
          background: transparent;
          color: var(--bb-muted);
          border: 0;
          cursor: pointer;
          padding: 3px;
          border-radius: 3px;
          display: inline-flex;
        }

        .bb-column-controls button:hover,
        .bb-card-actions button:hover {
          color: var(--bb-text);
          background: #35363d;
        }

        .bb-column-controls input[type=color] {
          width: 22px;
          height: 20px;
          padding: 0;
          border: 0;
          background: transparent;
          cursor: pointer;
        }

        .bb-count {
          font-size: 11px;
          color: var(--bb-muted);
          margin-left: auto;
        }

        .bb-card {
          background: var(--bb-card);
          border: 1px solid var(--bb-border);
          border-top: 3px solid;
          border-radius: 5px;
          margin-bottom: 11px;
          padding: 13px;
        }

        .bb-card.selected {
          box-shadow: 0 0 0 1px var(--bb-accent);
        }

        .bb-card-top {
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin-bottom: 10px;
        }

        .bb-number {
          font-family: monospace;
          color: var(--bb-muted);
          font-size: 12px;
        }

        .bb-card-icons {
          display: flex;
          gap: 7px;
          color: var(--bb-muted);
          align-items: center;
          cursor: grab;
        }

        .bb-card-content {
          display: block;
          width: 100%;
          text-align: left;
          background: transparent;
          padding: 0;
          color: inherit;
          border: 0;
          cursor: pointer;
        }

        .bb-card-content strong {
          font-weight: 500;
          display: block;
          font-size: 14px;
          line-height: 1.5;
          overflow-wrap: anywhere;
        }

        .bb-heading {
          display: block;
          font-size: 10px;
          letter-spacing: .4px;
          color: var(--bb-accent);
          margin-top: 6px;
        }

        .bb-card-content p {
          font-size: 12px;
          line-height: 1.7;
          color: var(--bb-muted);
          margin: 10px 0 15px;
          display: -webkit-box;
          -webkit-line-clamp: 4;
          -webkit-box-orient: vertical;
          overflow: hidden;
          white-space: pre-wrap;
          overflow-wrap: anywhere;
        }

        .bb-card-footer {
          display: flex;
          align-items: center;
          justify-content: space-between;
          font-size: 10px;
          color: var(--bb-muted);
        }

        .bb-card-footer span {
          display: inline-flex;
          align-items: center;
          gap: 5px;
        }

        .bb-card-footer i {
          display: inline-block;
          width: 6px;
          height: 6px;
          border-radius: 50%;
        }

        .bb-card-actions {
          display: flex;
          justify-content: flex-end;
          gap: 7px;
          margin-top: 10px;
          padding-top: 8px;
          border-top: 1px solid var(--bb-border);
        }

        .bb-add-card {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 7px;
          width: 100%;
          border: 1px dashed var(--bb-border);
          background: transparent;
          color: var(--bb-muted);
          border-radius: 5px;
          padding: 12px;
          font-size: 12px;
          cursor: pointer;
        }

        .bb-add-card:hover {
          border-color: var(--bb-accent);
          color: var(--bb-accent);
        }

        .bb-editor {
          width: 345px;
          min-width: 300px;
          flex-shrink: 0;
          display: flex;
          flex-direction: column;
          overflow: hidden;
          background: var(--bb-panel);
          border-left: 1px solid var(--bb-border);
        }

        .bb-editor-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 18px;
          border-bottom: 1px solid var(--bb-border);
        }

        .bb-editor-header h3 {
          margin: 0;
          font-size: 15px;
          font-weight: 500;
        }

        .bb-editor-scroll {
          padding: 18px;
          overflow-y: auto;
          min-height: 0;
          flex: 1;
        }

        .bb-field {
          display: flex;
          flex-direction: column;
          gap: 8px;
          margin-bottom: 18px;
        }

        .bb-field > span {
          font-size: 11px;
          color: #bdbec5;
        }

        .bb-field input,
        .bb-field textarea,
        .bb-field select {
          width: 100%;
          min-width: 0;
          outline: none;
          border: 1px solid var(--bb-border);
          border-radius: 5px;
          background: var(--bb-bg);
          color: var(--bb-text);
          padding: 10px;
          font-size: 13px;
          line-height: 1.6;
        }

        .bb-field input:focus,
        .bb-field textarea:focus,
        .bb-field select:focus {
          border-color: var(--bb-accent);
        }

        .bb-field textarea {
          min-height: 100px;
          resize: vertical;
        }

        .bb-field textarea::placeholder,
        .bb-field input::placeholder {
          color: #727480;
        }

        .bb-colors {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
        }

        .bb-color {
          width: 23px;
          height: 23px;
          border: 2px solid transparent;
          border-radius: 50%;
          cursor: pointer;
        }

        .bb-color.active {
          border-color: white;
        }

        .bb-character-list {
          display: flex;
          flex-wrap: wrap;
          gap: 7px;
        }

        .bb-character-chip {
          font-size: 11px;
          border-radius: 4px;
          border: 1px solid var(--bb-border);
          color: var(--bb-muted);
          background: transparent;
          padding: 7px 10px;
          cursor: pointer;
        }

        .bb-character-chip.active {
          color: var(--bb-accent);
          background: #302d27;
          border-color: #62553e;
        }

        .bb-editor-divider {
          margin: 22px 0;
          border: 0;
          border-top: 1px solid var(--bb-border);
        }

        .bb-list {
          flex: 1;
          min-width: 0;
          overflow: auto;
          padding: 24px;
        }

        .bb-list-group {
          margin-bottom: 26px;
        }

        .bb-list-group h3 {
          font-size: 15px;
          font-weight: 500;
          padding-bottom: 10px;
          border-bottom: 1px solid var(--bb-border);
        }

        .bb-list .bb-card {
          margin-bottom: 9px;
        }

        .bb-empty {
          color: var(--bb-muted);
          font-size: 12px;
          padding: 24px 5px;
          text-align: center;
          line-height: 1.8;
        }

        .bb-help {
          font-size: 11px;
          line-height: 1.7;
          color: var(--bb-muted);
        }

        .bb-scene-actions {
          display: flex;
          flex-direction: column;
          gap: 8px;
          margin-bottom: 16px;
        }

        @media (max-width: 900px) {
          .bb-header {
            padding: 18px;
          }

          .bb-statistics {
            gap: 18px;
          }

          .bb-editor {
            width: 300px;
            min-width: 260px;
          }
        }

        @media (max-width: 650px) {
          .bb-body {
            flex-direction: column;
            overflow: auto;
          }

          .bb-board,
          .bb-list {
            flex: none;
          }

          .bb-editor {
            width: 100%;
            min-width: 0;
            min-height: 400px;
            border-left: 0;
            border-top: 1px solid var(--bb-border);
          }
        }
      `}</style>

      {/* HEADER */}

      <header className="bb-header">
        <div className="bb-header-row">
          <div>
            <div className="bb-eyebrow">
              STORY STRUCTURE
            </div>

            <h1>Beat Board</h1>

            <p>
              Build the film before
              writing the screenplay.
            </p>
          </div>

          <div className="bb-actions">
            <select aria-label="Beat template" value={chosenTemplate} onChange={e=>setChosenTemplate(e.target.value)} className="bb-button">
              {templates.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
            <button className="bb-button" onClick={addTemplate} title="Append a template without replacing existing beats">Add template</button>
            <button
              className="bb-button"
              onClick={exportBoard}
            >
              <Download size={15} />
              Export
            </button>

            <button
              className="bb-button bb-primary"
              onClick={addSection}
            >
              <Plus size={16} />
              Add section
            </button>
          </div>
        </div>

        <div className="bb-statistics">
          <div className="bb-stat">
            <small>Total beats</small>
            <strong>
              {board.beats.length}
            </strong>
          </div>

          <div className="bb-stat">
            <small>Sections</small>
            <strong>
              {board.sections.length}
            </strong>
          </div>

          <div className="bb-stat">
            <small>Estimated runtime</small>
            <strong>
              {Number(
                totalDuration.toFixed(1)
              )} min
            </strong>
          </div>

          <div className="bb-stat">
            <small>Writing progress</small>

            <strong>
              {progress}%
            </strong>

            <div className="bb-progress">
              <div
                style={{
                  width: `${progress}%`,
                }}
              />
            </div>
          </div>
        </div>
      </header>

      {/* TOOLBAR */}

      <div className="bb-toolbar">
        <button
          className={
            "bb-button " +
            (
              view === "board"
                ? "bb-active"
                : ""
            )
          }
          onClick={() =>
            setView("board")
          }
        >
          <LayoutGrid size={15} />
          Board
        </button>

        <button
          className={
            "bb-button " +
            (
              view === "list"
                ? "bb-active"
                : ""
            )
          }
          onClick={() =>
            setView("list")
          }
        >
          <List size={15} />
          List
        </button>

        <div className="bb-search">
          <Search size={14} />

          <input
            value={search}
            placeholder="Find beats..."
            onChange={(event) =>
              setSearch(
                event.target.value
              )
            }
          />
        </div>

        <select
          className="bb-select"
          value={filter}
          onChange={(event) =>
            setFilter(event.target.value)
          }
        >
          <option value="All">
            All statuses
          </option>

          {statuses.map((status) => (
            <option key={status}>
              {status}
            </option>
          ))}
        </select>
      </div>

      <div className="bb-body">

        {/* BOARD VIEW */}

        {view === "board" ? (
          <div className="bb-board">
            {board.sections.map(
              (section) => {
                const items =
                  board.beats.filter(
                    (beat) =>
                      beat.sectionId ===
                      section.id
                  );

                return (
                  <div
                    className={
                      "bb-column " +
                      (
                        dropSection === section.id
                          ? "drop-target"
                          : ""
                      )
                    }
                    key={section.id}
                    onDragOver={(event) => {
                      event.preventDefault();

                      setDropSection(
                        section.id
                      );
                    }}
                    onDrop={(event) => {
                      event.preventDefault();

                      dropBeat(section.id);
                    }}
                  >
                    <div
                      className="bb-column-header"
                      style={{
                        borderColor:
                          section.color,
                      }}
                    >
                      <div className="bb-column-name">
                        <input
                          aria-label="Section name"
                          value={section.name}
                          onChange={(event) =>
                            patchSection(
                              section.id,
                              {
                                name:
                                  event.target.value,
                              }
                            )
                          }
                        />
                      </div>

                      <input
                        className="bb-column-description"
                        value={
                          section.description
                        }
                        placeholder="Section description"
                        onChange={(event) =>
                          patchSection(
                            section.id,
                            {
                              description:
                                event.target.value,
                            }
                          )
                        }
                      />

                      <div className="bb-column-controls">
                        <input
                          type="color"
                          aria-label="Section color"
                          value={section.color}
                          onChange={(event) =>
                            patchSection(
                              section.id,
                              {
                                color:
                                  event.target.value,
                              }
                            )
                          }
                        />

                        <button
                          title="Move section left"
                          onClick={() =>
                            moveSection(
                              section.id,
                              -1
                            )
                          }
                        >
                          <ArrowUp size={13} />
                        </button>

                        <button
                          title="Move section right"
                          onClick={() =>
                            moveSection(
                              section.id,
                              1
                            )
                          }
                        >
                          <ArrowDown size={13} />
                        </button>

                        <button
                          title="Delete section"
                          onClick={() =>
                            removeSection(
                              section.id
                            )
                          }
                        >
                          <Trash2 size={13} />
                        </button>

                        <span className="bb-count">
                          {items.length} beats
                        </span>
                      </div>
                    </div>

                    {items
                      .filter(matches)
                      .map(renderCard)}

                    <button
                      className="bb-add-card"
                      onClick={() =>
                        addBeat(section.id)
                      }
                    >
                      <Plus size={15} />
                      Add beat
                    </button>
                  </div>
                );
              }
            )}

            <div
              style={{
                minWidth: 180,
              }}
            >
              <button
                className="bb-add-card"
                onClick={addSection}
              >
                <Plus size={16} />
                Add section
              </button>
            </div>
          </div>
        ) : (

          /* LIST VIEW */

          <div className="bb-list">
            {board.sections.map(
              (section) => (
                <div
                  className="bb-list-group"
                  key={section.id}
                >
                  <h3
                    style={{
                      color: section.color,
                    }}
                  >
                    {section.name}
                  </h3>

                  {board.beats
                    .filter(
                      (beat) =>
                        beat.sectionId ===
                          section.id &&
                        matches(beat)
                    )
                    .map(renderCard)}

                  <button
                    className="bb-add-card"
                    onClick={() =>
                      addBeat(section.id)
                    }
                  >
                    <Plus size={15} />
                    Add beat
                  </button>
                </div>
              )
            )}
          </div>
        )}

        {/* BEAT INSPECTOR */}

        {selected && (
          <aside className="bb-editor">
            <div className="bb-editor-header">
              <h3>Beat details</h3>

              <button
                className="bb-button"
                onClick={() =>
                  setSelectedId("")
                }
                title="Close details"
              >
                <X size={15} />
              </button>
            </div>

            <div className="bb-editor-scroll">
              <label className="bb-field">
                <span>Beat title</span>

                <input
                  value={selected.title}
                  placeholder="Untitled beat"
                  onChange={(event) =>
                    patchBeat(selected.id, {
                      title: event.target.value,
                    })
                  }
                />
              </label>

              <label className="bb-field">
                <span>Scene heading</span>

                <input
                  value={selected.heading}
                  placeholder="INT. APARTMENT - NIGHT"
                  onChange={(event) =>
                    patchBeat(selected.id, {
                      heading:
                        event.target.value,
                    })
                  }
                />
              </label>

              <label className="bb-field">
                <span>Section</span>

                <select
                  value={selected.sectionId}
                  onChange={(event) =>
                    patchBeat(selected.id, {
                      sectionId:
                        event.target.value,
                    })
                  }
                >
                  {board.sections.map(
                    (section) => (
                      <option
                        key={section.id}
                        value={section.id}
                      >
                        {section.name}
                      </option>
                    )
                  )}
                </select>
              </label>

              <label className="bb-field">
                <span>Writing status</span>

                <select
                  value={selected.status}
                  onChange={(event) =>
                    patchBeat(selected.id, {
                      status:
                        event.target.value as BeatStatus,
                    })
                  }
                >
                  {statuses.map((status) => (
                    <option key={status}>
                      {status}
                    </option>
                  ))}
                </select>
              </label>

              <label className="bb-field">
                <span>
                  Estimated duration (minutes)
                </span>

                <input
                  type="number"
                  min="0"
                  max="1000"
                  step="0.5"
                  value={selected.duration}
                  onChange={(event) =>
                    patchBeat(selected.id, {
                      duration: Math.max(
                        0,
                        Math.min(
                          1000,
                          Number(
                            event.target.value
                          ) || 0
                        )
                      ),
                    })
                  }
                />
              </label>

              <div className="bb-field">
                <span>Card color</span>

                <div className="bb-colors">
                  {colors.map((color) => (
                    <button
                      key={color}
                      aria-label={
                        "Select color " + color
                      }
                      aria-pressed={
                        selected.color === color
                      }
                      className={
                        "bb-color " +
                        (
                          selected.color === color
                            ? "active"
                            : ""
                        )
                      }
                      style={{
                        background: color,
                      }}
                      onClick={() =>
                        patchBeat(
                          selected.id,
                          { color }
                        )
                      }
                    />
                  ))}
                </div>
              </div>

              <div className="bb-field">
                <span>
                  Characters in this beat
                </span>

                <div className="bb-character-list">
                  {characters.map(
                    (character) => (
                      <button
                        key={character.id}
                        className={
                          "bb-character-chip " +
                          (
                            selected.characterIds.includes(
                              character.id
                            )
                              ? "active"
                              : ""
                          )
                        }
                        onClick={() =>
                          changeCharacter(
                            character.id
                          )
                        }
                      >
                        {character.name ||
                          "Unnamed"}

                        {selected.characterIds.includes(
                          character.id
                        ) && (
                          <CheckCircle2
                            size={11}
                            style={{
                              marginLeft: 5,
                            }}
                          />
                        )}
                      </button>
                    )
                  )}
                </div>

                {!characters.length && (
                  <div className="bb-help">
                    Create characters in
                    Character Bible first.
                  </div>
                )}
              </div>

              <hr className="bb-editor-divider" />

              {textFields.map((field) => (
                <label
                  className="bb-field"
                  key={field.key}
                >
                  <span>{field.label}</span>

                  <textarea
                    value={String(
                      selected[field.key] || ""
                    )}
                    placeholder={
                      field.placeholder
                    }
                    onChange={(event) =>
                      patchBeat(
                        selected.id,
                        {
                          [field.key]:
                            event.target.value,
                        }
                      )
                    }
                  />
                </label>
              ))}

              <hr className="bb-editor-divider" />

              <div className="bb-eyebrow">
                SCREENPLAY CONNECTION
              </div>

              <br />

              <label className="bb-field">
                <span>Linked scene</span>

                <select
                  value={selected.sceneId}
                  onChange={(event) =>
                    patchBeat(selected.id, {
                      sceneId:
                        event.target.value,
                    })
                  }
                >
                  <option value="">
                    Not linked
                  </option>

                  {project.scenes.map(
                    (scene, index) => (
                      <option
                        key={scene.id}
                        value={scene.id}
                      >
                        {index + 1}.{" "}
                        {scene.heading ||
                          "Untitled scene"}
                      </option>
                    )
                  )}
                </select>
              </label>

              <div className="bb-scene-actions">
                {project.scenes.some(
                  (scene) =>
                    scene.id === selected.sceneId
                ) ? (
                  <button
                    className="bb-button bb-primary"
                    onClick={() =>
                      onNavigateScene(
                        selected.sceneId
                      )
                    }
                  >
                    <FileText size={15} />
                    Open screenplay scene
                  </button>
                ) : (
                  <button
                    className="bb-button bb-primary"
                    onClick={
                      createSceneFromBeat
                    }
                  >
                    <Plus size={15} />
                    Create screenplay scene
                  </button>
                )}
              </div>

              <p className="bb-help">
                Creating a scene appends its
                heading and beat description
                to the screenplay. Dragging
                beat cards does not reorder
                existing screenplay scenes.
              </p>

              <hr className="bb-editor-divider" />

              <div className="bb-actions">
                <button
                  className="bb-button"
                  onClick={() =>
                    duplicateBeat(selected)
                  }
                >
                  <Copy size={14} />
                  Duplicate
                </button>

                <button
                  className="bb-button"
                  style={{
                    color: "#e38b8b",
                  }}
                  onClick={() =>
                    removeBeat(selected.id)
                  }
                >
                  <Trash2 size={14} />
                  Delete
                </button>
              </div>
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}