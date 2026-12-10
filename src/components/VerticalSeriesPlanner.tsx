
import { useState } from "react";

import {
  Smartphone,
  Monitor,
  Clock3,
  Download,
  Film,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  Eye,
} from "lucide-react";

import type { Project } from "../model";

export const VERTICAL_PLANNER_KEY =
  "__inkkathe_vertical_planner_v1";

type AspectRatio =
  | "9:16"
  | "16:9"
  | "4:5"
  | "1:1"
  | "2:1"
  | "Custom";

interface ScenePlan {
  seconds: number;
  purpose: string;
  composition: string;
  onScreenText: string;
  sound: string;
  continuity: string;
}

interface VerticalPlan {
  version: 1;
  aspectRatio: AspectRatio;
  customWidth: number;
  customHeight: number;
  targetSeconds: number;
  openingHook: string;
  endingHook: string;
  episodeObjective: string;
  notes: string;
  scenes: Record<string, ScenePlan>;
}

interface Props {
  project: Project;
  value: string;
  onChange: (value: string) => void;
  onNavigateScene: (id: string) => void;
}

const ratios: AspectRatio[] = [
  "9:16",
  "16:9",
  "4:5",
  "1:1",
  "2:1",
  "Custom",
];

function emptyScenePlan(): ScenePlan {
  return {
    seconds: 0,
    purpose: "",
    composition: "",
    onScreenText: "",
    sound: "",
    continuity: "",
  };
}

function defaultPlan(
  project: Project
): VerticalPlan {
  return {
    version: 1,

    aspectRatio:
      project.kind === "Instagram series"
        ? "9:16"
        : "16:9",

    customWidth: 9,
    customHeight: 16,

    targetSeconds:
      project.kind === "Instagram series"
        ? 180
        : 2100,

    openingHook: "",
    endingHook: "",
    episodeObjective: "",
    notes: "",
    scenes: {},
  };
}

function textValue(
  value: unknown
): string {
  return typeof value === "string"
    ? value
    : "";
}

function numberValue(
  value: unknown,
  fallback: number,
  min: number,
  max: number
): number {
  if (
    typeof value !== "number" ||
    !Number.isFinite(value)
  ) {
    return fallback;
  }

  return Math.max(
    min,
    Math.min(max, Math.round(value))
  );
}

function readPlan(
  project: Project,
  value: string
): VerticalPlan {
  const defaults = defaultPlan(project);

  if (!value) return defaults;

  const raw = JSON.parse(value);

  if (
    !raw ||
    raw.version !== 1 ||
    typeof raw.scenes !== "object" ||
    !raw.scenes ||
    Array.isArray(raw.scenes)
  ) {
    throw new Error(
      "Invalid vertical production plan."
    );
  }

  const scenes: Record<string, ScenePlan> =
    Object.create(null);

  for (const scene of project.scenes) {
    const item = raw.scenes[scene.id];

    if (!item || typeof item !== "object") {
      continue;
    }

    scenes[scene.id] = {
      seconds: numberValue(
        item.seconds,
        0,
        0,
        36000
      ),

      purpose: textValue(item.purpose),

      composition: textValue(
        item.composition
      ),

      onScreenText: textValue(
        item.onScreenText
      ),

      sound: textValue(item.sound),

      continuity: textValue(
        item.continuity
      ),
    };
  }

  return {
    version: 1,

    aspectRatio:
      ratios.includes(raw.aspectRatio)
        ? raw.aspectRatio
        : defaults.aspectRatio,

    customWidth: numberValue(
      raw.customWidth,
      9,
      1,
      100
    ),

    customHeight: numberValue(
      raw.customHeight,
      16,
      1,
      100
    ),

    targetSeconds: numberValue(
      raw.targetSeconds,
      defaults.targetSeconds,
      1,
      36000
    ),

    openingHook: textValue(
      raw.openingHook
    ),

    endingHook: textValue(
      raw.endingHook
    ),

    episodeObjective: textValue(
      raw.episodeObjective
    ),

    notes: textValue(raw.notes),

    scenes,
  };
}

function formatDuration(
  seconds: number
): string {
  const total = Math.max(
    0,
    Math.round(seconds)
  );

  const hours = Math.floor(total / 3600);

  const minutes = Math.floor(
    (total % 3600) / 60
  );

  const remainder = total % 60;

  return [
    ...(hours
      ? [String(hours).padStart(2, "0")]
      : []),

    String(minutes).padStart(2, "0"),

    String(remainder).padStart(2, "0"),
  ].join(":");
}

