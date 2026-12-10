import { useState } from "react";

import {
  Eye,
  Camera,
  Palette,
  Users,
  Music,
  Clapperboard,
  ListVideo,
  Layers,
  BookOpen,
  NotebookPen,
  Plus,
  Trash2,
  Download,
  ArrowUp,
  ArrowDown,
  FileText,
} from "lucide-react";

import type { Project } from "../model";

import {
  CHARACTER_KEY,
  readCharacters,
} from "./CharacterBible";

export const DIRECTOR_KEY =
  "directorNotebook.v1";

type Shot = {
  id: string;
  description: string;
  size: string;
  angle: string;
  movement: string;
  lens: string;
  duration: string;
  audio: string;
  notes: string;
  status: string;
};

type Reference = {
  id: string;
  title: string;
  category: string;
  source: string;
  notes: string;
};

type Decision = {
  id: string;
  title: string;
  department: string;
  date: string;
  decision: string;
  reason: string;
  status: string;
};

type SceneDirection = {
  purpose: string;
  performance: string;
  blocking: string;
  cinematography: string;
  lighting: string;
  productionDesign: string;
  sound: string;
  editing: string;
  emotionalContinuity: string;
  physicalContinuity: string;
  wardrobe: string;
  props: string;
  notes: string;
  shots: Shot[];
};

type Notebook = {
  version: number;
  vision: Record<string, string>;
  visual: Record<string, string>;
  sound: Record<string, string>;
  palette: {
    id: string;
    name: string;
    color: string;
    notes: string;
  }[];
  performances: Record<string, string>;
  scenes: Record<string, SceneDirection>;
  references: Reference[];
  decisions: Decision[];
};

interface Props {
  project: Project;
  value: string;
  legacyNotes?: string;
  onChange: (value: string) => void;
  onNavigateScene: (id: string) => void;
}

const modules = [
  { name: "Director's vision", icon: Eye },
  { name: "Visual language", icon: Camera },
  { name: "Colour palette", icon: Palette },
  { name: "Performance", icon: Users },
  { name: "Music & sound", icon: Music },
  { name: "Scene direction", icon: Clapperboard },
  { name: "Shot list", icon: ListVideo },
  { name: "Continuity", icon: Layers },
  { name: "References", icon: BookOpen },
  { name: "Creative decisions", icon: NotebookPen },
];

const shotSizes = [
  "Extreme wide shot",
  "Wide shot",
  "Full shot",
  "Medium wide shot",
  "Medium shot",
  "Medium close-up",
  "Close-up",
  "Extreme close-up",
  "Insert",
  "Two shot",
  "Over the shoulder",
  "POV",
];

const angles = [
  "Eye level",
  "High angle",
  "Low angle",
  "Top angle",
  "Dutch angle",
  "Ground level",
];

const movements = [
  "Static",
  "Pan",
  "Tilt",
  "Dolly in",
  "Dolly out",
  "Tracking",
  "Handheld",
  "Gimbal",
  "Crane",
  "Zoom",
  "Rack focus",
  "Custom",
];

const departments = [
  "Direction",
  "Writing",
  "Cinematography",
  "Art direction",
  "Costume",
  "Makeup",
  "Editing",
  "Music",
  "Sound design",
  "Production",
  "Other",
];

function uid() {
  return crypto.randomUUID();
}

function emptyScene(): SceneDirection {
  return {
    purpose: "",
    performance: "",
    blocking: "",
    cinematography: "",
    lighting: "",
    productionDesign: "",
    sound: "",
    editing: "",
    emotionalContinuity: "",
    physicalContinuity: "",
    wardrobe: "",
    props: "",
    notes: "",
    shots: [],
  };
}

function emptyNotebook(
  legacyNotes = ""
): Notebook {
  return {
    version: 1,
    vision: {
      statement: legacyNotes,
    },
    visual: {},
    sound: {},
    palette: [],
    performances: {},
    scenes: {},
    references: [],
    decisions: [],
  };
}

function readNotebook(
  value: string,
  legacyNotes = ""
): Notebook {
  try {
    const data = JSON.parse(value);

    if (
      !data ||
      typeof data !== "object" ||
      Array.isArray(data)
    ) {
      return emptyNotebook(legacyNotes);
    }

    return {
      ...emptyNotebook(legacyNotes),
      ...data,
      vision: data.vision || {},
      visual: data.visual || {},
      sound: data.sound || {},
      performances: data.performances || {},
      scenes: data.scenes || {},
      palette: Array.isArray(data.palette)
        ? data.palette
        : [],
      references: Array.isArray(data.references)
        ? data.references
        : [],
      decisions: Array.isArray(data.decisions)
        ? data.decisions
        : [],
    };
  } catch {
    return emptyNotebook(legacyNotes);
  }
}

function newShot(): Shot {
  return {
    id: uid(),
    description: "",
    size: "Medium shot",
    angle: "Eye level",
    movement: "Static",
    lens: "",
    duration: "",
    audio: "",
    notes: "",
    status: "Planned",
  };
}

type FieldProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  multiline?: boolean;
  options?: string[];
};

function Field({
  label,
  value,
  onChange,
  placeholder = "",
  multiline = true,
  options,
}: FieldProps) {
  return (
    <label className="dn-field">
      <span>{label}</span>

      {options ? (
        <select
          value={value}
          onChange={(e) =>
            onChange(e.target.value)
          }
        >
          {options.map((option) => (
            <option key={option}>
              {option}
            </option>
          ))}
        </select>
      ) : multiline ? (
        <textarea
          value={value}
          placeholder={placeholder}
          onChange={(e) =>
            onChange(e.target.value)
          }
        />
      ) : (
        <input
          value={value}
          placeholder={placeholder}
          onChange={(e) =>
            onChange(e.target.value)
          }
        />
      )}
    </label>
  );
}

