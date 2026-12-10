import { useMemo, useState } from "react";

import {
  BarChart3,
  Clapperboard,
  Users,
  MapPin,
  Package,
  Layers,
  Download,
  Search,
  FileText,
  Plus,
  Trash2,
  Clock,
  MessageSquare,
} from "lucide-react";

import type { Project } from "../model";

import {
  CHARACTER_KEY,
  readCharacters,
} from "./CharacterBible";

import {
  DIRECTOR_KEY,
} from "./DirectorNotebook";

export const BREAKDOWN_KEY =
  "scriptBreakdown.v1";

const categories = [
  "Props",
  "Costumes",
  "Makeup",
  "Vehicles",
  "Extras",
  "Animals",
  "Stunts",
  "Special effects",
  "Visual effects",
  "Special equipment",
  "Set dressing",
  "Other",
] as const;

type Category =
  typeof categories[number];

type ProductionElement = {
  id: string;
  category: Category;
  name: string;
  quantity: string;
  notes: string;
};

type SceneBreakdown = {
  locationOverride: string;
  environmentOverride: string;
  timeOverride: string;
  cast: string[];
  elements: ProductionElement[];
  notes: string;
  reviewed: boolean;
};

type BreakdownData = {
  version: number;
  scenes: Record<
    string,
    SceneBreakdown
  >;
};

type SceneReport = {
  id: string;
  number: number;
  heading: string;
  environment: string;
  location: string;
  time: string;
  cast: string[];
  speakers: string[];
  dialogueWords: number;
  dialogueBlocks: number;
  actionWords: number;
  totalWords: number;
  elements: ProductionElement[];
  reviewed: boolean;
};

type CastReport = {
  name: string;
  scenes: string[];
  sceneNumbers: number[];
  dialogueBlocks: number;
  dialogueWords: number;
};

type LocationReport = {
  name: string;
  scenes: SceneReport[];
};

type ContinuityNotes = {
  emotionalContinuity?: string;
  physicalContinuity?: string;
  wardrobe?: string;
  props?: string;
};

interface Props {
  project: Project;
  value: string;
  onChange: (value: string) => void;
  onNavigateScene: (id: string) => void;
}

const tabs = [
  {
    name: "Overview",
    icon: BarChart3,
  },
  {
    name: "Scenes",
    icon: Clapperboard,
  },
  {
    name: "Cast",
    icon: Users,
  },
  {
    name: "Locations",
    icon: MapPin,
  },
  {
    name: "Production elements",
    icon: Package,
  },
  {
    name: "Continuity",
    icon: Layers,
  },
];

const timeOfDay = [
  "DAY",
  "NIGHT",
  "MORNING",
  "AFTERNOON",
  "EVENING",
  "DAWN",
  "DUSK",
  "SUNRISE",
  "SUNSET",
  "MIDNIGHT",
  "CONTINUOUS",
  "LATER",
  "SAME TIME",
  "MAGIC HOUR",
  "ಹಗಲು",
  "ರಾತ್ರಿ",
  "ಬೆಳಗ್ಗೆ",
  "ಬೆಳಿಗ್ಗೆ",
  "ಮಧ್ಯಾಹ್ನ",
  "ಸಂಜೆ",
];

const categoryColors: Record<
  Category,
  string
> = {
  Props: "#bda272",
  Costumes: "#b981a9",
  Makeup: "#ce9b8c",
  Vehicles: "#779abd",
  Extras: "#a597bf",
  Animals: "#85ac87",
  Stunts: "#d18282",
  "Special effects": "#c8a072",
  "Visual effects": "#8792c7",
  "Special equipment": "#7da6ab",
  "Set dressing": "#91a77b",
  Other: "#9698a2",
};

function emptyScene(): SceneBreakdown {
  return {
    locationOverride: "",
    environmentOverride: "",
    timeOverride: "",
    cast: [],
    elements: [],
    notes: "",
    reviewed: false,
  };
}

function readBreakdown(
  value: string
): BreakdownData {
  try {
    const parsed = JSON.parse(value);

    if (
      parsed &&
      typeof parsed.scenes === "object" &&
      parsed.scenes !== null &&
      !Array.isArray(parsed.scenes)
    ) {
      return {
        version: 1,
        scenes: parsed.scenes,
      };
    }
  } catch {
    // Start with an empty breakdown.
  }

  return {
    version: 1,
    scenes: {},
  };
}

function normalizeName(
  value: string
): string {
  return value
    .normalize("NFC")
    .replace(/\([^)]*\)/g, "")
    .trim()
    .replace(/\s+/g, " ")
    .toUpperCase();
}

function countWords(
  text: string
): number {
  return text
    .trim()
    .split(/\s+/u)
    .filter(Boolean)
    .length;
}

function parseHeading(
  rawHeading: string
) {
  let heading = rawHeading
    .normalize("NFC")
    .trim()
    .toUpperCase();

  let environment = "UNSPECIFIED";

  const prefixes = [
    {
      regex:
        /^(?:INT\.?\s*\/\s*EXT\.?|EXT\.?\s*\/\s*INT\.?|I\/E\.?)(?=\s|$)\s*/,
      type: "INT/EXT",
    },
    {
      regex:
        /^INT\.?(?=\s|$)\s*/,
      type: "INT",
    },
    {
      regex:
        /^EXT\.?(?=\s|$)\s*/,
      type: "EXT",
    },
  ];

  for (const prefix of prefixes) {
    if (prefix.regex.test(heading)) {
      environment = prefix.type;

      heading = heading
        .replace(prefix.regex, "")
        .trim();

      break;
    }
  }

  const parts = heading
    .split(/\s+[-–—]\s+|[-–—](?=\s)/u)
    .map((part) => part.trim())
    .filter(Boolean);

  let time = "UNSPECIFIED";

  const last = parts[
    parts.length - 1
  ];

  if (
    parts.length > 1 &&
    timeOfDay.includes(last)
  ) {
    time = last;
    parts.pop();
  }

  const location =
    parts.join(" - ").trim() ||
    "UNSPECIFIED";

  return {
    environment,
    location,
    time,
  };
}