function sceneWordCount(
  scene: Project["scenes"][number]
): number {
  return scene.blocks
    .filter(
      (block) =>
        block.type !== "Marker"
    )
    .map((block) => block.text)
    .join(" ")
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
}

function csvCell(value: unknown): string {
  let result = String(value ?? "");

  // Prevent spreadsheet formula execution.

  if (/^\s*[=+\-@]/.test(result)) {
    result = "'" + result;
  }

  return (
    '"' +
    result.replace(/"/g, '""') +
    '"'
  );
}

function exportTimingSheet(
  project: Project,
  plan: VerticalPlan
) {
  const rows: unknown[][] = [
    [
      "Scene",
      "Scene heading",
      "Start",
      "End",
      "Duration seconds",
      "Narrative purpose",
      "Visual composition",
      "On-screen text",
      "Sound",
      "Continuity",
    ],
  ];

  let runningTime = 0;

  project.scenes.forEach(
    (scene, index) => {
      const item =
        plan.scenes[scene.id] ||
        emptyScenePlan();

      const start = runningTime;

      runningTime += item.seconds;

      rows.push([
        index + 1,
        scene.heading,

        formatDuration(start),

        formatDuration(runningTime),

        item.seconds,

        item.purpose,

        item.composition,

        item.onScreenText,

        item.sound,

        item.continuity,
      ]);
    }
  );

  const csv = rows
    .map(
      (row) =>
        row.map(csvCell).join(",")
    )
    .join("\r\n");

  // UTF-8 BOM improves compatibility
  // with Kannada text in spreadsheets.

  const blob = new Blob(
    ["\uFEFF", csv],

    {
      type: "text/csv;charset=utf-8",
    }
  );

  const url =
    URL.createObjectURL(blob);

  const anchor =
    document.createElement("a");

  anchor.href = url;

  anchor.download =
    (project.title || "Untitled")
      .replace(/[<>:"/\\|?*]/g, "_") +
    "-timing-sheet.csv";

  document.body.appendChild(anchor);

  anchor.click();

  anchor.remove();

  setTimeout(
    () => URL.revokeObjectURL(url),
    1000
  );
}

function DurationInput({
  value,
  minimum = 0,
  onChange,
}: {
  value: number;
  minimum?: number;
  onChange: (seconds: number) => void;
}) {
  const minutes = Math.floor(value / 60);

  const seconds = value % 60;

  return (
    <div className="vertical-duration-input">

      <label>
        Minutes

        <input
          type="number"
          min={0}
          max={600}
          value={minutes}

          onChange={(event) =>
            onChange(
              Math.max(
                minimum,

                Math.min(
                  36000,

                  Math.max(
                    0,

                    Math.round(
                      Number(
                        event.target.value
                      ) || 0
                    )
                  ) * 60 + seconds
                )
              )
            )
          }
        />
      </label>

      <span>:</span>

      <label>
        Seconds

        <input
          type="number"
          min={0}
          max={59}
          value={seconds}

          onChange={(event) =>
            onChange(
              Math.max(
                minimum,

                Math.min(
                  36000,

                  minutes * 60 +
                    Math.min(
                      59,

                      Math.max(
                        0,

                        Math.round(
                          Number(
                            event.target.value
                          ) || 0
                        )
                      )
                    )
                )
              )
            )
          }
        />
      </label>

    </div>
  );
}

function Planner({
  project,
  value,
  onChange,
  onNavigateScene,
}: Props) {
  const data = readPlan(
    project,
    value
  );

  const [selectedId, setSelectedId] =
    useState(
      project.scenes[0]?.id || ""
    );

  const [safeGuides, setSafeGuides] =
    useState(true);

  const selected =
    project.scenes.find(
      (scene) => scene.id === selectedId
    ) || project.scenes[0];

  const activePlan = selected
    ? data.scenes[selected.id] ||
      emptyScenePlan()
    : emptyScenePlan();

  const totalSeconds =
    project.scenes.reduce(
      (sum, scene) =>
        sum +
        (
          data.scenes[scene.id]?.seconds ||
          0
        ),
      0
    );

  const difference =
    data.targetSeconds - totalSeconds;

  const plannedScenes =
    project.scenes.filter(
      (scene) =>
        (
          data.scenes[scene.id]?.seconds ||
          0
        ) > 0
    ).length;

  const percentage = Math.round(
    totalSeconds /
      data.targetSeconds *
      100
  );

  const ratio =
    data.aspectRatio === "Custom"
      ? data.customWidth /
        data.customHeight
      : (() => {
          const [w, h] =
            data.aspectRatio
              .split(":")
              .map(Number);

          return w / h;
        })();

  function save(
    fields: Partial<VerticalPlan>
  ) {
    onChange(
      JSON.stringify({
        ...data,
        ...fields,
      })
    );
  }

  function updateScene(
    fields: Partial<ScenePlan>
  ) {
    if (!selected) return;

    save({
      scenes: {
        ...data.scenes,

        [selected.id]: {
          ...activePlan,
          ...fields,
        },
      },
    });
  }

  let runningTime = 0;

  const timing = project.scenes.map(
    (scene) => {
      const duration =
        data.scenes[scene.id]?.seconds ||
        0;

      const start = runningTime;

      runningTime += duration;

      return {
        scene,
        duration,
        start,
        end: runningTime,
      };
    }
  );

  return (
    <div className="vertical-planner">

      <header className="vertical-header">

        <div>
          <div className="vertical-eyebrow">
            EPISODE & VISUAL DEVELOPMENT
          </div>

          <h1>Vertical series studio</h1>

          <p>
            Plan the rhythm, framing
            and timing of your screenplay.
          </p>
        </div>

        <button
          className="vertical-button"
          type="button"

          onClick={() =>
            exportTimingSheet(
              project,
              data
            )
          }
        >
          <Download size={17} />
          Timing sheet
        </button>

      </header>

      <section className="vertical-stats">

        <div>
          <small>Target duration</small>
          <strong>
            {formatDuration(
              data.targetSeconds
            )}
          </strong>
        </div>

        <div>
          <small>Planned duration</small>
          <strong>
            {formatDuration(
              totalSeconds
            )}
          </strong>
        </div>

        <div>
          <small>
            {difference >= 0
              ? "Remaining"
              : "Over target"}
          </small>

          <strong
            className={
              difference < 0
                ? "vertical-over"
                : ""
            }
          >
            {formatDuration(
              Math.abs(difference)
            )}
          </strong>
        </div>

        <div>
          <small>Timed scenes</small>

          <strong>
            {plannedScenes}
            <span>
              {" / "}
              {project.scenes.length}
            </span>
          </strong>
        </div>

      </section>

      <div className="vertical-budget">

        <div className="vertical-progress">

          <div
            className={
              difference < 0
                ? "over"
                : ""
            }

            style={{
              width:
                `${Math.min(100, percentage)}%`,
            }}
          />

        </div>

        <div className="vertical-budget-caption">

          <span>
            {percentage}% of target duration
          </span>

          <span>
            {difference < 0 ? (
              <>
                <AlertCircle size={14} />
                Over planned duration
              </>
            ) : (
              <>
                <CheckCircle2 size={14} />
                Within planned duration
              </>
            )}
          </span>

        </div>

      </div>

      <section className="vertical-overview">

        <div className="vertical-panel">

          <h2>Episode foundation</h2>

          <label>
            Episode objective

            <textarea
              rows={3}

              value={
                data.episodeObjective
              }

              onChange={(event) =>
                save({
                  episodeObjective:
                    event.target.value,
                })
              }

              placeholder={
                "What changes in this episode?"
              }
            />
          </label>

          <label>
            Opening hook

            <textarea
              rows={3}

              value={data.openingHook}

              onChange={(event) =>
                save({
                  openingHook:
                    event.target.value,
                })
              }

              placeholder={
                "The opening image, action or dramatic question."
              }
            />
          </label>

          <label>
            Ending hook / resolution

            <textarea
              rows={3}

              value={data.endingHook}

              onChange={(event) =>
                save({
                  endingHook:
                    event.target.value,
                })
              }

              placeholder={
                "What should the audience feel or anticipate?"
              }
            />
          </label>

          <h3>Target duration</h3>

          <DurationInput
            minimum={1}
            value={data.targetSeconds}

            onChange={(targetSeconds) =>
              save({ targetSeconds })
            }
          />

        </div>

        <div className="vertical-panel">

          <h2>
            <Eye size={18} />
            Composition preview
          </h2>

          <div className="vertical-ratios">

            {ratios.map((item) => (
              <button
                key={item}
                type="button"

                className={
                  "vertical-ratio " +
                  (
                    data.aspectRatio === item
                      ? "active"
                      : ""
                  )
                }

                onClick={() =>
                  save({
                    aspectRatio: item,
                  })
                }
              >
                {item}
              </button>
            ))}

          </div>

          {data.aspectRatio === "Custom" && (
            <div className="vertical-two-columns">

              <label>
                Width

                <input
                  type="number"
                  min={1}
                  max={100}

                  value={data.customWidth}

                  onChange={(event) =>
                    save({
                      customWidth:
                        numberValue(
                          Number(
                            event.target.value
                          ),
                          9,
                          1,
                          100
                        ),
                    })
                  }
                />
              </label>

              <label>
                Height

                <input
                  type="number"
                  min={1}
                  max={100}

                  value={data.customHeight}

                  onChange={(event) =>
                    save({
                      customHeight:
                        numberValue(
                          Number(
                            event.target.value
                          ),
                          16,
                          1,
                          100
                        ),
                    })
                  }
                />
              </label>

            </div>
          )}

          <div className="vertical-preview-stage">

            <div
              className="vertical-frame"

              style={{
                width:
                  `${Math.min(270, 350 * ratio)}px`,

                aspectRatio: String(ratio),
              }}
            >

              {safeGuides && (
                <>
                  <div className="vertical-safe-area" />
                  <div className="vertical-grid-h1" />
                  <div className="vertical-grid-h2" />
                  <div className="vertical-grid-v1" />
                  <div className="vertical-grid-v2" />
                </>
              )}

              <div className="vertical-frame-center">

                {ratio < 1
                  ? <Smartphone
                      size={36}
                      strokeWidth={1}
                    />
                  : <Monitor
                      size={36}
                      strokeWidth={1}
                    />
                }

                <span>
                  {data.aspectRatio === "Custom"
                    ? `${data.customWidth}:${data.customHeight}`
                    : data.aspectRatio
                  }
                </span>

              </div>

              {activePlan.onScreenText && (
                <div className="vertical-preview-caption">

                  {activePlan.onScreenText}

                </div>
              )}

            </div>

          </div>

          <label className="vertical-guide-label">

            <input
              type="checkbox"

              checked={safeGuides}

              onChange={(event) =>
                setSafeGuides(
                  event.target.checked
                )
              }
            />

            Show composition guides

          </label>

          <p className="vertical-muted">
            Illustrative framing and safe-area
            guides. Actual platform overlays
            vary by device and app version.
          </p>

        </div>

      </section>

      <section className="vertical-panel">

        <div className="vertical-section-heading">

          <h2>
            <Clock3 size={18} />
            Scene timing
          </h2>

          <small>
            {plannedScenes} scenes timed
          </small>

        </div>

        <div className="vertical-timeline">

          {timing
            .filter(
              (item) => item.duration > 0
            )
            .map((item, index) => (
              <button
                type="button"

                key={item.scene.id}

                title={
                  item.scene.heading +
                  " · " +
                  formatDuration(
                    item.duration
                  )
                }

                className={
                  "vertical-timeline-segment " +
                  (
                    selected?.id ===
                    item.scene.id
                      ? "active"
                      : ""
                  )
                }

                style={{
                  flexGrow: item.duration,
                  flexBasis: 0,

                  backgroundColor:
                    [
                      "#9c8058",
                      "#697f8f",
                      "#777b66",
                      "#96736f",
                      "#83728d",
                    ][index % 5],
                }}

                onClick={() =>
                  setSelectedId(
                    item.scene.id
                  )
                }
              >
                {
                  project.scenes.findIndex(
                    (scene) =>
                      scene.id ===
                      item.scene.id
                  ) + 1
                }
              </button>
            ))}

          {!totalSeconds && (
            <span>
              Assign scene durations
              to build your timing timeline.
            </span>
          )}

        </div>

        <div className="vertical-time-labels">

          <span>00:00</span>

          <span>
            {formatDuration(totalSeconds)}
          </span>

        </div>

        <div className="vertical-table-scroll">

          <table className="vertical-table">

            <thead>
              <tr>
                <th>Scene</th>
                <th>Scene heading</th>
                <th>Start</th>
                <th>End</th>
                <th>Duration</th>
              </tr>
            </thead>

            <tbody>

              {timing.map((item, index) => (
                <tr
                  key={item.scene.id}

                  className={
                    selected?.id ===
                    item.scene.id
                      ? "active"
                      : ""
                  }
                >

                  <td>
                    {String(index + 1)
                      .padStart(2, "0")}
                  </td>

                  <td>
                    <button
                      type="button"

                      className="vertical-scene-link"

                      onClick={() =>
                        setSelectedId(
                          item.scene.id
                        )
                      }
                    >
                      {item.scene.heading ||
                        "Untitled scene"}
                    </button>
                  </td>

                  <td>
                    {formatDuration(
                      item.start
                    )}
                  </td>

                  <td>
                    {formatDuration(
                      item.end
                    )}
                  </td>

                  <td>
                    {item.duration
                      ? formatDuration(
                          item.duration
                        )
                      : "Not set"}
                  </td>

                </tr>
              ))}

            </tbody>

          </table>

        </div>

        <p className="vertical-muted">
          Timing is manually planned.
          Untimed scenes contribute zero seconds.
          Actual screen duration may differ.
        </p>

      </section>

      {selected && (
        <section className="vertical-panel">

          <div className="vertical-section-heading">

            <div>

              <div className="vertical-eyebrow">
                SCENE DEVELOPMENT
              </div>

              <h2>
                {selected.heading ||
                  "Untitled scene"}
              </h2>

              <small>
                {sceneWordCount(selected)}
                {" "}words in screenplay
              </small>

            </div>

            <button
              type="button"
              className="vertical-button"

              onClick={() =>
                onNavigateScene(selected.id)
              }
            >
              Open screenplay scene
              <ArrowRight size={16} />
            </button>

          </div>

          <h3>Planned scene duration</h3>

          <DurationInput
            value={activePlan.seconds}

            onChange={(seconds) =>
              updateScene({ seconds })
            }
          />

          <div className="vertical-two-columns">

            <label>
              Narrative purpose

              <textarea
                rows={4}

                value={activePlan.purpose}

                onChange={(event) =>
                  updateScene({
                    purpose:
                      event.target.value,
                  })
                }

                placeholder={
                  "Why does this scene exist?"
                }
              />
            </label>

            <label>
              Visual composition

              <textarea
                rows={4}

                value={
                  activePlan.composition
                }

                onChange={(event) =>
                  updateScene({
                    composition:
                      event.target.value,
                  })
                }

                placeholder={
                  "Framing, close-ups, movement and staging."
                }
              />
            </label>

            <label>
              On-screen text / subtitles

              <textarea
                rows={4}

                value={
                  activePlan.onScreenText
                }

                onChange={(event) =>
                  updateScene({
                    onScreenText:
                      event.target.value,
                  })
                }

                placeholder={
                  "Titles, messages and subtitle notes."
                }
              />
            </label>

            <label>
              Sound and music

              <textarea
                rows={4}

                value={activePlan.sound}

                onChange={(event) =>
                  updateScene({
                    sound:
                      event.target.value,
                  })
                }

                placeholder={
                  "Dialogue, ambience, score or silence."
                }
              />
            </label>

          </div>

          <label>
            Continuity and editing notes

            <textarea
              rows={4}

              value={
                activePlan.continuity
              }

              onChange={(event) =>
                updateScene({
                  continuity:
                    event.target.value,
                })
              }

              placeholder={
                "Visual continuity, transitions and editorial rhythm."
              }
            />
          </label>

        </section>
      )}

      <section className="vertical-panel">

        <h2>
          <Film size={18} />
          Director's production notes
        </h2>

        <textarea
          rows={6}

          aria-label="Director's production notes"

          value={data.notes}

          onChange={(event) =>
            save({
              notes: event.target.value,
            })
          }

          placeholder={
            "Creative or practical notes for this episode."
          }
        />

      </section>

      <footer className="vertical-footer">

        INKKATHE STUDIO
        <span>
          Offline episode planning
        </span>

      </footer>

    </div>
  );
}

export default function VerticalSeriesPlanner(
  props: Props
) {
  try {
    readPlan(
      props.project,
      props.value
    );
  } catch {
    return (
      <div className="vertical-planner">
        <h1>Unable to read timing plan</h1>

        <p>
          Your screenplay and saved timing
          data have not been overwritten.
          Please export a project backup.
        </p>
      </div>
    );
  }

  return (
    <Planner
      {...props}
      key={props.project.id}
    />
  );
}
