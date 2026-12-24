import { beatTemplates } from "../utils/beatTemplates";

import { useState } from "react";

import {
  Clapperboard,
  Film,
  MonitorPlay,
  Smartphone,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  ArrowRight,
  Layers,
  CheckCircle2,
  Circle,
  Link2,
  Clock3,
  FileText,
} from "lucide-react";

import {
  type Project,
  uid,
} from "../model";

export const ARCHITECTURE_KEY =
  "__inkkathe_story_architecture_v1";

type StoryFormat =
  | "Short film"
  | "Feature film"
  | "Web series"
  | "Instagram series";

type BeatStatus =
  | "Not started"
  | "In progress"
  | "Completed";

interface Beat {
  id: string;
  title: string;
  purpose: string;
  description: string;
  minutes: number;
  status: BeatStatus;
  sceneIds: string[];
}

interface Architecture {
  format: StoryFormat;
  preset: string;
  logline: string;
  theme: string;
  targetMinutes: number;
  beats: Beat[];
}

interface Props {
  project: Project;
  value: string;
  onChange: (value: string) => void;
  onNavigateScene: (id: string) => void;
}

interface Preset {
  id: string;
  name: string;
  description: string;
  formats: StoryFormat[];
  beats: [string, string][];
}

const formats = [
  {
    id: "Short film",
    Icon: Clapperboard,
    description: "Focused cinematic storytelling",
    duration: 20,
  },
  {
    id: "Feature film",
    Icon: Film,
    description: "Long-form cinematic storytelling",
    duration: 120,
  },
  {
    id: "Web series",
    Icon: MonitorPlay,
    description: "Season and episodic storytelling",
    duration: 35,
  },
  {
    id: "Instagram series",
    Icon: Smartphone,
    description: "Short episodic and vertical storytelling",
    duration: 3,
  },
] as const;

const presets: Preset[] = [
  ...beatTemplates.map(template => ({
    id: "v12-" + template.id,
    name: template.name,
    description: "Flexible planning guide. Adjust every beat to suit your story.",
    formats: template.kinds.map(kind => kind === "Series" ? "Web series" : kind).filter((kind, index, all) => all.indexOf(kind) === index) as StoryFormat[],
    beats: template.beats,
  })),

  {
    id: "short-classic",
    name: "Short Film Structure",
    description:
      "A compact dramatic journey built around one central conflict.",
    formats: ["Short film"],
    beats: [
      [
        "Opening",
        "Establish the world, tone and central character.",
      ],
      [
        "Inciting Incident",
        "Introduce the event that disturbs the existing situation.",
      ],
      [
        "Development",
        "Explore the conflict and the character's response.",
      ],
      [
        "Escalation",
        "Increase the emotional or dramatic pressure.",
      ],
      [
        "Climax",
        "Bring the central conflict to a decisive moment.",
      ],
      [
        "Aftermath",
        "Explore what remains after the central event.",
      ],
    ],
  },

  {
    id: "three-act",
    name: "Three-Act Structure",
    description:
      "A flexible classical structure for cinematic narratives.",
    formats: ["Short film", "Feature film"],
    beats: [
      ["Act I: Setup", "Establish the world and characters."],
      ["Inciting Incident", "Introduce the central disturbance."],
      ["First Turning Point", "Move the character into the central conflict."],
      ["Act II: Development", "Develop obstacles, relationships and choices."],
      ["Midpoint", "Change the direction or understanding of the story."],
      ["Escalation", "Increase the consequences of failure."],
      ["Second Turning Point", "Force a decisive choice."],
      ["Act III: Climax", "Resolve the central dramatic conflict."],
      ["Resolution", "Reveal the emotional consequences."],
    ],
  },

  {
    id: "indian-feature",
    name: "Indian Feature Film",
    description:
      "Feature structure with an optional theatrical interval.",
    formats: ["Feature film"],
    beats: [
      ["Opening", "Introduce the cinematic world."],
      ["Character Establishment", "Develop the protagonist's relationships and circumstances."],
      ["Inciting Incident", "Introduce the film's central conflict."],
      ["First Half Development", "Build relationships, stakes and dramatic pressure."],
      ["Pre-Interval", "Build towards a major dramatic turning point."],
      ["Interval Block", "An optional turning point before the second half."],
      ["Second Half Development", "Explore the consequences of the turning point."],
      ["Major Reversal", "Transform the character's understanding or situation."],
      ["Pre-Climax", "Bring the major narrative threads together."],
      ["Climax", "Resolve the central dramatic question."],
      ["Epilogue", "Reveal the emotional aftermath."],
    ],
  },

  {
    id: "eight-sequence",
    name: "Eight-Sequence Structure",
    description:
      "Divide a feature narrative into eight smaller dramatic movements.",
    formats: ["Feature film"],
    beats: [
      ["Sequence 1", "World and character establishment."],
      ["Sequence 2", "Disruption and first major decision."],
      ["Sequence 3", "Initial attempts and complications."],
      ["Sequence 4", "Growing obstacles and midpoint."],
      ["Sequence 5", "Consequences of the midpoint."],
      ["Sequence 6", "Crisis and major reversal."],
      ["Sequence 7", "Final confrontation."],
      ["Sequence 8", "Resolution and aftermath."],
    ],
  },

  {
    id: "web-series",
    name: "Web Series Structure",
    description:
      "Plan a season-wide arc and recurring episodic conflicts.",
    formats: ["Web series"],
    beats: [
      ["Series Premise", "Define the world and recurring dramatic conflict."],
      ["Pilot", "Introduce the characters and central dramatic question."],
      ["Season Arc", "Establish the long-term character and narrative journey."],
      ["Episode Development", "Plan episode-specific objectives and conflicts."],
      ["Major Revelations", "Develop information that changes the narrative."],
      ["Season Crisis", "Bring major conflicts into confrontation."],
      ["Season Finale", "Resolve the season arc and optional future conflicts."],
    ],
  },

  {
    id: "vertical-series",
    name: "Instagram / Vertical Series",
    description:
      "A compact episode structure suited to short-form narratives.",
    formats: ["Instagram series"],
    beats: [
      ["Opening Hook", "Introduce an engaging question, image or situation."],
      ["Setup", "Establish the immediate context."],
      ["Conflict", "Introduce the episode's central problem."],
      ["Escalation", "Increase emotional or dramatic pressure."],
      ["Reveal", "Introduce a meaningful change or discovery."],
      ["Ending Hook", "Resolve the moment or create anticipation for the next episode."],
    ],
  },

  {
    id: "freeform",
    name: "Freeform / Experimental",
    description:
      "Create your own structure without conventional storytelling rules.",
    formats: [
      "Short film",
      "Feature film",
      "Web series",
      "Instagram series",
    ],
    beats: [],
  },
];