function buildReports(
  project: Project,
  breakdown: BreakdownData
) {
  const castMap =
    new Map<string, CastReport>();

  const locations =
    new Map<string, LocationReport>();

  const scenes: SceneReport[] =
    project.scenes.map(
      (scene, index) => {
        const metadata = {
          ...emptyScene(),
          ...breakdown.scenes[scene.id],
        };

        const parsed =
          parseHeading(scene.heading);

        const speaking = new Set<string>();

        const sceneCast = new Set<string>(
          metadata.cast
            .map(normalizeName)
            .filter(Boolean)
        );

        let activeSpeaker = "";

        let dialogueWords = 0;
        let dialogueBlocks = 0;
        let actionWords = 0;
        let totalWords = 0;

        const sceneDialogue =
          new Map<
            string,
            {
              words: number;
              blocks: number;
            }
          >();

        scene.blocks.forEach((block) => {
          if (
            block.type !== "Marker"
          ) {
            totalWords +=
              countWords(block.text);
          }

          if (
            block.type === "Character"
          ) {
            activeSpeaker =
              normalizeName(block.text);

            if (activeSpeaker) {
              sceneCast.add(activeSpeaker);
              speaking.add(activeSpeaker);
            }

            return;
          }

          if (
            block.type === "Dialogue"
          ) {
            const words =
              countWords(block.text);

            if (!words) return;

            dialogueWords += words;
            dialogueBlocks++;

            if (activeSpeaker) {
              const current =
                sceneDialogue.get(
                  activeSpeaker
                ) || {
                  words: 0,
                  blocks: 0,
                };

              current.words += words;
              current.blocks++;

              sceneDialogue.set(
                activeSpeaker,
                current
              );
            }

            return;
          }

          if (
            block.type === "Action"
          ) {
            actionWords +=
              countWords(block.text);
          }

          if (
            block.type !== "Parenthetical" &&
            block.type !== "Marker"
          ) {
            activeSpeaker = "";
          }
        });

        sceneCast.forEach((name) => {
          let report = castMap.get(name);

          if (!report) {
            report = {
              name,
              scenes: [],
              sceneNumbers: [],
              dialogueWords: 0,
              dialogueBlocks: 0,
            };

            castMap.set(name, report);
          }

          report.scenes.push(scene.id);

          report.sceneNumbers.push(
            index + 1
          );

          report.dialogueWords +=
            sceneDialogue.get(name)
              ?.words || 0;

          report.dialogueBlocks +=
            sceneDialogue.get(name)
              ?.blocks || 0;
        });

        const report: SceneReport = {
          id: scene.id,
          number: index + 1,
          heading: scene.heading,
          environment:
            metadata.environmentOverride ||
            parsed.environment,
          location:
            (
              metadata.locationOverride ||
              parsed.location
            )
              .trim()
              .toUpperCase(),
          time:
            metadata.timeOverride ||
            parsed.time,
          cast: [...sceneCast],
          speakers: [...speaking],
          dialogueWords,
          dialogueBlocks,
          actionWords,
          totalWords,
          elements: metadata.elements,
          reviewed: metadata.reviewed,
        };

        const location =
          locations.get(report.location) ||
          {
            name: report.location,
            scenes: [],
          };

        location.scenes.push(report);

        locations.set(
          report.location,
          location
        );

        return report;
      }
    );

  const cast = [...castMap.values()]
    .sort(
      (a, b) =>
        b.scenes.length -
        a.scenes.length ||
        b.dialogueWords -
        a.dialogueWords
    );

  const locationReports = [
    ...locations.values(),
  ].sort(
    (a, b) =>
      b.scenes.length -
      a.scenes.length
  );

  return {
    scenes,
    cast,
    locations: locationReports,
    totalWords: scenes.reduce(
      (total, scene) =>
        total + scene.totalWords,
      0
    ),
    dialogueWords: scenes.reduce(
      (total, scene) =>
        total + scene.dialogueWords,
      0
    ),
    dialogueBlocks: scenes.reduce(
      (total, scene) =>
        total + scene.dialogueBlocks,
      0
    ),
    elements: scenes.flatMap(
      (scene) =>
        scene.elements.map((element) => ({
          ...element,
          sceneId: scene.id,
          sceneNumber: scene.number,
          sceneHeading: scene.heading,
        }))
    ),
  };
}

function readContinuity(
  raw: string
): Record<string, ContinuityNotes> {
  try {
    const parsed = JSON.parse(raw);

    return parsed.scenes || {};
  } catch {
    return {};
  }
}

