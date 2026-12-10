import { useState } from "react";

import {
  Users,
  Plus,
  Search,
  Trash2,
  Copy,
  UserRound,
  Brain,
  TrendingUp,
  Network,
  MessageSquare,
  FileText,
  ChevronRight,
  Download,
} from "lucide-react";

import type { Project } from "../model";

export const CHARACTER_KEY = "characters.v1";

type Character = {
  id: string;
  name: string;
  role: string;
  age: string;
  gender: string;
  occupation: string;
  appearance: string;
  background: string;
  family: string;
  personality: string;
  desire: string;
  need: string;
  fear: string;
  wound: string;
  flaw: string;
  secret: string;
  contradiction: string;
  belief: string;
  motivation: string;
  arcStart: string;
  arcConflict: string;
  arcTurningPoint: string;
  arcClimax: string;
  arcEnd: string;
  transformation: string;
  speech: string;
  language: string;
  vocabulary: string;
  dialogueSample: string;
  subtext: string;
  notes: string;
  relationships: Relationship[];
};

type Relationship = {
  id: string;
  characterId: string;
  type: string;
  dynamic: string;
  conflict: string;
  evolution: string;
};

type TextKey = Exclude<
  keyof Character,
  "id" | "relationships"
>;

interface Props {
  project: Project;
  value: string;
  onChange: (value: string) => void;
}

const sections = [
  { name: "Profile", icon: UserRound },
  { name: "Psychology", icon: Brain },
  { name: "Character arc", icon: TrendingUp },
  { name: "Relationships", icon: Network },
  { name: "Dialogue", icon: MessageSquare },
  { name: "Notes", icon: FileText },
];

function newCharacter(): Character {
  return {
    id: crypto.randomUUID(),
    name: "",
    role: "Supporting character",
    age: "",
    gender: "",
    occupation: "",
    appearance: "",
    background: "",
    family: "",
    personality: "",
    desire: "",
    need: "",
    fear: "",
    wound: "",
    flaw: "",
    secret: "",
    contradiction: "",
    belief: "",
    motivation: "",
    arcStart: "",
    arcConflict: "",
    arcTurningPoint: "",
    arcClimax: "",
    arcEnd: "",
    transformation: "",
    speech: "",
    language: "",
    vocabulary: "",
    dialogueSample: "",
    subtext: "",
    notes: "",
    relationships: [],
  };
}

export function readCharacters(
  value?: string
): Character[] {
  try {
    const data = JSON.parse(value || "[]");

    if (!Array.isArray(data)) return [];

    return data
      .filter(
        (item) =>
          item &&
          typeof item.id === "string"
      )
      .map((item) => ({
        ...newCharacter(),
        ...item,
        relationships: Array.isArray(
          item.relationships
        )
          ? item.relationships
          : [],
      }));
  } catch {
    return [];
  }
}

function normalizeName(name: string) {
  return name
    .normalize("NFC")
    .replace(/\([^)]*\)/g, "")
    .trim()
    .replace(/\s+/g, " ")
    .toUpperCase();
}

function getStatistics(
  project: Project,
  character: Character
) {
  let dialogues = 0;
  let words = 0;

  const appearances: {
    id: string;
    number: number;
    heading: string;
  }[] = [];

  const name = normalizeName(character.name);

  if (!name) {
    return { dialogues, appearances, words };
  }

  project.scenes.forEach((scene, index) => {
    let active = false;
    let appeared = false;

    scene.blocks.forEach((block) => {
      if (block.type === "Character") {
        active =
          normalizeName(block.text) === name;

        if (active) appeared = true;
      } else if (
        block.type === "Dialogue" &&
        active
      ) {
        if (!block.text.trim()) return;

        dialogues++;

        words += block.text
          .trim()
          .split(/\s+/)
          .filter(Boolean).length;
      } else if (
        block.type !== "Parenthetical" &&
        block.type !== "Marker"
      ) {
        active = false;
      }
    });

    if (appeared) {
      appearances.push({
        id: scene.id,
        number: index + 1,
        heading: scene.heading,
      });
    }
  });

  return {
    dialogues,
    appearances,
    words,
  };
}