export default function DirectorNotebook({
  project,
  value,
  legacyNotes = "",
  onChange,
  onNavigateScene,
}: Props) {
  const notebook = readNotebook(
    value,
    legacyNotes
  );

  const characters = readCharacters(
    project.notes?.[CHARACTER_KEY] || ""
  );

  const [tab, setTab] =
    useState("Director's vision");

  const [sceneId, setSceneId] =
    useState(project.scenes[0]?.id || "");

  const [characterId, setCharacterId] =
    useState(characters[0]?.id || "");

  const activeScene =
    project.scenes.find(
      (scene) => scene.id === sceneId
    ) || project.scenes[0];

  const activeCharacter =
    characters.find(
      (character) =>
        character.id === characterId
    ) || characters[0];

  const sceneNumber =
    project.scenes.findIndex(
      (scene) =>
        scene.id === activeScene?.id
    ) + 1;

  const sceneData: SceneDirection = {
    ...emptyScene(),
    ...notebook.scenes[
      activeScene?.id || ""
    ],
  };

  function save(next: Notebook) {
    onChange(JSON.stringify(next));
  }

  function patchGroup(
    group: "vision" | "visual" | "sound",
    key: string,
    text: string
  ) {
    save({
      ...notebook,
      [group]: {
        ...notebook[group],
        [key]: text,
      },
    });
  }

  function patchScene(
    changes: Partial<SceneDirection>
  ) {
    if (!activeScene) return;

    save({
      ...notebook,
      scenes: {
        ...notebook.scenes,
        [activeScene.id]: {
          ...sceneData,
          ...changes,
        },
      },
    });
  }

  function addShot() {
    patchScene({
      shots: [
        ...sceneData.shots,
        newShot(),
      ],
    });
  }

  function patchShot(
    id: string,
    changes: Partial<Shot>
  ) {
    patchScene({
      shots: sceneData.shots.map(
        (shot) =>
          shot.id === id
            ? { ...shot, ...changes }
            : shot
      ),
    });
  }

  function removeShot(id: string) {
    if (!window.confirm("Delete this shot?")) {
      return;
    }

    patchScene({
      shots: sceneData.shots.filter(
        (shot) => shot.id !== id
      ),
    });
  }

  function moveShot(
    id: string,
    direction: number
  ) {
    const shots = [...sceneData.shots];

    const index = shots.findIndex(
      (shot) => shot.id === id
    );

    const target = index + direction;

    if (
      index < 0 ||
      target < 0 ||
      target >= shots.length
    ) {
      return;
    }

    [
      shots[index],
      shots[target],
    ] = [
      shots[target],
      shots[index],
    ];

    patchScene({ shots });
  }

  function addColor() {
    save({
      ...notebook,
      palette: [
        ...notebook.palette,
        {
          id: uid(),
          name: "",
          color: "#a89578",
          notes: "",
        },
      ],
    });
  }

  function patchColor(
    id: string,
    changes: Partial<
      Notebook["palette"][number]
    >
  ) {
    save({
      ...notebook,
      palette: notebook.palette.map(
        (item) =>
          item.id === id
            ? { ...item, ...changes }
            : item
      ),
    });
  }

  function addReference() {
    save({
      ...notebook,
      references: [
        ...notebook.references,
        {
          id: uid(),
          title: "",
          category: "Film",
          source: "",
          notes: "",
        },
      ],
    });
  }

  function patchReference(
    id: string,
    changes: Partial<Reference>
  ) {
    save({
      ...notebook,
      references:
        notebook.references.map(
          (item) =>
            item.id === id
              ? { ...item, ...changes }
              : item
        ),
    });
  }

  function addDecision() {
    save({
      ...notebook,
      decisions: [
        ...notebook.decisions,
        {
          id: uid(),
          title: "",
          department: "Direction",
          date:
            new Date().toLocaleDateString(
              "en-CA"
            ),
          decision: "",
          reason: "",
          status: "Proposed",
        },
      ],
    });
  }

  function patchDecision(
    id: string,
    changes: Partial<Decision>
  ) {
    save({
      ...notebook,
      decisions: notebook.decisions.map(
        (item) =>
          item.id === id
            ? { ...item, ...changes }
            : item
      ),
    });
  }

  function exportNotebook() {
    const output: string[] = [
      project.title.toUpperCase(),
      "DIRECTOR'S NOTEBOOK",
      "",
    ];

    function addRecord(
      title: string,
      record: Record<string, unknown>
    ) {
      output.push("", title, "");

      Object.entries(record).forEach(
        ([key, text]) => {
          if (
            typeof text === "string" &&
            text.trim()
          ) {
            output.push(
              key
                .replace(
                  /([A-Z])/g,
                  " $1"
                )
                .toUpperCase(),
              text,
              ""
            );
          }
        }
      );
    }

    addRecord(
      "DIRECTOR'S VISION",
      notebook.vision
    );

    addRecord(
      "VISUAL LANGUAGE",
      notebook.visual
    );

    addRecord(
      "MUSIC AND SOUND",
      notebook.sound
    );

    output.push("", "COLOUR PALETTE");

    notebook.palette.forEach((item) => {
      output.push(
        `${item.name || "Colour"}: ${item.color}`,
        item.notes,
        ""
      );
    });

    output.push("", "PERFORMANCE NOTES");

    Object.entries(
      notebook.performances
    ).forEach(([id, text]) => {
      const character = characters.find(
        (item) => item.id === id
      );

      output.push(
        character?.name ||
          "Unlinked character",
        text,
        ""
      );
    });

    output.push("", "SCENE DIRECTION");

    Object.entries(
      notebook.scenes
    ).forEach(([id, data]) => {
      const index =
        project.scenes.findIndex(
          (scene) => scene.id === id
        );

      const heading =
        index >= 0
          ? `${index + 1}. ${project.scenes[index].heading}`
          : "Unlinked scene";

      addRecord(heading, data);

      data.shots.forEach(
        (shot, shotIndex) => {
          addRecord(
            `SHOT ${shotIndex + 1}`,
            {
              description: shot.description,
              size: shot.size,
              angle: shot.angle,
              movement: shot.movement,
              lens: shot.lens,
              duration: shot.duration,
              audio: shot.audio,
              notes: shot.notes,
              status: shot.status,
            }
          );
        }
      );
    });

    output.push("", "REFERENCES");

    notebook.references.forEach(
      (reference) => {
        addRecord(
          reference.title ||
            "Untitled reference",
          {
            category: reference.category,
            source: reference.source,
            notes: reference.notes,
          }
        );
      }
    );

    output.push("", "CREATIVE DECISIONS");

    notebook.decisions.forEach(
      (decision) => {
        addRecord(
          decision.title ||
            "Untitled decision",
          {
            department: decision.department,
            date: decision.date,
            decision: decision.decision,
            reason: decision.reason,
            status: decision.status,
          }
        );
      }
    );

    const blob = new Blob(
      [output.join("\n")],
      {
        type: "text/plain;charset=utf-8",
      }
    );

    const url = URL.createObjectURL(blob);

    const link =
      document.createElement("a");

    link.href = url;

    link.download =
      `${project.title || "Project"} - Director Notebook.txt`;

    link.click();

    setTimeout(
      () => URL.revokeObjectURL(url),
      1000
    );
  }

  function groupField(
    group: "vision" | "visual" | "sound",
    key: string,
    label: string,
    placeholder = "",
    multiline = true
  ) {
    return (
      <Field
        key={key}
        label={label}
        value={notebook[group][key] || ""}
        placeholder={placeholder}
        multiline={multiline}
        onChange={(text) =>
          patchGroup(group, key, text)
        }
      />
    );
  }

  function sceneField(
    key: Exclude<
      keyof SceneDirection,
      "shots"
    >,
    label: string,
    placeholder = ""
  ) {
    return (
      <Field
        key={key}
        label={label}
        value={sceneData[key]}
        placeholder={placeholder}
        onChange={(text) =>
          patchScene({
            [key]: text,
          })
        }
      />
    );
  }

  const totalShots = Object.values(
    notebook.scenes
  ).reduce(
    (total, scene) =>
      total + scene.shots.length,
    0
  );

  const plannedSeconds =
    sceneData.shots.reduce(
      (total, shot) =>
        total +
        Math.max(
          0,
          Number(shot.duration) || 0
        ),
      0
    );

  const isSceneModule = [
    "Scene direction",
    "Shot list",
    "Continuity",
  ].includes(tab);

  return (
    <div className="dn-root">
      <style>{`
        .dn-root {
          --dn-bg: #141518;
          --dn-panel: #191a1e;
          --dn-card: #232429;
          --dn-border: #32333b;
          --dn-muted: #9597a1;
          --dn-text: #e7e7eb;
          --dn-accent: #c8ae7e;

          height: 100%;
          width: 100%;
          flex: 1;
          min-width: 0;
          min-height: 0;
          display: flex;
          flex-direction: column;
          background: var(--dn-bg);
          color: var(--dn-text);
          overflow: hidden;
          text-align: left;
        }

        .dn-root * {
          box-sizing: border-box;
        }

        .dn-root input,
        .dn-root textarea,
        .dn-root select,
        .dn-root button {
          font-family: inherit;
        }

        .dn-header {
          padding: 25px 28px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          flex-wrap: wrap;
          gap: 16px;
          border-bottom: 1px solid var(--dn-border);
        }

        .dn-eyebrow {
          font-size: 10px;
          font-weight: 600;
          letter-spacing: 1.8px;
          color: var(--dn-muted);
          text-transform: uppercase;
        }

        .dn-header h1 {
          font-size: 27px;
          font-weight: 500;
          margin: 9px 0 0;
          color: var(--dn-text);
        }

        .dn-button {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 7px;
          padding: 9px 12px;
          border: 1px solid var(--dn-border);
          background: var(--dn-card);
          color: var(--dn-text);
          border-radius: 5px;
          font-size: 12px;
          cursor: pointer;
        }

        .dn-button:hover {
          border-color: var(--dn-accent);
        }

        .dn-button:disabled {
          opacity: .35;
          cursor: not-allowed;
        }

        .dn-primary {
          background: var(--dn-accent);
          border-color: var(--dn-accent);
          color: #171717;
        }

        .dn-danger {
          color: #df9393;
        }

        .dn-body {
          display: flex;
          flex: 1;
          min-height: 0;
          min-width: 0;
          overflow: hidden;
        }

        .dn-sidebar {
          width: 215px;
          flex-shrink: 0;
          background: var(--dn-panel);
          border-right: 1px solid var(--dn-border);
          padding: 15px 10px;
          overflow-y: auto;
        }

        .dn-nav {
          width: 100%;
          display: flex;
          align-items: center;
          gap: 11px;
          padding: 12px 11px;
          margin-bottom: 4px;
          font-size: 12px;
          text-align: left;
          background: transparent;
          border: 1px solid transparent;
          border-radius: 5px;
          color: var(--dn-muted);
          cursor: pointer;
        }

        .dn-nav.active {
          color: var(--dn-accent);
          background: #2c2924;
          border-color: #4a4133;
        }

        .dn-nav:hover {
          background: var(--dn-card);
        }

        .dn-sidebar-stat {
          margin-top: 26px;
          padding: 15px 10px;
          border-top: 1px solid var(--dn-border);
        }

        .dn-sidebar-stat p {
          color: var(--dn-muted);
          font-size: 12px;
          line-height: 1.9;
        }

        .dn-main {
          flex: 1;
          min-width: 0;
          min-height: 0;
          overflow-y: auto;
        }

        .dn-content {
          padding: 30px;
          max-width: 1100px;
          margin: 0 auto;
        }

        .dn-content h2 {
          font-size: 24px;
          font-weight: 500;
          margin: 10px 0 8px;
          color: var(--dn-text);
        }

        .dn-content h3 {
          font-weight: 500;
          font-size: 15px;
          margin: 0;
        }

        .dn-description {
          font-size: 13px;
          line-height: 1.8;
          color: var(--dn-muted);
          margin: 0 0 25px;
        }

        .dn-grid {
          display: grid;
          grid-template-columns:
            repeat(2, minmax(0, 1fr));
          gap: 17px;
        }

        .dn-field {
          display: flex;
          flex-direction: column;
          gap: 9px;
          margin-bottom: 19px;
          min-width: 0;
        }

        .dn-field > span {
          font-size: 12px;
          color: #c0c1c9;
          font-weight: 500;
        }

        .dn-field input,
        .dn-field select,
        .dn-field textarea {
          width: 100%;
          min-width: 0;
          background: var(--dn-panel);
          border: 1px solid var(--dn-border);
          color: var(--dn-text);
          border-radius: 5px;
          padding: 12px;
          font-size: 13px;
          line-height: 1.7;
          outline: none;
        }

        .dn-field textarea {
          min-height: 120px;
          resize: vertical;
        }

        .dn-field input:focus,
        .dn-field select:focus,
        .dn-field textarea:focus {
          border-color: var(--dn-accent);
        }

        .dn-field textarea::placeholder,
        .dn-field input::placeholder {
          color: #777984;
        }

        .dn-wide {
          grid-column: 1 / -1;
        }

        .dn-card {
          border: 1px solid var(--dn-border);
          background: var(--dn-panel);
          border-radius: 7px;
          padding: 20px;
          margin-bottom: 16px;
        }

        .dn-card-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          flex-wrap: wrap;
          gap: 12px;
          margin-bottom: 18px;
        }

        .dn-actions {
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 7px;
        }

        .dn-section-head {
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 14px;
          margin-bottom: 22px;
        }

        .dn-scene-picker {
          background: var(--dn-panel);
          border: 1px solid var(--dn-border);
          padding: 17px;
          border-radius: 6px;
          margin-bottom: 25px;
        }

        .dn-scene-picker select {
          width: 100%;
          min-width: 0;
          border: 1px solid var(--dn-border);
          background: var(--dn-bg);
          color: var(--dn-text);
          border-radius: 5px;
          padding: 12px;
          margin-top: 12px;
          font-size: 13px;
        }

        .dn-scene-heading {
          color: var(--dn-accent);
          font-size: 12px;
          margin: 14px 0;
          line-height: 1.7;
        }

        .dn-script-preview {
          font-size: 12px;
          line-height: 1.9;
          color: var(--dn-muted);
          white-space: pre-wrap;
          max-height: 220px;
          overflow-y: auto;
          border: 1px solid var(--dn-border);
          padding: 15px;
          margin: 13px 0;
          border-radius: 5px;
        }

        .dn-swatch {
          min-height: 85px;
          width: 100%;
          display: flex;
          align-items: flex-end;
          padding: 10px;
          border-radius: 5px;
          margin-bottom: 15px;
        }

        .dn-swatch input[type="color"] {
          width: 36px;
          height: 29px;
          padding: 0;
          background: transparent;
          cursor: pointer;
          border: 0;
        }

        .dn-swatch code {
          background: rgba(0,0,0,.65);
          color: white;
          padding: 5px 7px;
          border-radius: 3px;
          font-size: 11px;
          margin-left: 8px;
        }

        .dn-palette-strip {
          display: flex;
          height: 65px;
          overflow: hidden;
          border-radius: 6px;
          margin-bottom: 24px;
        }

        .dn-palette-strip > div {
          flex: 1;
        }

        .dn-empty {
          min-height: 200px;
          border: 1px dashed var(--dn-border);
          border-radius: 6px;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-direction: column;
          gap: 15px;
          padding: 25px;
          text-align: center;
          color: var(--dn-muted);
          font-size: 13px;
          line-height: 1.8;
        }

        .dn-stat-row {
          display: flex;
          gap: 12px;
          flex-wrap: wrap;
          margin-bottom: 22px;
        }

        .dn-stat {
          background: var(--dn-panel);
          border: 1px solid var(--dn-border);
          border-radius: 6px;
          padding: 16px;
          flex: 1;
          min-width: 120px;
        }

        .dn-stat small {
          display: block;
          color: var(--dn-muted);
          font-size: 11px;
          margin-bottom: 8px;
        }

        .dn-stat strong {
          font-weight: 400;
          font-size: 23px;
          color: var(--dn-accent);
        }

        .dn-divider {
          border: 0;
          border-top: 1px solid var(--dn-border);
          margin: 25px 0;
        }

        @media (max-width: 1000px) {
          .dn-sidebar {
            width: 185px;
          }

          .dn-content {
            padding: 20px;
          }

          .dn-grid {
            grid-template-columns: 1fr;
          }
        }

        @media (max-width: 650px) {
          .dn-body {
            flex-direction: column;
          }

          .dn-sidebar {
            width: 100%;
            display: flex;
            overflow-x: auto;
            border-right: 0;
            border-bottom: 1px solid var(--dn-border);
          }

          .dn-nav {
            width: auto;
            flex-shrink: 0;
          }

          .dn-sidebar-stat {
            display: none;
          }
        }
      `}</style>

      {/* HEADER */}

      <header className="dn-header">
        <div>
          <div className="dn-eyebrow">
            Pre-production workspace
          </div>

          <h1>Director's Notebook</h1>
        </div>

        <button
          className="dn-button"
          onClick={exportNotebook}
        >
          <Download size={16} />
          Export notebook
        </button>
      </header>

      <div className="dn-body">

        {/* NAVIGATION */}

        <aside className="dn-sidebar">
          {modules.map(
            ({ name, icon: Icon }) => (
              <button
                key={name}
                className={
                  "dn-nav " +
                  (
                    tab === name
                      ? "active"
                      : ""
                  )
                }
                onClick={() => setTab(name)}
              >
                <Icon size={16} />
                {name}
              </button>
            )
          )}

          <div className="dn-sidebar-stat">
            <div className="dn-eyebrow">
              Production overview
            </div>

            <p>
              {project.scenes.length} scenes
              <br />
              {totalShots} planned shots
              <br />
              {notebook.references.length} references
              <br />
              {notebook.decisions.length} decisions
            </p>
          </div>
        </aside>

        <main className="dn-main">
          <div className="dn-content">

            {/* SCENE SELECTOR */}

            {isSceneModule && (
              <div className="dn-scene-picker">
                <div className="dn-eyebrow">
                  Select screenplay scene
                </div>

                {activeScene ? (
                  <>
                    <select
                      value={activeScene.id}
                      onChange={(e) =>
                        setSceneId(e.target.value)
                      }
                    >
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

                    <div className="dn-scene-heading">
                      SCENE {sceneNumber} ·{" "}
                      {activeScene.heading}
                    </div>

                    <button
                      className="dn-button"
                      onClick={() =>
                        onNavigateScene(
                          activeScene.id
                        )
                      }
                    >
                      <FileText size={14} />
                      Open screenplay
                    </button>

                    <details>
                      <summary
                        style={{
                          marginTop: 15,
                          cursor: "pointer",
                          fontSize: 12,
                        }}
                      >
                        Read screenplay scene
                      </summary>

                      <div className="dn-script-preview">
                        {activeScene.blocks
                          .filter(
                            (block) =>
                              block.type !== "Marker"
                          )
                          .map(
                            (block) =>
                              block.text
                          )
                          .join("\n\n")}
                      </div>
                    </details>
                  </>
                ) : (
                  <p className="dn-description">
                    Create a screenplay scene
                    to begin planning.
                  </p>
                )}
              </div>
            )}

            {/* DIRECTOR'S VISION */}

            {tab === "Director's vision" && (
              <>
                <div className="dn-eyebrow">
                  Creative foundation
                </div>

                <h2>The cinematic vision</h2>

                <p className="dn-description">
                  Define the film you want to make
                  and the experience you want
                  the audience to have.
                </p>

                {groupField(
                  "vision",
                  "statement",
                  "Director's statement",
                  "Why do you want to make this film?"
                )}

                <div className="dn-grid">
                  {groupField(
                    "vision",
                    "interpretation",
                    "Interpretation of the story",
                    "What is the film really about?"
                  )}

                  {groupField(
                    "vision",
                    "experience",
                    "Audience experience",
                    "What should the audience feel?"
                  )}

                  {groupField(
                    "vision",
                    "tone",
                    "Tone and atmosphere",
                    "Intimate, restrained, unsettling..."
                  )}

                  {groupField(
                    "vision",
                    "theme",
                    "Central theme"
                  )}

                  {groupField(
                    "vision",
                    "perspective",
                    "Narrative perspective",
                    "Whose experience guides the film?"
                  )}

                  {groupField(
                    "vision",
                    "rhythm",
                    "Narrative rhythm"
                  )}

                  {groupField(
                    "vision",
                    "opening",
                    "Opening image"
                  )}

                  {groupField(
                    "vision",
                    "ending",
                    "Closing image"
                  )}

                  {groupField(
                    "vision",
                    "aspectRatio",
                    "Aspect ratio",
                    "1.85:1, 2:1, 2.39:1, 4:3...",
                    false
                  )}

                  {groupField(
                    "vision",
                    "runtime",
                    "Target running time",
                    "40 minutes",
                    false
                  )}
                </div>
              </>
            )}

            {/* VISUAL LANGUAGE */}

            {tab === "Visual language" && (
              <>
                <div className="dn-eyebrow">
                  Cinematography
                </div>

                <h2>Visual language</h2>

                <p className="dn-description">
                  Establish the visual grammar
                  of the film.
                </p>

                <div className="dn-grid">
                  {groupField(
                    "visual",
                    "composition",
                    "Framing and composition"
                  )}

                  {groupField(
                    "visual",
                    "movement",
                    "Camera movement"
                  )}

                  {groupField(
                    "visual",
                    "lenses",
                    "Lens philosophy"
                  )}

                  {groupField(
                    "visual",
                    "lighting",
                    "Lighting approach"
                  )}

                  {groupField(
                    "visual",
                    "texture",
                    "Image texture and grain"
                  )}

                  {groupField(
                    "visual",
                    "color",
                    "Colour grading"
                  )}

                  {groupField(
                    "visual",
                    "design",
                    "Production design"
                  )}

                  {groupField(
                    "visual",
                    "costume",
                    "Costume philosophy"
                  )}

                  {groupField(
                    "visual",
                    "symbols",
                    "Visual motifs and symbolism"
                  )}

                  {groupField(
                    "visual",
                    "editing",
                    "Editing philosophy",
                    "Pacing, transitions and shot relationships."
                  )}
                </div>
              </>
            )}

            {/* COLOUR PALETTE */}

            {tab === "Colour palette" && (
              <>
                <div className="dn-section-head">
                  <div>
                    <div className="dn-eyebrow">
                      Colour development
                    </div>

                    <h2>Film palette</h2>
                  </div>

                  <button
                    className="dn-button dn-primary"
                    onClick={addColor}
                  >
                    <Plus size={15} />
                    Add colour
                  </button>
                </div>

                <p className="dn-description">
                  Develop individual colours
                  and their significance within
                  the story.
                </p>

                {notebook.palette.length > 0 && (
                  <div className="dn-palette-strip">
                    {notebook.palette.map(
                      (item) => (
                        <div
                          key={item.id}
                          title={
                            item.name ||
                            item.color
                          }
                          style={{
                            background:
                              item.color,
                          }}
                        />
                      )
                    )}
                  </div>
                )}

                <div className="dn-grid">
                  {notebook.palette.map(
                    (item) => (
                      <div
                        key={item.id}
                        className="dn-card"
                      >
                        <div
                          className="dn-swatch"
                          style={{
                            background: item.color,
                          }}
                        >
                          <input
                            type="color"
                            aria-label="Choose colour"
                            value={item.color}
                            onChange={(e) =>
                              patchColor(
                                item.id,
                                {
                                  color:
                                    e.target.value,
                                }
                              )
                            }
                          />

                          <code>{item.color}</code>
                        </div>

                        <Field
                          label="Colour name"
                          multiline={false}
                          value={item.name}
                          placeholder="Muted olive"
                          onChange={(name) =>
                            patchColor(
                              item.id,
                              { name }
                            )
                          }
                        />

                        <Field
                          label="Meaning and usage"
                          value={item.notes}
                          onChange={(notes) =>
                            patchColor(
                              item.id,
                              { notes }
                            )
                          }
                        />

                        <button
                          className="dn-button dn-danger"
                          onClick={() => {
                            if (
                              window.confirm(
                                "Remove this colour?"
                              )
                            ) {
                              save({
                                ...notebook,
                                palette:
                                  notebook.palette.filter(
                                    (color) =>
                                      color.id !==
                                      item.id
                                  ),
                              });
                            }
                          }}
                        >
                          <Trash2 size={14} />
                          Remove
                        </button>
                      </div>
                    )
                  )}
                </div>

                {!notebook.palette.length && (
                  <div className="dn-empty">
                    <Palette size={30} />

                    No colours added yet.

                    <button
                      className="dn-button"
                      onClick={addColor}
                    >
                      <Plus size={14} />
                      Create first colour
                    </button>
                  </div>
                )}
              </>
            )}

            {/* PERFORMANCE */}

            {tab === "Performance" && (
              <>
                <div className="dn-eyebrow">
                  Actor direction
                </div>

                <h2>Performance notes</h2>

                <p className="dn-description">
                  Keep your performance direction
                  separate from the character's
                  written biography.
                </p>

                {activeCharacter ? (
                  <>
                    <label className="dn-field">
                      <span>Character</span>

                      <select
                        value={activeCharacter.id}
                        onChange={(e) =>
                          setCharacterId(
                            e.target.value
                          )
                        }
                      >
                        {characters.map(
                          (character) => (
                            <option
                              key={character.id}
                              value={character.id}
                            >
                              {character.name ||
                                "Unnamed"}
                            </option>
                          )
                        )}
                      </select>
                    </label>

                    <div className="dn-card">
                      <h3>
                        {activeCharacter.name ||
                          "Unnamed character"}
                      </h3>

                      <p className="dn-description">
                        {activeCharacter.role}
                      </p>

                      <Field
                        label="Performance direction"
                        value={
                          notebook.performances[
                            activeCharacter.id
                          ] || ""
                        }
                        placeholder={
                          "Body language, pauses, emotional restraint, delivery, preparation..."
                        }
                        onChange={(text) =>
                          save({
                            ...notebook,
                            performances: {
                              ...notebook.performances,
                              [activeCharacter.id]:
                                text,
                            },
                          })
                        }
                      />
                    </div>
                  </>
                ) : (
                  <div className="dn-empty">
                    <Users size={30} />

                    Create characters in the
                    Character Bible first.
                  </div>
                )}
              </>
            )}

            {/* MUSIC AND SOUND */}

            {tab === "Music & sound" && (
              <>
                <div className="dn-eyebrow">
                  Sonic identity
                </div>

                <h2>Music and sound</h2>

                <p className="dn-description">
                  Develop how the film sounds,
                  including the moments where
                  music should be absent.
                </p>

                <div className="dn-grid">
                  {groupField(
                    "sound",
                    "philosophy",
                    "Sound philosophy"
                  )}

                  {groupField(
                    "sound",
                    "score",
                    "Background score"
                  )}

                  {groupField(
                    "sound",
                    "themes",
                    "Musical themes and motifs"
                  )}

                  {groupField(
                    "sound",
                    "songs",
                    "Songs and their narrative purpose"
                  )}

                  {groupField(
                    "sound",
                    "silence",
                    "Use of silence"
                  )}

                  {groupField(
                    "sound",
                    "ambience",
                    "Ambience and environments"
                  )}

                  {groupField(
                    "sound",
                    "diegetic",
                    "Diegetic sound"
                  )}

                  {groupField(
                    "sound",
                    "voice",
                    "Dialogue and voice-over treatment"
                  )}

                  {groupField(
                    "sound",
                    "transitions",
                    "Sound bridges and transitions"
                  )}

                  {groupField(
                    "sound",
                    "composer",
                    "Notes for the composer"
                  )}
                </div>
              </>
            )}

            {/* SCENE DIRECTION */}

            {tab === "Scene direction" &&
              activeScene && (
                <>
                  <h2>Scene direction</h2>

                  <p className="dn-description">
                    Plan the cinematic execution
                    of this individual scene.
                  </p>

                  {sceneField(
                    "purpose",
                    "Purpose of the scene"
                  )}

                  <div className="dn-grid">
                    {sceneField(
                      "performance",
                      "Performance direction"
                    )}

                    {sceneField(
                      "blocking",
                      "Actor blocking"
                    )}

                    {sceneField(
                      "cinematography",
                      "Camera and composition"
                    )}

                    {sceneField(
                      "lighting",
                      "Lighting requirements"
                    )}

                    {sceneField(
                      "productionDesign",
                      "Production design"
                    )}

                    {sceneField(
                      "sound",
                      "Music and sound"
                    )}

                    {sceneField(
                      "editing",
                      "Editing and transitions"
                    )}

                    {sceneField(
                      "notes",
                      "Additional direction"
                    )}
                  </div>
                </>
              )}

            {/* SHOT LIST */}

            {tab === "Shot list" &&
              activeScene && (
                <>
                  <div className="dn-section-head">
                    <div>
                      <div className="dn-eyebrow">
                        Camera planning
                      </div>

                      <h2>Shot list</h2>
                    </div>

                    <button
                      className="dn-button dn-primary"
                      onClick={addShot}
                    >
                      <Plus size={15} />
                      Add shot
                    </button>
                  </div>

                  <div className="dn-stat-row">
                    <div className="dn-stat">
                      <small>Shots</small>

                      <strong>
                        {sceneData.shots.length}
                      </strong>
                    </div>

                    <div className="dn-stat">
                      <small>
                        Estimated screen time
                      </small>

                      <strong>
                        {Math.floor(
                          plannedSeconds / 60
                        )}m{" "}
                        {Math.round(
                          plannedSeconds % 60
                        )}s
                      </strong>
                    </div>

                    <div className="dn-stat">
                      <small>Completed shots</small>

                      <strong>
                        {
                          sceneData.shots.filter(
                            (shot) =>
                              shot.status ===
                              "Completed"
                          ).length
                        }
                      </strong>
                    </div>
                  </div>

                  {sceneData.shots.map(
                    (shot, index) => (
                      <div
                        key={shot.id}
                        className="dn-card"
                      >
                        <div className="dn-card-header">
                          <h3>
                            SHOT {sceneNumber}.
                            {String(index + 1)
                              .padStart(2, "0")}
                          </h3>

                          <div className="dn-actions">
                            <button
                              className="dn-button"
                              title="Move up"
                              disabled={index === 0}
                              onClick={() =>
                                moveShot(
                                  shot.id,
                                  -1
                                )
                              }
                            >
                              <ArrowUp size={14} />
                            </button>

                            <button
                              className="dn-button"
                              title="Move down"
                              disabled={
                                index ===
                                sceneData.shots.length - 1
                              }
                              onClick={() =>
                                moveShot(
                                  shot.id,
                                  1
                                )
                              }
                            >
                              <ArrowDown size={14} />
                            </button>

                            <button
                              className="dn-button dn-danger"
                              title="Delete shot"
                              onClick={() =>
                                removeShot(shot.id)
                              }
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>

                        <Field
                          label="Shot description"
                          value={shot.description}
                          placeholder={
                            "Describe what happens within the frame."
                          }
                          onChange={(description) =>
                            patchShot(
                              shot.id,
                              { description }
                            )
                          }
                        />

                        <div className="dn-grid">
                          <Field
                            label="Shot size"
                            value={shot.size}
                            options={shotSizes}
                            onChange={(size) =>
                              patchShot(
                                shot.id,
                                { size }
                              )
                            }
                          />

                          <Field
                            label="Camera angle"
                            value={shot.angle}
                            options={angles}
                            onChange={(angle) =>
                              patchShot(
                                shot.id,
                                { angle }
                              )
                            }
                          />

                          <Field
                            label="Camera movement"
                            value={shot.movement}
                            options={movements}
                            onChange={(movement) =>
                              patchShot(
                                shot.id,
                                { movement }
                              )
                            }
                          />

                          <Field
                            label="Lens"
                            value={shot.lens}
                            multiline={false}
                            placeholder="35mm"
                            onChange={(lens) =>
                              patchShot(
                                shot.id,
                                { lens }
                              )
                            }
                          />

                          <Field
                            label="Duration in seconds"
                            value={shot.duration}
                            multiline={false}
                            placeholder="12"
                            onChange={(duration) =>
                              patchShot(
                                shot.id,
                                { duration }
                              )
                            }
                          />

                          <Field
                            label="Shot status"
                            value={shot.status}
                            options={[
                              "Planned",
                              "Ready",
                              "Completed",
                              "Reshoot",
                              "Dropped",
                            ]}
                            onChange={(status) =>
                              patchShot(
                                shot.id,
                                { status }
                              )
                            }
                          />

                          <Field
                            label="Sound and dialogue"
                            value={shot.audio}
                            onChange={(audio) =>
                              patchShot(
                                shot.id,
                                { audio }
                              )
                            }
                          />

                          <Field
                            label="Additional notes"
                            value={shot.notes}
                            onChange={(notes) =>
                              patchShot(
                                shot.id,
                                { notes }
                              )
                            }
                          />
                        </div>
                      </div>
                    )
                  )}

                  {!sceneData.shots.length && (
                    <div className="dn-empty">
                      <Camera size={32} />

                      No shots planned for
                      this scene yet.

                      <button
                        className="dn-button"
                        onClick={addShot}
                      >
                        <Plus size={14} />
                        Create first shot
                      </button>
                    </div>
                  )}
                </>
              )}

            {/* CONTINUITY */}

            {tab === "Continuity" &&
              activeScene && (
                <>
                  <h2>Continuity</h2>

                  <p className="dn-description">
                    Record what must remain
                    consistent between scenes,
                    especially when shooting
                    out of chronological order.
                  </p>

                  <div className="dn-grid">
                    {sceneField(
                      "emotionalContinuity",
                      "Emotional continuity",
                      "What happened to the character before this scene?"
                    )}

                    {sceneField(
                      "physicalContinuity",
                      "Physical continuity",
                      "Position, appearance, injuries, movements..."
                    )}

                    {sceneField(
                      "wardrobe",
                      "Wardrobe and makeup"
                    )}

                    {sceneField(
                      "props",
                      "Props and set continuity"
                    )}
                  </div>
                </>
              )}

            {/* REFERENCES */}

            {tab === "References" && (
              <>
                <div className="dn-section-head">
                  <div>
                    <div className="dn-eyebrow">
                      Research and inspiration
                    </div>

                    <h2>Reference library</h2>
                  </div>

                  <button
                    className="dn-button dn-primary"
                    onClick={addReference}
                  >
                    <Plus size={15} />
                    Add reference
                  </button>
                </div>

                <p className="dn-description">
                  Record references and specify
                  what you want to learn from them.
                </p>

                {notebook.references.map(
                  (reference, index) => (
                    <div
                      className="dn-card"
                      key={reference.id}
                    >
                      <div className="dn-card-header">
                        <h3>
                          Reference {index + 1}
                        </h3>

                        <button
                          className="dn-button dn-danger"
                          onClick={() => {
                            if (
                              window.confirm(
                                "Delete this reference?"
                              )
                            ) {
                              save({
                                ...notebook,
                                references:
                                  notebook.references.filter(
                                    (item) =>
                                      item.id !==
                                      reference.id
                                  ),
                              });
                            }
                          }}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>

                      <div className="dn-grid">
                        <Field
                          label="Reference title"
                          value={reference.title}
                          multiline={false}
                          placeholder="Film, book or artwork"
                          onChange={(title) =>
                            patchReference(
                              reference.id,
                              { title }
                            )
                          }
                        />

                        <Field
                          label="Category"
                          value={reference.category}
                          options={[
                            "Film",
                            "Photography",
                            "Painting",
                            "Music",
                            "Book",
                            "Performance",
                            "Cinematography",
                            "Editing",
                            "Other",
                          ]}
                          onChange={(category) =>
                            patchReference(
                              reference.id,
                              { category }
                            )
                          }
                        />
                      </div>

                      <Field
                        label="Source, link or file location"
                        value={reference.source}
                        multiline={false}
                        onChange={(source) =>
                          patchReference(
                            reference.id,
                            { source }
                          )
                        }
                      />

                      <Field
                        label="What to study"
                        value={reference.notes}
                        placeholder={
                          "Specific scenes, techniques, framing or emotions..."
                        }
                        onChange={(notes) =>
                          patchReference(
                            reference.id,
                            { notes }
                          )
                        }
                      />
                    </div>
                  )
                )}

                {!notebook.references.length && (
                  <div className="dn-empty">
                    <BookOpen size={30} />
                    Your reference library is empty.
                  </div>
                )}
              </>
            )}

            {/* CREATIVE DECISIONS */}

            {tab === "Creative decisions" && (
              <>
                <div className="dn-section-head">
                  <div>
                    <div className="dn-eyebrow">
                      Development journal
                    </div>

                    <h2>Creative decisions</h2>
                  </div>

                  <button
                    className="dn-button dn-primary"
                    onClick={addDecision}
                  >
                    <Plus size={15} />
                    Add decision
                  </button>
                </div>

                <p className="dn-description">
                  Document important choices
                  and the reasoning behind them
                  throughout production.
                </p>

                {notebook.decisions.map(
                  (decision, index) => (
                    <div
                      className="dn-card"
                      key={decision.id}
                    >
                      <div className="dn-card-header">
                        <h3>
                          Decision {index + 1}
                        </h3>

                        <button
                          className="dn-button dn-danger"
                          onClick={() => {
                            if (
                              window.confirm(
                                "Delete this decision?"
                              )
                            ) {
                              save({
                                ...notebook,
                                decisions:
                                  notebook.decisions.filter(
                                    (item) =>
                                      item.id !==
                                      decision.id
                                  ),
                              });
                            }
                          }}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>

                      <Field
                        label="Decision title"
                        multiline={false}
                        value={decision.title}
                        placeholder="Remove music from the climax"
                        onChange={(title) =>
                          patchDecision(
                            decision.id,
                            { title }
                          )
                        }
                      />

                      <div className="dn-grid">
                        <Field
                          label="Department"
                          value={decision.department}
                          options={departments}
                          onChange={(department) =>
                            patchDecision(
                              decision.id,
                              { department }
                            )
                          }
                        />

                        <Field
                          label="Status"
                          value={decision.status}
                          options={[
                            "Proposed",
                            "Under discussion",
                            "Approved",
                            "Rejected",
                            "Implemented",
                          ]}
                          onChange={(status) =>
                            patchDecision(
                              decision.id,
                              { status }
                            )
                          }
                        />
                      </div>

                      <Field
                        label="Date"
                        multiline={false}
                        value={decision.date}
                        onChange={(date) =>
                          patchDecision(
                            decision.id,
                            { date }
                          )
                        }
                      />

                      <Field
                        label="Decision"
                        value={decision.decision}
                        onChange={(text) =>
                          patchDecision(
                            decision.id,
                            { decision: text }
                          )
                        }
                      />

                      <Field
                        label="Reasoning"
                        value={decision.reason}
                        onChange={(reason) =>
                          patchDecision(
                            decision.id,
                            { reason }
                          )
                        }
                      />
                    </div>
                  )
                )}

                {!notebook.decisions.length && (
                  <div className="dn-empty">
                    <NotebookPen size={30} />
                    No creative decisions
                    recorded yet.
                  </div>
                )}
              </>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}