function getFormat(
  project: Project
): StoryFormat {
  const kind = String(project.kind);

  if (kind === "Series") {
    return "Web series";
  }

  if (
    formats.some((item) => item.id === kind)
  ) {
    return kind as StoryFormat;
  }

  return "Short film";
}

function createBeat(
  title = "Untitled beat",
  purpose = "",
  minutes = 0
): Beat {
  return {
    id: uid(),
    title,
    purpose,
    description: "",
    minutes,
    status: "Not started",
    sceneIds: [],
  };
}

function createArchitecture(
  format: StoryFormat,
  presetId?: string,
  duration?: number
): Architecture {
  const available = presets.filter(
    (preset) => preset.formats.includes(format)
  );

  const selected =
    available.find(
      (preset) => preset.id === presetId
    ) || available[0];

  const target =
    duration ??
    formats.find(
      (item) => item.id === format
    )?.duration ??
    20;

  const count = selected.beats.length;

  return {
    format,
    preset: selected.id,
    logline: "",
    theme: "",
    targetMinutes: target,

    beats: selected.beats.map(
      ([title, purpose], index) =>
        createBeat(
          title,
          purpose,
          Math.floor(target / count) +
            (index < target % count ? 1 : 0)
        )
    ),
  };
}

function readArchitecture(
  project: Project,
  value: string
): Architecture {
  if (value) {
    try {
      const data = JSON.parse(value);

      if (
        data &&
        formats.some(
          (item) => item.id === data.format
        ) &&
        typeof data.preset === "string" &&
        typeof data.logline === "string" &&
        typeof data.theme === "string" &&
        Number.isFinite(data.targetMinutes) &&
        Array.isArray(data.beats) &&
        data.beats.every(
          (beat: Beat) =>
            beat &&
            typeof beat.id === "string" &&
            typeof beat.title === "string" &&
            typeof beat.purpose === "string" &&
            typeof beat.description === "string" &&
            Number.isFinite(beat.minutes) &&
            [
              "Not started",
              "In progress",
              "Completed",
            ].includes(beat.status) &&
            Array.isArray(beat.sceneIds) &&
            beat.sceneIds.every(
              (id) => typeof id === "string"
            )
        )
      ) {
        return data as Architecture;
      }
    } catch {
      // Use the default template.
    }
  }

  return createArchitecture(
    getFormat(project)
  );
}