export default function CharacterBible({
  project,
  value,
  onChange,
}: Props) {
  const characters = readCharacters(value);

  const [selected, setSelected] = useState(
    characters[0]?.id || ""
  );

  const [section, setSection] =
    useState("Profile");

  const [search, setSearch] = useState("");

  const current =
    characters.find(
      (character) => character.id === selected
    ) || characters[0];

  function save(data: Character[]) {
    onChange(JSON.stringify(data));
  }

  function addCharacter(name = "") {
    const character = {
      ...newCharacter(),
      name,
    };

    save([...characters, character]);
    setSelected(character.id);
    setSection("Profile");
    setSearch("");
  }

  function patch(
    changes: Partial<Character>
  ) {
    if (!current) return;

    save(
      characters.map((character) =>
        character.id === current.id
          ? { ...character, ...changes }
          : character
      )
    );
  }

  function deleteCharacter() {
    if (!current) return;

    if (
      !window.confirm(
        `Delete ${current.name || "this character"}?`
      )
    ) {
      return;
    }

    const remaining = characters
      .filter(
        (character) =>
          character.id !== current.id
      )
      .map((character) => ({
        ...character,
        relationships:
          character.relationships.filter(
            (relationship) =>
              relationship.characterId !==
              current.id
          ),
      }));

    save(remaining);
    setSelected(remaining[0]?.id || "");
  }

  function duplicateCharacter() {
    if (!current) return;

    const copy: Character = {
      ...current,
      id: crypto.randomUUID(),
      name: `${current.name || "Character"} (Copy)`,
      relationships:
        current.relationships.map(
          (relationship) => ({
            ...relationship,
            id: crypto.randomUUID(),
          })
        ),
    };

    save([...characters, copy]);
    setSelected(copy.id);
  }

  function addRelationship() {
    if (!current) return;

    patch({
      relationships: [
        ...current.relationships,
        {
          id: crypto.randomUUID(),
          characterId: "",
          type: "",
          dynamic: "",
          conflict: "",
          evolution: "",
        },
      ],
    });
  }

  function updateRelationship(
    id: string,
    changes: Partial<Relationship>
  ) {
    if (!current) return;

    patch({
      relationships:
        current.relationships.map(
          (relationship) =>
            relationship.id === id
              ? {
                  ...relationship,
                  ...changes,
                }
              : relationship
        ),
    });
  }

  function exportCharacter() {
    if (!current) return;

    const fields = Object.entries(current)
      .filter(
        ([key, val]) =>
          key !== "id" &&
          key !== "relationships" &&
          val
      )
      .map(([key, val]) => {
        const label = key
          .replace(
            /([A-Z])/g,
            " $1"
          )
          .toUpperCase();

        return `${label}\n${val}`;
      });

    const relationships =
      current.relationships.map((r) => {
        const target = characters.find(
          (c) => c.id === r.characterId
        );

        return [
          target?.name || "Unnamed character",
          `Type: ${r.type}`,
          `Dynamic: ${r.dynamic}`,
          `Conflict: ${r.conflict}`,
          `Evolution: ${r.evolution}`,
        ].join("\n");
      });

    const text = [
      project.title,
      "CHARACTER BIBLE",
      ...fields,
      "RELATIONSHIPS",
      ...relationships,
    ].join("\n\n");

    const blob = new Blob([text], {
      type: "text/plain;charset=utf-8",
    });

    const url = URL.createObjectURL(blob);

    const link =
      document.createElement("a");

    link.href = url;
    link.download =
      `${current.name || "Character"}.txt`;

    link.click();

    setTimeout(
      () => URL.revokeObjectURL(url),
      1000
    );
  }

  const knownNames = new Set(
    characters.map((character) =>
      normalizeName(character.name)
    )
  );

  const detectedNames = [
    ...new Set(
      project.scenes
        .flatMap((scene) => scene.blocks)
        .filter(
          (block) =>
            block.type === "Character"
        )
        .map((block) =>
          normalizeName(block.text)
        )
        .filter(Boolean)
    ),
  ].filter((name) => !knownNames.has(name));

  const filteredCharacters =
    characters.filter((character) =>
      [
        character.name,
        character.role,
        character.occupation,
      ]
        .join(" ")
        .toLowerCase()
        .includes(search.toLowerCase())
    );

  const statistics = current
    ? getStatistics(project, current)
    : null;

  function field(
    key: TextKey,
    label: string,
    placeholder = "",
    multiline = true
  ) {
    if (!current) return null;

    return (
      <label className="cb-field">
        <span>{label}</span>

        {multiline ? (
          <textarea
            value={current[key]}
            placeholder={placeholder}
            onChange={(event) =>
              patch({
                [key]: event.target.value,
              })
            }
          />
        ) : (
          <input
            value={current[key]}
            placeholder={placeholder}
            onChange={(event) =>
              patch({
                [key]: event.target.value,
              })
            }
          />
        )}
      </label>
    );
  }

  return (
    <div className="cb-root">
      <style>{`
        .cb-root {
          --cb-bg: #141518;
          --cb-panel: #191a1e;
          --cb-card: #202126;
          --cb-border: #303138;
          --cb-muted: #92949e;
          --cb-text: #e5e5e9;
          --cb-accent: #c8ae7e;

          display: flex;
          flex: 1;
          width: 100%;
          min-height: 0;
          min-width: 0;
          height: 100%;
          background: var(--cb-bg);
          color: var(--cb-text);
          overflow: hidden;
          text-align: left;
          font-family: inherit;
        }

        .cb-root * {
          box-sizing: border-box;
        }

        .cb-root button,
        .cb-root input,
        .cb-root textarea,
        .cb-root select {
          font: inherit;
        }

        .cb-sidebar {
          width: 245px;
          flex-shrink: 0;
          display: flex;
          flex-direction: column;
          border-right: 1px solid var(--cb-border);
          background: var(--cb-panel);
          overflow-y: auto;
        }

        .cb-sidebar-header {
          padding: 22px 16px 14px;
        }

        .cb-overline {
          font-size: 10px;
          font-weight: 600;
          letter-spacing: 1.8px;
          color: var(--cb-muted);
          text-transform: uppercase;
        }

        .cb-sidebar-title {
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin-top: 12px;
          margin-bottom: 16px;
        }

        .cb-sidebar-title h2 {
          font-size: 18px;
          font-weight: 500;
          margin: 0;
        }

        .cb-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          border: 1px solid var(--cb-border);
          color: var(--cb-text);
          background: var(--cb-card);
          border-radius: 5px;
          padding: 9px 12px;
          cursor: pointer;
          font-size: 12px;
        }

        .cb-btn:hover {
          border-color: var(--cb-accent);
        }

        .cb-btn-accent {
          background: var(--cb-accent);
          color: #171717;
          border-color: var(--cb-accent);
        }

        .cb-search {
          display: flex;
          align-items: center;
          gap: 8px;
          border: 1px solid var(--cb-border);
          border-radius: 5px;
          padding: 8px 10px;
          color: var(--cb-muted);
          background: var(--cb-bg);
        }

        .cb-search input {
          border: 0;
          outline: 0;
          width: 100%;
          min-width: 0;
          color: var(--cb-text);
          background: transparent;
          font-size: 12px;
        }

        .cb-list {
          padding: 0 10px;
        }

        .cb-character {
          width: 100%;
          display: flex;
          align-items: center;
          gap: 11px;
          padding: 12px 10px;
          margin-bottom: 4px;
          border-radius: 5px;
          border: 1px solid transparent;
          text-align: left;
          background: transparent;
          color: var(--cb-text);
          cursor: pointer;
        }

        .cb-character:hover {
          background: var(--cb-card);
        }

        .cb-character.active {
          background: #28272a;
          border-color: #51493c;
        }

        .cb-avatar {
          width: 37px;
          height: 37px;
          flex-shrink: 0;
          border-radius: 50%;
          background: #343138;
          color: var(--cb-accent);
          font-size: 15px;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .cb-character-info {
          flex: 1;
          min-width: 0;
        }

        .cb-character-info strong {
          display: block;
          font-size: 13px;
          font-weight: 500;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .cb-character-info small {
          font-size: 11px;
          display: block;
          margin-top: 4px;
          color: var(--cb-muted);
        }

        .cb-detected {
          padding: 16px;
          margin-top: 16px;
          border-top: 1px solid var(--cb-border);
        }

        .cb-detected button {
          width: 100%;
          margin-top: 8px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 10px;
          background: transparent;
          border: 1px solid var(--cb-border);
          border-radius: 4px;
          padding: 9px;
          color: var(--cb-text);
          cursor: pointer;
          font-size: 11px;
        }

        .cb-main {
          flex: 1;
          min-width: 0;
          min-height: 0;
          overflow-y: auto;
          overflow-x: hidden;
        }

        .cb-content {
          max-width: 1100px;
          margin: 0 auto;
          padding: 35px;
        }

        .cb-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
          flex-wrap: wrap;
        }

        .cb-header h1 {
          font-size: 32px;
          line-height: 1.3;
          font-weight: 500;
          margin: 10px 0 6px;
          color: var(--cb-text);
          overflow-wrap: anywhere;
        }

        .cb-subtitle {
          font-size: 13px;
          color: var(--cb-muted);
        }

        .cb-actions {
          display: flex;
          gap: 7px;
        }

        .cb-stats {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 12px;
          margin: 26px 0;
        }

        .cb-stat {
          border: 1px solid var(--cb-border);
          background: var(--cb-panel);
          border-radius: 6px;
          padding: 17px;
        }

        .cb-stat small {
          display: block;
          font-size: 11px;
          color: var(--cb-muted);
          margin-bottom: 10px;
        }

        .cb-stat strong {
          font-size: 26px;
          font-weight: 400;
          color: var(--cb-accent);
        }

        .cb-tabs {
          display: flex;
          flex-wrap: wrap;
          gap: 18px;
          border-bottom: 1px solid var(--cb-border);
          margin-bottom: 28px;
        }

        .cb-tab {
          display: flex;
          align-items: center;
          gap: 7px;
          padding: 13px 0;
          font-size: 12px;
          background: transparent;
          color: var(--cb-muted);
          border: 0;
          border-bottom: 2px solid transparent;
          cursor: pointer;
        }

        .cb-tab.active {
          border-bottom-color: var(--cb-accent);
          color: var(--cb-accent);
        }

        .cb-section-title {
          margin: 0 0 8px;
          font-size: 21px;
          font-weight: 500;
        }

        .cb-description {
          font-size: 13px;
          line-height: 1.7;
          color: var(--cb-muted);
          margin: 0 0 24px;
        }

        .cb-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 20px;
        }

        .cb-field {
          display: flex;
          flex-direction: column;
          gap: 9px;
          min-width: 0;
          margin-bottom: 20px;
        }

        .cb-grid .cb-field {
          margin-bottom: 0;
        }

        .cb-field > span {
          color: #c5c5cc;
          font-size: 12px;
          font-weight: 500;
        }

        .cb-field textarea,
        .cb-field input,
        .cb-field select {
          width: 100%;
          min-width: 0;
          border-radius: 5px;
          background: var(--cb-panel);
          border: 1px solid var(--cb-border);
          color: var(--cb-text);
          padding: 12px;
          font-size: 13px;
          line-height: 1.7;
          outline: none;
          font-family: inherit;
        }

        .cb-field textarea {
          min-height: 112px;
          resize: vertical;
        }

        .cb-field input:focus,
        .cb-field textarea:focus,
        .cb-field select:focus {
          border-color: var(--cb-accent);
        }

        .cb-field input::placeholder,
        .cb-field textarea::placeholder {
          color: #777984;
        }

        .cb-wide {
          grid-column: 1 / -1;
        }

        .cb-relationship {
          padding: 20px;
          margin: 20px 0;
          background: var(--cb-panel);
          border: 1px solid var(--cb-border);
          border-radius: 6px;
        }

        .cb-relationship-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin-bottom: 18px;
          font-size: 12px;
        }

        .cb-scenes {
          margin-top: 28px;
          border-top: 1px solid var(--cb-border);
          padding-top: 20px;
        }

        .cb-scene {
          padding: 13px 0;
          display: flex;
          gap: 15px;
          align-items: baseline;
          border-bottom: 1px solid var(--cb-border);
          font-size: 12px;
        }

        .cb-scene span:first-child {
          color: var(--cb-accent);
          font-family: monospace;
        }

        .cb-empty {
          flex: 1;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          min-height: 400px;
          gap: 18px;
          padding: 30px;
          text-align: center;
          color: var(--cb-muted);
        }

        .cb-empty h2 {
          margin: 0;
          color: var(--cb-text);
          font-size: 25px;
          font-weight: 400;
        }

        .cb-empty p {
          max-width: 350px;
          line-height: 1.8;
          font-size: 13px;
          margin: 0;
        }

        .cb-danger {
          color: #e38b8b;
        }

        @media(max-width: 1000px) {
          .cb-sidebar {
            width: 200px;
          }

          .cb-content {
            padding: 22px;
          }

          .cb-grid {
            grid-template-columns: 1fr;
          }

          .cb-tabs {
            gap: 12px;
          }
        }

        @media(max-width: 650px) {
          .cb-root {
            flex-direction: column;
          }

          .cb-sidebar {
            width: 100%;
            max-height: 220px;
            border-right: 0;
            border-bottom: 1px solid var(--cb-border);
          }

          .cb-stats {
            grid-template-columns: 1fr;
          }
        }
      `}</style>

      <aside className="cb-sidebar">
        <div className="cb-sidebar-header">
          <div className="cb-overline">
            Character development
          </div>

          <div className="cb-sidebar-title">
            <h2>
              Characters ({characters.length})
            </h2>

            <button
              className="cb-btn cb-btn-accent"
              onClick={() => addCharacter()}
              title="New character"
            >
              <Plus size={16} />
            </button>
          </div>

          <div className="cb-search">
            <Search size={15} />

            <input
              placeholder="Find character..."
              value={search}
              onChange={(event) =>
                setSearch(event.target.value)
              }
            />
          </div>
        </div>

        <div className="cb-list">
          {filteredCharacters.map(
            (character) => (
              <button
                key={character.id}
                className={
                  "cb-character " +
                  (current?.id === character.id
                    ? "active"
                    : "")
                }
                onClick={() =>
                  setSelected(character.id)
                }
              >
                <div className="cb-avatar">
                  {Array.from(
                    character.name
                  )
                    .slice(0, 1)
                    .join("")
                    .toUpperCase() || "?"}
                </div>

                <div className="cb-character-info">
                  <strong>
                    {character.name ||
                      "Untitled character"}
                  </strong>

                  <small>
                    {character.role}
                  </small>
                </div>

                <ChevronRight size={13} />
              </button>
            )
          )}
        </div>

        {detectedNames.length > 0 && (
          <div className="cb-detected">
            <div className="cb-overline">
              Found in screenplay
            </div>

            {detectedNames.map((name) => (
              <button
                key={name}
                onClick={() =>
                  addCharacter(name)
                }
              >
                {name}
                <Plus size={13} />
              </button>
            ))}
          </div>
        )}
      </aside>

      {!current ? (
        <div className="cb-empty">
          <Users size={42} strokeWidth={1} />

          <h2>Every story begins with a person.</h2>

          <p>
            Develop the people who inhabit your
            story, their inner lives, relationships
            and transformations.
          </p>

          <button
            className="cb-btn cb-btn-accent"
            onClick={() => addCharacter()}
          >
            <Plus size={16} />
            Create character
          </button>
        </div>
      ) : (
        <main className="cb-main">
          <div className="cb-content">
            <header className="cb-header">
              <div>
                <div className="cb-overline">
                  Character Bible
                </div>

                <h1>
                  {current.name ||
                    "Untitled character"}
                </h1>

                <div className="cb-subtitle">
                  {current.role}
                  {current.age &&
                    ` · ${current.age} years`}
                  {current.occupation &&
                    ` · ${current.occupation}`}
                </div>
              </div>

              <div className="cb-actions">
                <button
                  className="cb-btn"
                  title="Export character"
                  onClick={exportCharacter}
                >
                  <Download size={15} />
                </button>

                <button
                  className="cb-btn"
                  title="Duplicate character"
                  onClick={duplicateCharacter}
                >
                  <Copy size={15} />
                </button>

                <button
                  className="cb-btn cb-danger"
                  title="Delete character"
                  onClick={deleteCharacter}
                >
                  <Trash2 size={15} />
                </button>
              </div>
            </header>

            <div className="cb-stats">
              <div className="cb-stat">
                <small>Speaking scenes</small>
                <strong>
                  {statistics?.appearances.length}
                </strong>
              </div>

              <div className="cb-stat">
                <small>Dialogue blocks</small>
                <strong>
                  {statistics?.dialogues}
                </strong>
              </div>

              <div className="cb-stat">
                <small>Spoken words</small>
                <strong>
                  {statistics?.words}
                </strong>
              </div>
            </div>

            <nav className="cb-tabs">
              {sections.map(
                ({ name, icon: Icon }) => (
                  <button
                    key={name}
                    className={
                      "cb-tab " +
                      (section === name
                        ? "active"
                        : "")
                    }
                    onClick={() =>
                      setSection(name)
                    }
                  >
                    <Icon size={15} />
                    {name}
                  </button>
                )
              )}
            </nav>

            {section === "Profile" && (
              <>
                <h2 className="cb-section-title">
                  Character profile
                </h2>

                <p className="cb-description">
                  Establish the character's identity,
                  circumstances and personal history.
                </p>

                <div className="cb-grid">
                  {field(
                    "name",
                    "Character name",
                    "Full name",
                    false
                  )}

                  <label className="cb-field">
                    <span>Narrative role</span>

                    <select
                      value={current.role}
                      onChange={(event) =>
                        patch({
                          role: event.target.value,
                        })
                      }
                    >
                      {[
                        "Protagonist",
                        "Co-protagonist",
                        "Antagonist",
                        "Supporting character",
                        "Love interest",
                        "Mentor",
                        "Confidant",
                        "Minor character",
                        "Other",
                      ].map((role) => (
                        <option key={role}>
                          {role}
                        </option>
                      ))}
                    </select>
                  </label>

                  {field(
                    "age",
                    "Age",
                    "29",
                    false
                  )}

                  {field(
                    "gender",
                    "Gender",
                    "",
                    false
                  )}

                  <div className="cb-wide">
                    {field(
                      "occupation",
                      "Occupation",
                      "What do they do for a living?",
                      false
                    )}
                  </div>

                  {field(
                    "appearance",
                    "Physical appearance",
                    "Appearance, mannerisms, clothing..."
                  )}

                  {field(
                    "personality",
                    "Personality",
                    "How do they behave around people?"
                  )}

                  {field(
                    "family",
                    "Family and social circumstances",
                    "Family, class, upbringing, money..."
                  )}

                  {field(
                    "background",
                    "Personal history",
                    "What happened before the film begins?"
                  )}
                </div>

                <div className="cb-scenes">
                  <div className="cb-overline">
                    Speaking scenes
                  </div>

                  {statistics?.appearances.length
                    ? statistics.appearances.map(
                        (scene) => (
                          <div
                            className="cb-scene"
                            key={scene.id}
                          >
                            <span>
                              {String(
                                scene.number
                              ).padStart(2, "0")}
                            </span>

                            {scene.heading ||
                              "Untitled scene"}
                          </div>
                        )
                      )
                    : (
                      <p className="cb-description">
                        No speaking scenes found.
                        Use the character name
                        in screenplay character cues.
                      </p>
                    )}
                </div>
              </>
            )}

            {section === "Psychology" && (
              <>
                <h2 className="cb-section-title">
                  The inner life
                </h2>

                <p className="cb-description">
                  Explore the difference between
                  what the character wants,
                  what they need and what they
                  refuse to confront.
                </p>

                <div className="cb-grid">
                  {field(
                    "desire",
                    "External desire",
                    "What do they consciously want?"
                  )}

                  {field(
                    "need",
                    "Internal need",
                    "What do they actually need?"
                  )}

                  {field(
                    "fear",
                    "Deepest fear",
                    "What are they afraid of losing?"
                  )}

                  {field(
                    "wound",
                    "Emotional wound",
                    "What past experience still affects them?"
                  )}

                  {field(
                    "flaw",
                    "Character flaw",
                    "What behaviour makes things worse?"
                  )}

                  {field(
                    "secret",
                    "Secret",
                    "What are they hiding, and from whom?"
                  )}

                  {field(
                    "contradiction",
                    "Inner contradiction",
                    "Where do their actions contradict their beliefs?"
                  )}

                  {field(
                    "belief",
                    "Worldview",
                    "What do they believe about life and people?"
                  )}

                  <div className="cb-wide">
                    {field(
                      "motivation",
                      "Core motivation",
                      "What drives their decisions?"
                    )}
                  </div>
                </div>
              </>
            )}

            {section === "Character arc" && (
              <>
                <h2 className="cb-section-title">
                  Character journey
                </h2>

                <p className="cb-description">
                  Track the character's emotional
                  and psychological journey throughout
                  the narrative.
                </p>

                {field(
                  "arcStart",
                  "01. Beginning",
                  "Who are they when the story begins?"
                )}

                {field(
                  "arcConflict",
                  "02. Conflict",
                  "What disrupts their existing life?"
                )}

                {field(
                  "arcTurningPoint",
                  "03. Turning points",
                  "Which events change their direction?"
                )}

                {field(
                  "arcClimax",
                  "04. Climactic decision",
                  "What difficult choice must they make?"
                )}

                {field(
                  "arcEnd",
                  "05. Ending",
                  "Where do they end emotionally?"
                )}

                {field(
                  "transformation",
                  "06. Transformation",
                  "What changes? What remains unchanged?"
                )}
              </>
            )}

            {section === "Relationships" && (
              <>
                <h2 className="cb-section-title">
                  Relationships
                </h2>

                <p className="cb-description">
                  Develop the emotional dynamics
                  between this character and the
                  other people in the story.
                </p>

                <button
                  className="cb-btn cb-btn-accent"
                  onClick={addRelationship}
                >
                  <Plus size={15} />
                  Add relationship
                </button>

                {current.relationships.map(
                  (relationship, index) => (
                    <div
                      className="cb-relationship"
                      key={relationship.id}
                    >
                      <div className="cb-relationship-header">
                        Relationship {index + 1}

                        <button
                          className="cb-btn cb-danger"
                          title="Remove relationship"
                          onClick={() =>
                            patch({
                              relationships:
                                current.relationships.filter(
                                  (item) =>
                                    item.id !==
                                    relationship.id
                                ),
                            })
                          }
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>

                      <div className="cb-grid">
                        <label className="cb-field">
                          <span>Character</span>

                          <select
                            value={
                              relationship.characterId
                            }
                            onChange={(event) =>
                              updateRelationship(
                                relationship.id,
                                {
                                  characterId:
                                    event.target.value,
                                }
                              )
                            }
                          >
                            <option value="">
                              Select character
                            </option>

                            {characters
                              .filter(
                                (character) =>
                                  character.id !==
                                  current.id
                              )
                              .map((character) => (
                                <option
                                  key={character.id}
                                  value={character.id}
                                >
                                  {character.name ||
                                    "Untitled"}
                                </option>
                              ))}
                          </select>
                        </label>

                        <label className="cb-field">
                          <span>Relationship type</span>

                          <input
                            value={relationship.type}
                            placeholder="Spouse, friend, sibling..."
                            onChange={(event) =>
                              updateRelationship(
                                relationship.id,
                                {
                                  type:
                                    event.target.value,
                                }
                              )
                            }
                          />
                        </label>

                        <label className="cb-field cb-wide">
                          <span>Emotional dynamic</span>

                          <textarea
                            value={
                              relationship.dynamic
                            }
                            onChange={(event) =>
                              updateRelationship(
                                relationship.id,
                                {
                                  dynamic:
                                    event.target.value,
                                }
                              )
                            }
                          />
                        </label>

                        <label className="cb-field">
                          <span>Underlying conflict</span>

                          <textarea
                            value={
                              relationship.conflict
                            }
                            onChange={(event) =>
                              updateRelationship(
                                relationship.id,
                                {
                                  conflict:
                                    event.target.value,
                                }
                              )
                            }
                          />
                        </label>

                        <label className="cb-field">
                          <span>Relationship evolution</span>

                          <textarea
                            value={
                              relationship.evolution
                            }
                            onChange={(event) =>
                              updateRelationship(
                                relationship.id,
                                {
                                  evolution:
                                    event.target.value,
                                }
                              )
                            }
                          />
                        </label>
                      </div>
                    </div>
                  )
                )}
              </>
            )}

            {section === "Dialogue" && (
              <>
                <h2 className="cb-section-title">
                  Finding the character's voice
                </h2>

                <p className="cb-description">
                  Define how the character speaks,
                  what they avoid saying and
                  how their language reflects
                  their circumstances.
                </p>

                <div className="cb-grid">
                  {field(
                    "language",
                    "Language and dialect",
                    "Kannada, Bengaluru slang, English..."
                  )}

                  {field(
                    "speech",
                    "Speech patterns",
                    "Quiet, hesitant, direct, conversational..."
                  )}

                  {field(
                    "vocabulary",
                    "Vocabulary and expressions",
                    "Words, phrases and habits unique to them."
                  )}

                  {field(
                    "subtext",
                    "Unspoken emotions",
                    "What do they communicate without saying it?"
                  )}

                  <div className="cb-wide">
                    {field(
                      "dialogueSample",
                      "Dialogue samples",
                      "Write sample conversations in the character's natural voice."
                    )}
                  </div>
                </div>
              </>
            )}

            {section === "Notes" && (
              <>
                <h2 className="cb-section-title">
                  Writer's notes
                </h2>

                <p className="cb-description">
                  Observations, inspiration,
                  performance references and
                  anything that does not belong
                  in the structured profile.
                </p>

                {field(
                  "notes",
                  "Additional notes",
                  "Start writing..."
                )}
              </>
            )}
          </div>
        </main>
      )}
    </div>
  );
}