function csvEscape(value: unknown) {
  let text = String(value ?? "");

  // Prevent spreadsheet formula execution.
  if (/^[\t\r\n ]*[=+\-@]/.test(text)) {
    text = "'" + text;
  }

  return (
    '"' +
    text.replace(/"/g, '""') +
    '"'
  );
}

function downloadCSV(
  filename: string,
  rows: unknown[][]
) {
  const csv = rows
    .map((row) =>
      row.map(csvEscape).join(",")
    )
    .join("\r\n");

  const blob = new Blob(
    ["\uFEFF", csv],
    {
      type: "text/csv;charset=utf-8;",
    }
  );

  const url = URL.createObjectURL(blob);

  const link =
    document.createElement("a");

  link.href = url;
  link.download = filename;
  link.click();

  setTimeout(
    () => URL.revokeObjectURL(url),
    1000
  );
}

export default function ScriptBreakdown({
  project,
  value,
  onChange,
  onNavigateScene,
}: Props) {
  const data = useMemo(
    () => readBreakdown(value),
    [value]
  );

  const report = useMemo(
    () => buildReports(project, data),
    [project, data]
  );

  const characters = readCharacters(
    project.notes?.[CHARACTER_KEY] || ""
  );

  const continuity = readContinuity(
    project.notes?.[DIRECTOR_KEY] || ""
  );

  const [tab, setTab] =
    useState("Overview");

  const [search, setSearch] =
    useState("");

  const [
    selectedSceneId,
    setSelectedSceneId,
  ] = useState(
    project.scenes[0]?.id || ""
  );

  const [environment, setEnvironment] =
    useState("All");

  const [timeFilter, setTimeFilter] =
    useState("All");

  const [
    categoryFilter,
    setCategoryFilter,
  ] = useState("All");

  const [castInput, setCastInput] =
    useState("");

  const selected =
    report.scenes.find(
      (scene) =>
        scene.id === selectedSceneId
    ) || report.scenes[0];

  const selectedMetadata = {
    ...emptyScene(),
    ...data.scenes[
      selected?.id || ""
    ],
  };

  const filteredScenes =
    report.scenes.filter(
      (scene) =>
        [
          scene.heading,
          scene.location,
          scene.time,
          scene.cast.join(" "),
          String(scene.number),
        ]
          .join(" ")
          .toLowerCase()
          .includes(
            search.toLowerCase()
          ) &&
        (
          environment === "All" ||
          scene.environment ===
            environment
        ) &&
        (
          timeFilter === "All" ||
          scene.time === timeFilter
        )
    );

  const filteredCast =
    report.cast.filter(
      (character) =>
        character.name
          .toLowerCase()
          .includes(
            search.toLowerCase()
          )
    );

  const filteredLocations =
    report.locations.filter(
      (location) =>
        location.name
          .toLowerCase()
          .includes(
            search.toLowerCase()
          )
    );

  const filteredElements =
    report.elements.filter(
      (element) =>
        (
          categoryFilter === "All" ||
          element.category ===
            categoryFilter
        ) &&
        [
          element.name,
          element.category,
          element.notes,
          element.sceneHeading,
        ]
          .join(" ")
          .toLowerCase()
          .includes(
            search.toLowerCase()
          )
    );

  const reviewedCount =
    report.scenes.filter(
      (scene) => scene.reviewed
    ).length;

  const speakingCount =
    new Set(
      report.scenes.flatMap(
        (scene) => scene.speakers
      )
    ).size;

  const environmentStats = [
    "INT",
    "EXT",
    "INT/EXT",
    "UNSPECIFIED",
  ].map((type) => ({
    type,
    count: report.scenes.filter(
      (scene) =>
        scene.environment === type
    ).length,
  }));

  const timeStats = [
    ...new Set(
      report.scenes.map(
        (scene) => scene.time
      )
    ),
  ].map((time) => ({
    time,
    count: report.scenes.filter(
      (scene) => scene.time === time
    ).length,
  })).sort(
    (a, b) => b.count - a.count
  );

  const knownCast = [
    ...new Set([
      ...characters.map(
        (character) =>
          normalizeName(character.name)
      ),
      ...report.cast.map(
        (character) => character.name
      ),
    ]),
  ].filter(Boolean).sort(
    (a, b) => a.localeCompare(b)
  );

  function patchScene(
    id: string,
    changes: Partial<SceneBreakdown>
  ) {
    if (!id) return;

    onChange(
      JSON.stringify({
        ...data,
        scenes: {
          ...data.scenes,
          [id]: {
            ...emptyScene(),
            ...data.scenes[id],
            ...changes,
          },
        },
      })
    );
  }

  function addCast(name: string) {
    if (!selected) return;

    const normalized =
      normalizeName(name);

    if (!normalized) return;

    if (
      selectedMetadata.cast.includes(
        normalized
      ) ||
      selected.speakers.includes(
        normalized
      )
    ) {
      return;
    }

    patchScene(selected.id, {
      cast: [
        ...selectedMetadata.cast,
        normalized,
      ],
    });

    setCastInput("");
  }

  function addElement() {
    if (!selected) return;

    patchScene(selected.id, {
      elements: [
        ...selectedMetadata.elements,
        {
          id: crypto.randomUUID(),
          category: "Props",
          name: "",
          quantity: "1",
          notes: "",
        },
      ],
    });
  }

  function patchElement(
    id: string,
    changes: Partial<ProductionElement>
  ) {
    if (!selected) return;

    patchScene(selected.id, {
      elements:
        selectedMetadata.elements.map(
          (element) =>
            element.id === id
              ? {
                  ...element,
                  ...changes,
                }
              : element
        ),
    });
  }

  function removeElement(id: string) {
    if (!selected) return;

    if (
      !window.confirm(
        "Remove this production element?"
      )
    ) {
      return;
    }

    patchScene(selected.id, {
      elements:
        selectedMetadata.elements.filter(
          (element) =>
            element.id !== id
        ),
    });
  }

  function exportReport(
    type:
      | "scenes"
      | "cast"
      | "locations"
      | "elements"
      | "continuity"
  ) {
    const filename =
      `${project.title || "Project"} - ${type}.csv`;

    if (type === "scenes") {
      downloadCSV(filename, [
        [
          "Scene",
          "Heading",
          "INT/EXT",
          "Location",
          "Time",
          "Cast",
          "Speaking characters",
          "Dialogue words",
          "Action words",
          "Total words",
          "Production elements",
          "Reviewed",
          "Notes",
        ],
        ...report.scenes.map(
          (scene) => [
            scene.number,
            scene.heading,
            scene.environment,
            scene.location,
            scene.time,
            scene.cast.join("; "),
            scene.speakers.join("; "),
            scene.dialogueWords,
            scene.actionWords,
            scene.totalWords,
            scene.elements
              .map(
                (element) =>
                  element.name
              )
              .join("; "),
            scene.reviewed
              ? "Yes"
              : "No",
            data.scenes[scene.id]
              ?.notes || "",
          ]
        ),
      ]);

      return;
    }

    if (type === "cast") {
      downloadCSV(filename, [
        [
          "Character",
          "Scenes",
          "Scene numbers",
          "Dialogue blocks",
          "Dialogue words",
          "Dialogue share (%)",
        ],
        ...report.cast.map(
          (character) => [
            character.name,
            character.scenes.length,
            character.sceneNumbers.join(
              ", "
            ),
            character.dialogueBlocks,
            character.dialogueWords,
            report.dialogueWords
              ? (
                  (
                    character.dialogueWords /
                    report.dialogueWords
                  ) * 100
                ).toFixed(1)
              : "0",
          ]
        ),
      ]);

      return;
    }

    if (type === "locations") {
      downloadCSV(filename, [
        [
          "Location",
          "Scenes",
          "Scene numbers",
          "Environments",
          "Times of day",
        ],
        ...report.locations.map(
          (location) => [
            location.name,
            location.scenes.length,
            location.scenes
              .map(
                (scene) => scene.number
              )
              .join(", "),
            [
              ...new Set(
                location.scenes.map(
                  (scene) =>
                    scene.environment
                )
              ),
            ].join("; "),
            [
              ...new Set(
                location.scenes.map(
                  (scene) => scene.time
                )
              ),
            ].join("; "),
          ]
        ),
      ]);

      return;
    }

    if (type === "elements") {
      downloadCSV(filename, [
        [
          "Scene",
          "Heading",
          "Category",
          "Element",
          "Quantity",
          "Notes",
        ],
        ...report.elements.map(
          (element) => [
            element.sceneNumber,
            element.sceneHeading,
            element.category,
            element.name,
            element.quantity,
            element.notes,
          ]
        ),
      ]);

      return;
    }

    downloadCSV(filename, [
      [
        "Scene",
        "Heading",
        "Emotional continuity",
        "Physical continuity",
        "Wardrobe",
        "Props",
      ],
      ...report.scenes.map(
        (scene) => {
          const notes =
            continuity[scene.id] || {};

          return [
            scene.number,
            scene.heading,
            notes.emotionalContinuity,
            notes.physicalContinuity,
            notes.wardrobe,
            notes.props,
          ];
        }
      ),
    ]);
  }

  function stat(
    label: string,
    number: string | number,
    description?: string
  ) {
    return (
      <div className="sb-stat">
        <span>{label}</span>

        <strong>
          {typeof number === "number"
            ? number.toLocaleString("en-IN")
            : number}
        </strong>

        {description && (
          <small>{description}</small>
        )}
      </div>
    );
  }

  function bar(
    label: string,
    count: number,
    total: number,
    color = "#bda272"
  ) {
    const percent = total
      ? (count / total) * 100
      : 0;

    return (
      <div
        className="sb-bar-row"
        key={label}
      >
        <div className="sb-bar-label">
          <span>{label}</span>

          <span>
            {count} ·{" "}
            {percent.toFixed(1)}%
          </span>
        </div>

        <div className="sb-bar-track">
          <div
            style={{
              width: `${Math.min(
                percent,
                100
              )}%`,
              background: color,
            }}
          />
        </div>
      </div>
    );
  }

  function switchTab(name: string) {
    setTab(name);
    setSearch("");
  }

  function openBreakdown(id: string) {
    setSelectedSceneId(id);
    setCastInput("");
    switchTab("Scenes");
  }

  return (
    <div className="sb-root">
      <style>{`
        .sb-root {
          --sb-bg: #141518;
          --sb-panel: #191a1e;
          --sb-card: #232429;
          --sb-border: #32333b;
          --sb-text: #e7e7eb;
          --sb-muted: #9698a2;
          --sb-accent: #c8ae7e;

          height: 100%;
          width: 100%;
          flex: 1;
          min-width: 0;
          min-height: 0;
          display: flex;
          flex-direction: column;
          background: var(--sb-bg);
          color: var(--sb-text);
          overflow: hidden;
        }

        .sb-root * {
          box-sizing: border-box;
        }

        .sb-root input,
        .sb-root textarea,
        .sb-root select,
        .sb-root button {
          font-family: inherit;
        }

        .sb-header {
          padding: 25px 28px;
          border-bottom: 1px solid var(--sb-border);
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 15px;
        }

        .sb-header h1 {
          margin: 8px 0;
          font-size: 27px;
          font-weight: 500;
          color: var(--sb-text);
        }

        .sb-eyebrow {
          letter-spacing: 1.8px;
          text-transform: uppercase;
          color: var(--sb-muted);
          font-size: 10px;
          font-weight: 600;
        }

        .sb-description {
          font-size: 12px;
          color: var(--sb-muted);
          line-height: 1.8;
          margin: 0;
        }

        .sb-button {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 7px;
          background: var(--sb-card);
          color: var(--sb-text);
          border: 1px solid var(--sb-border);
          border-radius: 5px;
          padding: 9px 12px;
          font-size: 12px;
          cursor: pointer;
        }

        .sb-button:hover {
          border-color: var(--sb-accent);
        }

        .sb-primary {
          background: var(--sb-accent);
          color: #171717;
          border-color: var(--sb-accent);
        }

        .sb-danger {
          color: #e39a9a;
        }

        .sb-tabs {
          display: flex;
          flex-shrink: 0;
          overflow-x: auto;
          gap: 24px;
          padding: 0 27px;
          border-bottom: 1px solid var(--sb-border);
        }

        .sb-tab {
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 16px 0 14px;
          flex-shrink: 0;
          white-space: nowrap;
          background: transparent;
          border: 0;
          border-bottom: 2px solid transparent;
          color: var(--sb-muted);
          font-size: 12px;
          cursor: pointer;
        }

        .sb-tab.active {
          color: var(--sb-accent);
          border-bottom-color: var(--sb-accent);
        }

        .sb-content {
          flex: 1;
          min-height: 0;
          min-width: 0;
          overflow-y: auto;
          overflow-x: hidden;
          padding: 25px;
        }

        .sb-stats {
          display: grid;
          grid-template-columns:
            repeat(4, minmax(0, 1fr));
          gap: 13px;
          margin-bottom: 20px;
        }

        .sb-stat {
          border: 1px solid var(--sb-border);
          background: var(--sb-panel);
          border-radius: 7px;
          padding: 19px;
        }

        .sb-stat > span {
          display: block;
          font-size: 11px;
          color: var(--sb-muted);
        }

        .sb-stat strong {
          display: block;
          margin: 13px 0 5px;
          font-size: 29px;
          font-weight: 400;
          color: var(--sb-accent);
        }

        .sb-stat small {
          font-size: 10px;
          color: var(--sb-muted);
        }

        .sb-grid {
          display: grid;
          grid-template-columns:
            repeat(2, minmax(0, 1fr));
          gap: 16px;
          margin-bottom: 20px;
        }

        .sb-panel {
          min-width: 0;
          background: var(--sb-panel);
          border: 1px solid var(--sb-border);
          border-radius: 7px;
          padding: 20px;
          margin-bottom: 16px;
        }

        .sb-panel h2 {
          font-size: 16px;
          font-weight: 500;
          color: var(--sb-text);
          margin: 0 0 20px;
        }

        .sb-bar-row {
          margin-bottom: 15px;
        }

        .sb-bar-label {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          font-size: 12px;
          margin-bottom: 7px;
        }

        .sb-bar-label span:last-child {
          color: var(--sb-muted);
          white-space: nowrap;
          font-size: 11px;
        }

        .sb-bar-track {
          height: 7px;
          border-radius: 4px;
          background: #33343b;
          overflow: hidden;
        }

        .sb-bar-track > div {
          height: 100%;
          border-radius: 4px;
        }

        .sb-toolbar {
          display: flex;
          align-items: center;
          gap: 9px;
          flex-wrap: wrap;
          margin-bottom: 20px;
        }

        .sb-search {
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 9px 11px;
          border: 1px solid var(--sb-border);
          background: var(--sb-panel);
          border-radius: 5px;
          color: var(--sb-muted);
        }

        .sb-search input {
          background: transparent;
          border: 0;
          outline: none;
          color: var(--sb-text);
          width: 180px;
          font-size: 12px;
        }

        .sb-select {
          color: var(--sb-text);
          background: var(--sb-panel);
          border: 1px solid var(--sb-border);
          border-radius: 5px;
          padding: 9px 12px;
          font-size: 12px;
        }

        .sb-table-wrap {
          width: 100%;
          overflow-x: auto;
          background: var(--sb-panel);
          border: 1px solid var(--sb-border);
          border-radius: 6px;
        }

        .sb-table {
          border-collapse: collapse;
          width: 100%;
          text-align: left;
          font-size: 12px;
        }

        .sb-table th {
          color: var(--sb-muted);
          background: var(--sb-card);
          padding: 13px;
          font-size: 10px;
          letter-spacing: .5px;
          font-weight: 500;
          text-transform: uppercase;
          white-space: nowrap;
        }

        .sb-table td {
          padding: 13px;
          border-top: 1px solid var(--sb-border);
          vertical-align: top;
          line-height: 1.7;
          overflow-wrap: anywhere;
        }

        .sb-table tbody tr:hover {
          background: #202126;
        }

        .sb-table tr.selected {
          background: #2b2823;
        }

        .sb-link {
          background: transparent;
          border: 0;
          padding: 0;
          text-align: left;
          color: var(--sb-accent);
          font-size: 12px;
          cursor: pointer;
        }

        .sb-link:hover {
          text-decoration: underline;
        }

        .sb-chip {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          border: 1px solid var(--sb-border);
          border-radius: 4px;
          padding: 4px 7px;
          font-size: 10px;
          background: var(--sb-card);
          white-space: nowrap;
          margin: 2px;
        }

        .sb-chip button {
          background: transparent;
          border: 0;
          color: var(--sb-muted);
          cursor: pointer;
          display: inline-flex;
          padding: 0;
        }

        .sb-heading {
          color: var(--sb-accent);
          font-size: 13px;
          font-weight: 600;
          line-height: 1.7;
        }

        .sb-scene-layout {
          display: flex;
          align-items: flex-start;
          gap: 18px;
        }

        .sb-scene-list {
          flex: 1;
          min-width: 0;
        }

        .sb-inspector {
          width: 350px;
          flex-shrink: 0;
        }

        .sb-field {
          display: flex;
          flex-direction: column;
          gap: 7px;
          font-size: 12px;
          margin-bottom: 15px;
          min-width: 0;
        }

        .sb-field > span {
          color: #bfc1c8;
        }

        .sb-field input,
        .sb-field select,
        .sb-field textarea {
          width: 100%;
          min-width: 0;
          color: var(--sb-text);
          background: var(--sb-bg);
          padding: 10px;
          border: 1px solid var(--sb-border);
          border-radius: 5px;
          font-size: 12px;
          line-height: 1.6;
          outline: none;
        }

        .sb-field input:focus,
        .sb-field select:focus,
        .sb-field textarea:focus {
          border-color: var(--sb-accent);
        }

        .sb-field textarea {
          min-height: 85px;
          resize: vertical;
        }

        .sb-section-title {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 10px;
          margin: 22px 0 13px;
          padding-top: 17px;
          border-top: 1px solid var(--sb-border);
        }

        .sb-section-title h3 {
          font-size: 13px;
          font-weight: 500;
          margin: 0;
        }

        .sb-element {
          border: 1px solid var(--sb-border);
          background: var(--sb-card);
          border-radius: 5px;
          padding: 13px;
          margin-bottom: 11px;
        }

        .sb-row {
          display: flex;
          align-items: center;
          gap: 8px;
          flex-wrap: wrap;
        }

        .sb-check {
          display: flex;
          align-items: center;
          gap: 8px;
          margin-top: 17px;
          font-size: 12px;
          color: var(--sb-muted);
        }

        .sb-check input {
          accent-color: var(--sb-accent);
        }

        .sb-empty {
          text-align: center;
          color: var(--sb-muted);
          padding: 35px 15px;
          font-size: 13px;
          line-height: 1.8;
        }

        .sb-continuity {
          white-space: pre-wrap;
          overflow-wrap: anywhere;
          font-size: 12px;
          color: var(--sb-muted);
          line-height: 1.8;
        }

        .sb-continuity strong {
          display: block;
          color: var(--sb-text);
          font-size: 11px;
          margin: 12px 0 5px;
          font-weight: 500;
        }

        @media (max-width: 1200px) {
          .sb-scene-layout {
            flex-direction: column;
          }

          .sb-scene-list,
          .sb-inspector {
            width: 100%;
          }

          .sb-stats {
            grid-template-columns:
              repeat(2, minmax(0, 1fr));
          }
        }

        @media (max-width: 650px) {
          .sb-content {
            padding: 15px;
          }

          .sb-grid {
            grid-template-columns: 1fr;
          }

          .sb-header {
            padding: 18px;
          }
        }
      `}</style>

      <header className="sb-header">
        <div>
          <div className="sb-eyebrow">
            Production planning
          </div>

          <h1>Screenplay Breakdown</h1>

          <p className="sb-description">
            Analyse the script and prepare
            production reports.
          </p>
        </div>

        <button
          className="sb-button"
          onClick={() =>
            exportReport("scenes")
          }
        >
          <Download size={15} />
          Export scene report
        </button>
      </header>

      <nav className="sb-tabs">
        {tabs.map(
          ({ name, icon: Icon }) => (
            <button
              key={name}
              className={
                "sb-tab " +
                (
                  tab === name
                    ? "active"
                    : ""
                )
              }
              onClick={() =>
                switchTab(name)
              }
            >
              <Icon size={16} />
              {name}
            </button>
          )
        )}
      </nav>

      <main className="sb-content">

        {/* OVERVIEW */}

        {tab === "Overview" && (
          <>
            <div className="sb-stats">
              {stat(
                "Total scenes",
                report.scenes.length
              )}

              {stat(
                "Speaking characters",
                speakingCount
              )}

              {stat(
                "Script locations",
                report.locations.filter(
                  (location) =>
                    location.name !==
                      "UNSPECIFIED"
                ).length
              )}

              {stat(
                "Dialogue words",
                report.dialogueWords
              )}

              {stat(
                "Total cast",
                report.cast.length,
                "Includes manual cast tags"
              )}

              {stat(
                "Script words",
                report.totalWords
              )}

              {stat(
                "Production elements",
                report.elements.length
              )}

              {stat(
                "Breakdown reviewed",
                `${reviewedCount}/${report.scenes.length}`
              )}
            </div>

            <div className="sb-grid">
              <section className="sb-panel">
                <h2>Interior / Exterior</h2>

                {environmentStats.map(
                  (item, index) =>
                    bar(
                      item.type,
                      item.count,
                      report.scenes.length,
                      [
                        "#bda272",
                        "#799abd",
                        "#a38dbb",
                        "#858791",
                      ][index]
                    )
                )}
              </section>

              <section className="sb-panel">
                <h2>Time of day</h2>

                {timeStats.map(
                  (item) =>
                    bar(
                      item.time,
                      item.count,
                      report.scenes.length,
                      "#799abd"
                    )
                )}

                {!timeStats.length && (
                  <p className="sb-description">
                    No scenes available.
                  </p>
                )}
              </section>

              <section className="sb-panel">
                <h2>Dialogue distribution</h2>

                {report.cast
                  .filter(
                    (character) =>
                      character.dialogueWords > 0
                  )
                  .sort(
                    (a, b) =>
                      b.dialogueWords -
                      a.dialogueWords
                  )
                  .map((character) =>
                    bar(
                      character.name,
                      character.dialogueWords,
                      report.dialogueWords
                    )
                  )}

                {!report.dialogueWords && (
                  <p className="sb-description">
                    No dialogue written yet.
                  </p>
                )}
              </section>

              <section className="sb-panel">
                <h2>Character appearances</h2>

                {report.cast.map(
                  (character) =>
                    bar(
                      character.name,
                      character.scenes.length,
                      report.scenes.length,
                      "#85a992"
                    )
                )}

                {!report.cast.length && (
                  <p className="sb-description">
                    No characters detected yet.
                  </p>
                )}
              </section>
            </div>

            <section className="sb-panel">
              <h2>Production requirements</h2>

              {categories.map((category) =>
                bar(
                  category,
                  report.elements.filter(
                    (element) =>
                      element.category === category
                  ).length,
                  report.elements.length,
                  categoryColors[category]
                )
              )}
            </section>

            <section className="sb-panel">
              <h2>Export production reports</h2>

              <div className="sb-row">
                {(
                  [
                    "scenes",
                    "cast",
                    "locations",
                    "elements",
                    "continuity",
                  ] as const
                ).map((type) => (
                  <button
                    className="sb-button"
                    key={type}
                    onClick={() =>
                      exportReport(type)
                    }
                  >
                    <Download size={14} />

                    {type.charAt(0)
                      .toUpperCase() +
                      type.slice(1)} CSV
                  </button>
                ))}
              </div>
            </section>
          </>
        )}

        {/* SEARCH AND FILTERS */}

        {tab !== "Overview" &&
          tab !== "Continuity" && (
            <div className="sb-toolbar">
              <div className="sb-search">
                <Search size={15} />

                <input
                  value={search}
                  placeholder="Search report..."
                  onChange={(e) =>
                    setSearch(e.target.value)
                  }
                />
              </div>

              {tab === "Scenes" && (
                <>
                  <select
                    className="sb-select"
                    value={environment}
                    onChange={(e) =>
                      setEnvironment(
                        e.target.value
                      )
                    }
                  >
                    {[
                      "All",
                      "INT",
                      "EXT",
                      "INT/EXT",
                      "UNSPECIFIED",
                    ].map((item) => (
                      <option key={item}>
                        {item}
                      </option>
                    ))}
                  </select>

                  <select
                    className="sb-select"
                    value={timeFilter}
                    onChange={(e) =>
                      setTimeFilter(
                        e.target.value
                      )
                    }
                  >
                    <option value="All">
                      All times
                    </option>

                    {timeStats.map(
                      ({ time }) => (
                        <option key={time}>
                          {time}
                        </option>
                      )
                    )}
                  </select>
                </>
              )}

              {tab === "Production elements" && (
                <select
                  className="sb-select"
                  value={categoryFilter}
                  onChange={(e) =>
                    setCategoryFilter(
                      e.target.value
                    )
                  }
                >
                  <option value="All">
                    All categories
                  </option>

                  {categories.map(
                    (category) => (
                      <option key={category}>
                        {category}
                      </option>
                    )
                  )}
                </select>
              )}
            </div>
          )}

        {/* SCENE BREAKDOWN */}

        {tab === "Scenes" && (
          <div className="sb-scene-layout">
            <div className="sb-scene-list">
              <div className="sb-table-wrap">
                <table className="sb-table">
                  <thead>
                    <tr>
                      <th>Scene</th>
                      <th>Heading</th>
                      <th>Type</th>
                      <th>Time</th>
                      <th>Cast</th>
                      <th>Status</th>
                    </tr>
                  </thead>

                  <tbody>
                    {filteredScenes.map(
                      (scene) => (
                        <tr
                          key={scene.id}
                          className={
                            selected?.id ===
                            scene.id
                              ? "selected"
                              : ""
                          }
                        >
                          <td>
                            {String(
                              scene.number
                            ).padStart(2, "0")}
                          </td>

                          <td>
                            <button
                              className="sb-link"
                              onClick={() =>
                                openBreakdown(
                                  scene.id
                                )
                              }
                            >
                              {scene.heading ||
                                "Untitled scene"}
                            </button>
                          </td>

                          <td>
                            {scene.environment}
                          </td>

                          <td>{scene.time}</td>

                          <td>
                            {scene.cast.length}
                          </td>

                          <td>
                            <span
                              style={{
                                color:
                                  scene.reviewed
                                    ? "#85ac87"
                                    : "#9698a2",
                              }}
                            >
                              {scene.reviewed
                                ? "Reviewed"
                                : "Pending"}
                            </span>
                          </td>
                        </tr>
                      )
                    )}
                  </tbody>
                </table>

                {!filteredScenes.length && (
                  <div className="sb-empty">
                    No matching scenes.
                  </div>
                )}
              </div>
            </div>

            {selected && (
              <aside className="sb-inspector">
                <section className="sb-panel">
                  <div className="sb-eyebrow">
                    Scene {selected.number}
                  </div>

                  <p className="sb-heading">
                    {selected.heading ||
                      "Untitled scene"}
                  </p>

                  <button
                    className="sb-button"
                    onClick={() =>
                      onNavigateScene(
                        selected.id
                      )
                    }
                  >
                    <FileText size={14} />
                    Open screenplay
                  </button>

                  <div className="sb-section-title">
                    <h3>Scene classification</h3>
                  </div>

                  <label className="sb-field">
                    <span>Location override</span>

                    <input
                      value={
                        selectedMetadata
                          .locationOverride
                      }
                      placeholder={
                        selected.location
                      }
                      onChange={(e) =>
                        patchScene(
                          selected.id,
                          {
                            locationOverride:
                              e.target.value,
                          }
                        )
                      }
                    />
                  </label>

                  <label className="sb-field">
                    <span>Environment</span>

                    <select
                      value={
                        selectedMetadata
                          .environmentOverride
                      }
                      onChange={(e) =>
                        patchScene(
                          selected.id,
                          {
                            environmentOverride:
                              e.target.value,
                          }
                        )
                      }
                    >
                      <option value="">
                        Auto-detect
                      </option>

                      {[
                        "INT",
                        "EXT",
                        "INT/EXT",
                        "UNSPECIFIED",
                      ].map((item) => (
                        <option key={item}>
                          {item}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="sb-field">
                    <span>Time of day</span>

                    <select
                      value={
                        selectedMetadata
                          .timeOverride
                      }
                      onChange={(e) =>
                        patchScene(
                          selected.id,
                          {
                            timeOverride:
                              e.target.value,
                          }
                        )
                      }
                    >
                      <option value="">
                        Auto-detect
                      </option>

                      {[
                        ...timeOfDay,
                        "UNSPECIFIED",
                      ].map((item) => (
                        <option key={item}>
                          {item}
                        </option>
                      ))}
                    </select>
                  </label>

                  {/* CAST TAGS */}

                  <div className="sb-section-title">
                    <h3>Cast required</h3>
                  </div>

                  <p className="sb-description">
                    Automatically detected
                    character cues:
                  </p>

                  <div className="sb-row">
                    {selected.speakers.map(
                      (name) => (
                        <span
                          className="sb-chip"
                          key={name}
                        >
                          <MessageSquare
                            size={11}
                          />
                          {name}
                        </span>
                      )
                    )}
                  </div>

                  <p className="sb-description"
                     style={{
                       marginTop: 12,
                     }}
                  >
                    Additional non-speaking cast:
                  </p>

                  <div className="sb-row">
                    {selectedMetadata.cast.map(
                      (name) => (
                        <span
                          className="sb-chip"
                          key={name}
                        >
                          {name}

                          <button
                            title="Remove cast tag"
                            onClick={() =>
                              patchScene(
                                selected.id,
                                {
                                  cast:
                                    selectedMetadata
                                      .cast.filter(
                                        (item) =>
                                          item !==
                                          name
                                      ),
                                }
                              )
                            }
                          >
                            <Trash2 size={11} />
                          </button>
                        </span>
                      )
                    )}
                  </div>

                  <label
                    className="sb-field"
                    style={{
                      marginTop: 14,
                    }}
                  >
                    <span>Add known character</span>

                    <select
                      value=""
                      onChange={(e) =>
                        addCast(e.target.value)
                      }
                    >
                      <option value="">
                        Select character
                      </option>

                      {knownCast
                        .filter(
                          (name) =>
                            !selected.cast.includes(
                              name
                            )
                        )
                        .map((name) => (
                          <option
                            key={name}
                            value={name}
                          >
                            {name}
                          </option>
                        ))}
                    </select>
                  </label>

                  <label className="sb-field">
                    <span>Custom cast name</span>

                    <input
                      value={castInput}
                      placeholder="Character name"
                      onChange={(e) =>
                        setCastInput(
                          e.target.value
                        )
                      }
                      onKeyDown={(e) => {
                        if (
                          e.key === "Enter"
                        ) {
                          e.preventDefault();
                          addCast(castInput);
                        }
                      }}
                    />
                  </label>

                  <button
                    className="sb-button"
                    onClick={() =>
                      addCast(castInput)
                    }
                  >
                    <Plus size={14} />
                    Add cast
                  </button>

                  {/* PRODUCTION ELEMENTS */}

                  <div className="sb-section-title">
                    <h3>Production elements</h3>

                    <button
                      className="sb-button"
                      onClick={addElement}
                    >
                      <Plus size={13} />
                      Add
                    </button>
                  </div>

                  {selectedMetadata.elements.map(
                    (element) => (
                      <div
                        className="sb-element"
                        key={element.id}
                        style={{
                          borderLeft:
                            `3px solid ${
                              categoryColors[
                                element.category
                              ]
                            }`,
                        }}
                      >
                        <label className="sb-field">
                          <span>Category</span>

                          <select
                            value={
                              element.category
                            }
                            onChange={(e) =>
                              patchElement(
                                element.id,
                                {
                                  category:
                                    e.target.value as Category,
                                }
                              )
                            }
                          >
                            {categories.map(
                              (category) => (
                                <option
                                  key={category}
                                >
                                  {category}
                                </option>
                              )
                            )}
                          </select>
                        </label>

                        <label className="sb-field">
                          <span>Element name</span>

                          <input
                            value={element.name}
                            placeholder="Mobile phone"
                            onChange={(e) =>
                              patchElement(
                                element.id,
                                {
                                  name:
                                    e.target.value,
                                }
                              )
                            }
                          />
                        </label>

                        <label className="sb-field">
                          <span>Quantity</span>

                          <input
                            value={
                              element.quantity
                            }
                            onChange={(e) =>
                              patchElement(
                                element.id,
                                {
                                  quantity:
                                    e.target.value,
                                }
                              )
                            }
                          />
                        </label>

                        <label className="sb-field">
                          <span>Notes</span>

                          <textarea
                            value={element.notes}
                            onChange={(e) =>
                              patchElement(
                                element.id,
                                {
                                  notes:
                                    e.target.value,
                                }
                              )
                            }
                          />
                        </label>

                        <button
                          className="sb-button sb-danger"
                          onClick={() =>
                            removeElement(
                              element.id
                            )
                          }
                        >
                          <Trash2 size={13} />
                          Remove
                        </button>
                      </div>
                    )
                  )}

                  <div className="sb-section-title">
                    <h3>Production notes</h3>
                  </div>

                  <label className="sb-field">
                    <textarea
                      aria-label="Production notes"
                      value={
                        selectedMetadata.notes
                      }
                      placeholder="Permissions, logistics, special requirements..."
                      onChange={(e) =>
                        patchScene(
                          selected.id,
                          {
                            notes:
                              e.target.value,
                          }
                        )
                      }
                    />
                  </label>

                  <label className="sb-check">
                    <input
                      type="checkbox"
                      checked={
                        selectedMetadata.reviewed
                      }
                      onChange={(e) =>
                        patchScene(
                          selected.id,
                          {
                            reviewed:
                              e.target.checked,
                          }
                        )
                      }
                    />

                    Breakdown reviewed
                  </label>
                </section>
              </aside>
            )}
          </div>
        )}

        {/* CAST REPORT */}

        {tab === "Cast" && (
          <>
            <div
              className="sb-toolbar"
              style={{
                justifyContent:
                  "space-between",
              }}
            >
              <p className="sb-description">
                {filteredCast.length}
                {" "}characters
              </p>

              <button
                className="sb-button"
                onClick={() =>
                  exportReport("cast")
                }
              >
                <Download size={14} />
                Export cast report
              </button>
            </div>

            <div className="sb-table-wrap">
              <table className="sb-table">
                <thead>
                  <tr>
                    <th>Character</th>
                    <th>Scenes</th>
                    <th>Scene numbers</th>
                    <th>Dialogue blocks</th>
                    <th>Dialogue words</th>
                    <th>Dialogue share</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredCast.map(
                    (character) => (
                      <tr key={character.name}>
                        <td>
                          <strong>
                            {character.name}
                          </strong>
                        </td>

                        <td>
                          {character.scenes.length}
                        </td>

                        <td>
                          {character.sceneNumbers.map(
                            (number, index) => (
                              <button
                                key={number}
                                className="sb-link"
                                style={{
                                  marginRight: 8,
                                }}
                                onClick={() =>
                                  openBreakdown(
                                    character.scenes[
                                      index
                                    ]
                                  )
                                }
                              >
                                {number}
                              </button>
                            )
                          )}
                        </td>

                        <td>
                          {character.dialogueBlocks}
                        </td>

                        <td>
                          {character.dialogueWords}
                        </td>

                        <td>
                          {report.dialogueWords
                            ? (
                                (
                                  character.dialogueWords /
                                  report.dialogueWords
                                ) * 100
                              ).toFixed(1)
                            : "0"}%
                        </td>
                      </tr>
                    )
                  )}
                </tbody>
              </table>

              {!filteredCast.length && (
                <div className="sb-empty">
                  No characters found.
                </div>
              )}
            </div>
          </>
        )}

        {/* LOCATIONS */}

        {tab === "Locations" && (
          <>
            <div
              className="sb-toolbar"
              style={{
                justifyContent:
                  "space-between",
              }}
            >
              <p className="sb-description">
                {filteredLocations.length}
                {" "}location groups
              </p>

              <button
                className="sb-button"
                onClick={() =>
                  exportReport("locations")
                }
              >
                <Download size={14} />
                Export location report
              </button>
            </div>

            {filteredLocations.map(
              (location) => (
                <section
                  className="sb-panel"
                  key={location.name}
                >
                  <h2>
                    <MapPin
                      size={15}
                      style={{
                        marginRight: 8,
                      }}
                    />

                    {location.name}
                  </h2>

                  <p className="sb-description">
                    {location.scenes.length}
                    {" "}scenes
                  </p>

                  <div
                    className="sb-table-wrap"
                    style={{
                      marginTop: 14,
                    }}
                  >
                    <table className="sb-table">
                      <thead>
                        <tr>
                          <th>Scene</th>
                          <th>Heading</th>
                          <th>Environment</th>
                          <th>Time</th>
                          <th>Cast</th>
                        </tr>
                      </thead>

                      <tbody>
                        {location.scenes.map(
                          (scene) => (
                            <tr key={scene.id}>
                              <td>
                                {scene.number}
                              </td>

                              <td>
                                <button
                                  className="sb-link"
                                  onClick={() =>
                                    openBreakdown(
                                      scene.id
                                    )
                                  }
                                >
                                  {scene.heading}
                                </button>
                              </td>

                              <td>
                                {scene.environment}
                              </td>

                              <td>
                                <span className="sb-row">
                                  <Clock size={12} />

                                  {scene.time}
                                </span>
                              </td>

                              <td>
                                {scene.cast.join(
                                  ", "
                                ) || "None tagged"}
                              </td>
                            </tr>
                          )
                        )}
                      </tbody>
                    </table>
                  </div>
                </section>
              )
            )}

            {!filteredLocations.length && (
              <div className="sb-empty">
                No matching locations.
              </div>
            )}
          </>
        )}

        {/* PRODUCTION ELEMENTS REPORT */}

        {tab === "Production elements" && (
          <>
            <div
              className="sb-toolbar"
              style={{
                justifyContent:
                  "space-between",
              }}
            >
              <p className="sb-description">
                {filteredElements.length}
                {" "}tagged requirements
              </p>

              <button
                className="sb-button"
                onClick={() =>
                  exportReport("elements")
                }
              >
                <Download size={14} />
                Export production elements
              </button>
            </div>

            <div className="sb-table-wrap">
              <table className="sb-table">
                <thead>
                  <tr>
                    <th>Scene</th>
                    <th>Category</th>
                    <th>Element</th>
                    <th>Quantity</th>
                    <th>Notes</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredElements.map(
                    (element) => (
                      <tr key={element.id}>
                        <td>
                          <button
                            className="sb-link"
                            onClick={() =>
                              openBreakdown(
                                element.sceneId
                              )
                            }
                          >
                            Scene{" "}
                            {element.sceneNumber}
                          </button>
                        </td>

                        <td>
                          <span
                            className="sb-chip"
                            style={{
                              color:
                                categoryColors[
                                  element.category
                                ],
                            }}
                          >
                            {element.category}
                          </span>
                        </td>

                        <td>
                          {element.name ||
                            "Unnamed element"}
                        </td>

                        <td>
                          {element.quantity}
                        </td>

                        <td>
                          {element.notes}
                        </td>
                      </tr>
                    )
                  )}
                </tbody>
              </table>

              {!filteredElements.length && (
                <div className="sb-empty">
                  No matching production
                  elements. Open a scene in
                  the Scenes tab to tag its
                  requirements.
                </div>
              )}
            </div>
          </>
        )}

        {/* CONTINUITY REPORT */}

        {tab === "Continuity" && (
          <>
            <div
              className="sb-toolbar"
              style={{
                justifyContent:
                  "space-between",
              }}
            >
              <p className="sb-description">
                Notes from Director's Notebook
              </p>

              <button
                className="sb-button"
                onClick={() =>
                  exportReport("continuity")
                }
              >
                <Download size={14} />
                Export continuity report
              </button>
            </div>

            {report.scenes.map(
              (scene) => {
                const notes =
                  continuity[scene.id] || {};

                return (
                  <section
                    className="sb-panel"
                    key={scene.id}
                  >
                    <div className="sb-eyebrow">
                      Scene {scene.number}
                    </div>

                    <p className="sb-heading">
                      {scene.heading}
                    </p>

                    <div className="sb-grid">
                      {[
                        {
                          title:
                            "Emotional continuity",
                          value:
                            notes.emotionalContinuity,
                        },
                        {
                          title:
                            "Physical continuity",
                          value:
                            notes.physicalContinuity,
                        },
                        {
                          title:
                            "Wardrobe and makeup",
                          value:
                            notes.wardrobe,
                        },
                        {
                          title:
                            "Props and set continuity",
                          value:
                            notes.props,
                        },
                      ].map((item) => (
                        <div
                          key={item.title}
                          className="sb-continuity"
                        >
                          <strong>
                            {item.title}
                          </strong>

                          {item.value ||
                            "Not recorded"}
                        </div>
                      ))}
                    </div>

                    <button
                      className="sb-button"
                      onClick={() =>
                        onNavigateScene(
                          scene.id
                        )
                      }
                    >
                      <FileText size={14} />
                      Open screenplay
                    </button>
                  </section>
                );
              }
            )}

            {!report.scenes.length && (
              <div className="sb-empty">
                No screenplay scenes available.
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}