export default function StoryArchitecture({
  project,
  value,
  onChange,
  onNavigateScene,
}: Props) {
  const [data, setData] =
    useState<Architecture>(() =>
      readArchitecture(project, value)
    );

  const [activeId, setActiveId] =
    useState(
      data.beats[0]?.id || ""
    );

  const [pendingFormat, setPendingFormat] =
    useState<StoryFormat>(data.format);

  const [pendingPreset, setPendingPreset] =
    useState(data.preset);

  const [confirmTemplate, setConfirmTemplate] =
    useState(false);

  const [deleteId, setDeleteId] =
    useState<string | null>(null);

  const activeBeat = data.beats.find(
    (beat) => beat.id === activeId
  );

  const totalMinutes = data.beats.reduce(
    (sum, beat) => sum + beat.minutes,
    0
  );

  const completed = data.beats.filter(
    (beat) => beat.status === "Completed"
  ).length;

  const progress = data.beats.length
    ? Math.round(
        (completed / data.beats.length) * 100
      )
    : 0;

  const linkedScenes = new Set(
    data.beats
      .flatMap((beat) => beat.sceneIds)
      .filter((id) =>
        project.scenes.some(
          (scene) => scene.id === id
        )
      )
  ).size;

  const availablePresets = presets.filter(
    (preset) =>
      preset.formats.includes(pendingFormat)
  );

  function save(next: Architecture) {
    setData(next);
    onChange(JSON.stringify(next));
  }

  function patch(fields: Partial<Architecture>) {
    save({
      ...data,
      ...fields,
    });
  }

  function updateBeat(
    id: string,
    fields: Partial<Beat>
  ) {
    save({
      ...data,
      beats: data.beats.map(
        (beat) =>
          beat.id === id
            ? { ...beat, ...fields }
            : beat
      ),
    });
  }

  function applyTemplate() {
    const next = createArchitecture(
      pendingFormat,
      pendingPreset
    );

    save({
      ...next,
      logline: data.logline,
      theme: data.theme,
    });

    setActiveId(next.beats[0]?.id || "");
    setConfirmTemplate(false);
  }

  function chooseFormat(format: StoryFormat) {
    setPendingFormat(format);

    setPendingPreset(
      presets.find(
        (preset) =>
          preset.formats.includes(format)
      )?.id || "freeform"
    );
  }

  function addBeat() {
    const beat = createBeat();

    save({
      ...data,
      beats: [...data.beats, beat],
    });

    setActiveId(beat.id);
  }

  function removeBeat(id: string) {
    const remaining = data.beats.filter(
      (beat) => beat.id !== id
    );

    save({
      ...data,
      beats: remaining,
    });

    if (activeId === id) {
      setActiveId(remaining[0]?.id || "");
    }

    setDeleteId(null);
  }

  function moveBeat(
    id: string,
    direction: -1 | 1
  ) {
    const index = data.beats.findIndex(
      (beat) => beat.id === id
    );

    const target = index + direction;

    if (
      index < 0 ||
      target < 0 ||
      target >= data.beats.length
    ) {
      return;
    }

    const beats = [...data.beats];

    [beats[index], beats[target]] = [
      beats[target],
      beats[index],
    ];

    patch({ beats });
  }

  function toggleScene(
    beat: Beat,
    sceneId: string
  ) {
    const sceneIds =
      beat.sceneIds.includes(sceneId)
        ? beat.sceneIds.filter(
            (id) => id !== sceneId
          )
        : [...beat.sceneIds, sceneId];

    updateBeat(beat.id, { sceneIds });
  }

  return (
    <div className="architecture">

      <header className="architecture-heading">
        <div>
          <div className="architecture-eyebrow">
            STORY DEVELOPMENT
          </div>

          <h1>Story architecture</h1>

          <p>
            Find the shape of your story
            before writing the pages.
          </p>
        </div>

        <span className="architecture-tag">
          <Layers size={15} />
          {data.format}
        </span>
      </header>

      <section className="architecture-stats">

        <div>
          <small>Structural beats</small>
          <strong>{data.beats.length}</strong>
        </div>

        <div>
          <small>Planned duration</small>
          <strong>
            {totalMinutes}
            <span> min</span>
          </strong>
        </div>

        <div>
          <small>Linked scenes</small>
          <strong>{linkedScenes}</strong>
        </div>

        <div>
          <small>Development progress</small>
          <strong>{progress}%</strong>

          <div className="architecture-progress">
            <div
              style={{
                width: `${progress}%`,
              }}
            />
          </div>
        </div>

      </section>

      <section className="architecture-section">
        <h2>Story format</h2>

        <p className="architecture-muted">
          Choose a format and a starting
          structure. Every beat is editable.
        </p>

        <div className="architecture-formats">
          {formats.map(
            ({ id, Icon, description }) => (
              <button
                type="button"
                key={id}
                className={
                  "architecture-format " +
                  (
                    pendingFormat === id
                      ? "active"
                      : ""
                  )
                }
                onClick={() => chooseFormat(id)}
              >
                <Icon size={24} strokeWidth={1.5} />

                <strong>{id}</strong>

                <small>{description}</small>
              </button>
            )
          )}
        </div>

        <div className="architecture-template-row">

          <label>
            Narrative structure

            <select
              value={pendingPreset}
              onChange={(event) =>
                setPendingPreset(
                  event.target.value
                )
              }
            >
              {availablePresets.map(
                (preset) => (
                  <option
                    key={preset.id}
                    value={preset.id}
                  >
                    {preset.name}
                  </option>
                )
              )}
            </select>
          </label>

          <button
            type="button"
            className="architecture-primary"
            onClick={() =>
              setConfirmTemplate(true)
            }
          >
            Apply template
            <ArrowRight size={16} />
          </button>

        </div>

        <p className="architecture-muted">
          {
            availablePresets.find(
              (preset) =>
                preset.id === pendingPreset
            )?.description
          }
        </p>

        {confirmTemplate && (
          <div className="architecture-warning">
            <strong>Replace story structure?</strong>

            <p>
              This replaces the existing
              architecture beats and their notes.
              Your screenplay, characters,
              logline and theme remain unchanged.
            </p>

            <div className="architecture-actions">
              <button
                type="button"
                onClick={() =>
                  setConfirmTemplate(false)
                }
              >
                Cancel
              </button>

              <button
                type="button"
                className="architecture-primary"
                onClick={applyTemplate}
              >
                Apply structure
              </button>
            </div>
          </div>
        )}

      </section>

      <section className="architecture-section">

        <h2>Creative foundation</h2>

        <div className="architecture-foundation">
          <label>
            Logline

            <textarea
              rows={3}
              value={data.logline}
              onChange={(event) =>
                patch({
                  logline: event.target.value,
                })
              }
              placeholder="What is the central dramatic situation?"
            />
          </label>

          <label>
            Theme

            <textarea
              rows={3}
              value={data.theme}
              onChange={(event) =>
                patch({
                  theme: event.target.value,
                })
              }
              placeholder="What is the story really about?"
            />
          </label>
        </div>

        <label className="architecture-duration">
          Target duration in minutes

          <input
            type="number"
            min={1}
            max={600}
            value={data.targetMinutes}
            onChange={(event) =>
              patch({
                targetMinutes: Math.max(
                  1,
                  Math.min(
                    600,
                    Number(event.target.value) || 1
                  )
                ),
              })
            }
          />
        </label>

        <p className="architecture-muted">
          Planned: {totalMinutes} minutes.
          {" "}Target: {data.targetMinutes} minutes.
          {" "}These are writing estimates,
          not measured screen time.
        </p>

      </section>

      <section className="architecture-board">

        <aside className="architecture-beat-list">

          <div className="architecture-list-header">
            <div>
              <h2>Structure</h2>
              <small>
                {data.beats.length} beats
              </small>
            </div>

            <button
              type="button"
              title="Add structural beat"
              aria-label="Add structural beat"
              onClick={addBeat}
            >
              <Plus size={19} />
            </button>
          </div>

          {data.beats.map((beat, index) => (
            <div
              key={beat.id}
              className={
                "architecture-beat-item " +
                (
                  beat.id === activeId
                    ? "selected"
                    : ""
                )
              }
            >
              <button
                type="button"
                className="architecture-beat-select"
                onClick={() =>
                  setActiveId(beat.id)
                }
              >
                <span className="architecture-number">
                  {String(index + 1).padStart(2, "0")}
                </span>

                <span>
                  <strong>
                    {beat.title || "Untitled beat"}
                  </strong>

                  <small>
                    {beat.minutes} min
                    {" · "}
                    {beat.status}
                  </small>
                </span>

                {beat.status === "Completed"
                  ? <CheckCircle2 size={16} />
                  : <Circle size={16} />
                }
              </button>

              <div className="architecture-reorder">

                <button
                  type="button"
                  title="Move up"
                  aria-label="Move beat up"
                  disabled={index === 0}
                  onClick={() =>
                    moveBeat(beat.id, -1)
                  }
                >
                  <ArrowUp size={13} />
                </button>

                <button
                  type="button"
                  title="Move down"
                  aria-label="Move beat down"
                  disabled={
                    index === data.beats.length - 1
                  }
                  onClick={() =>
                    moveBeat(beat.id, 1)
                  }
                >
                  <ArrowDown size={13} />
                </button>

              </div>

            </div>
          ))}

          <button
            type="button"
            className="architecture-add"
            onClick={addBeat}
          >
            <Plus size={16} />
            Add structural beat
          </button>

        </aside>

        <main className="architecture-beat-editor">

          {activeBeat ? (
            <>

              <div className="architecture-eyebrow">
                STRUCTURAL BEAT
              </div>

              <input
                className="architecture-beat-title"
                aria-label="Beat title"
                value={activeBeat.title}
                onChange={(event) =>
                  updateBeat(activeBeat.id, {
                    title: event.target.value,
                  })
                }
              />

              <label>
                Dramatic purpose

                <textarea
                  rows={3}
                  value={activeBeat.purpose}
                  onChange={(event) =>
                    updateBeat(activeBeat.id, {
                      purpose: event.target.value,
                    })
                  }
                />
              </label>

              <div className="architecture-fields">

                <label>
                  <Clock3 size={14} />
                  Planned minutes

                  <input
                    type="number"
                    min={0}
                    max={600}
                    value={activeBeat.minutes}
                    onChange={(event) =>
                      updateBeat(activeBeat.id, {
                        minutes: Math.max(
                          0,
                          Math.min(
                            600,
                            Number(
                              event.target.value
                            ) || 0
                          )
                        ),
                      })
                    }
                  />
                </label>

                <label>
                  Development status

                  <select
                    value={activeBeat.status}
                    onChange={(event) =>
                      updateBeat(activeBeat.id, {
                        status: event.target
                          .value as BeatStatus,
                      })
                    }
                  >
                    <option>Not started</option>
                    <option>In progress</option>
                    <option>Completed</option>
                  </select>
                </label>

              </div>

              <label>
                Story development

                <textarea
                  className="architecture-writing"
                  rows={9}
                  value={activeBeat.description}
                  onChange={(event) =>
                    updateBeat(activeBeat.id, {
                      description: event.target.value,
                    })
                  }
                  placeholder={
                    "What happens here? What changes emotionally? What does the character want?"
                  }
                />
              </label>

              <div className="architecture-scene-links">

                <h3>
                  <Link2 size={17} />
                  Linked screenplay scenes
                </h3>

                <p className="architecture-muted">
                  Connect screenplay scenes to
                  this structural beat.
                </p>

                {project.scenes.map(
                  (scene, index) => (
                    <div
                      className="architecture-scene"
                      key={scene.id}
                    >
                      <label>
                        <input
                          type="checkbox"
                          checked={
                            activeBeat.sceneIds.includes(
                              scene.id
                            )
                          }
                          onChange={() =>
                            toggleScene(
                              activeBeat,
                              scene.id
                            )
                          }
                        />

                        <span>
                          {index + 1}.{" "}
                          {scene.heading ||
                            "Untitled scene"}
                        </span>
                      </label>

                      <button
                        type="button"
                        title="Open scene"
                        aria-label="Open scene"
                        onClick={() =>
                          onNavigateScene(scene.id)
                        }
                      >
                        <ArrowRight size={15} />
                      </button>
                    </div>
                  )
                )}

              </div>

              {deleteId === activeBeat.id ? (
                <div className="architecture-warning">
                  <p>
                    Delete this structural beat?
                    Linked screenplay scenes will
                    not be deleted.
                  </p>

                  <div className="architecture-actions">
                    <button
                      type="button"
                      onClick={() =>
                        setDeleteId(null)
                      }
                    >
                      Cancel
                    </button>

                    <button
                      type="button"
                      className="architecture-danger"
                      onClick={() =>
                        removeBeat(activeBeat.id)
                      }
                    >
                      Delete beat
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  className="architecture-danger"
                  onClick={() =>
                    setDeleteId(activeBeat.id)
                  }
                >
                  <Trash2 size={15} />
                  Remove structural beat
                </button>
              )}

            </>
          ) : (
            <div className="architecture-empty">

              <FileText size={42} strokeWidth={1} />

              <h2>Every story has its own shape.</h2>

              <p>
                Add a structural beat
                to begin developing your story.
              </p>

              <button
                type="button"
                className="architecture-primary"
                onClick={addBeat}
              >
                <Plus size={16} />
                Create first beat
              </button>

            </div>
          )}

        </main>

      </section>

      <footer className="architecture-footer">
        Story structure is a creative tool,
        not a restriction.
      </footer>

    </div>
  );
}
