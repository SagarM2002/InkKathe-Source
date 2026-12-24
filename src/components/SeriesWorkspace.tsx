
import {
  useState,
  useRef,
  type ComponentProps,
} from "react";

import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowDown,
  MonitorPlay,
  Smartphone,
  FolderOpen,
  FileText,
  Plus,
  Clock,
  Trash2,
  Download,
  BookOpen,
  CheckCircle2,
} from "lucide-react";

import Workspace from "./Workspace";

import {
  type Project,
  project as createProject,
  validProject,
  download,
  uid,
} from "../model";

import {
  CHARACTER_KEY,
} from "./CharacterBible";

export const SERIES_KEY =
  "__inkkathe_series_workspace_v1";

type EpisodeStatus =
  | "Planned"
  | "Writing"
  | "First draft"
  | "Rewriting"
  | "Completed";

interface Episode {
  id: string;
  title: string;
  logline: string;
  synopsis: string;
  targetMinutes: number;
  status: EpisodeStatus;
  document: Project;
}

interface Season {
  id: string;
  title: string;
  synopsis: string;
  episodes: Episode[];
}

interface SeriesData {
  version: 1;
  seasons: Season[];
}

type Props = ComponentProps<typeof Workspace>;

type Selection = {
  seasonId: string;
  episodeId: string;
};

const statuses: EpisodeStatus[] = [
  "Planned",
  "Writing",
  "First draft",
  "Rewriting",
  "Completed",
];

export function isSeriesProject(
  project: Project
): boolean {
  return [
    "Series",
    "Web series",
    "Instagram series",
  ].includes(project.kind);
}

function isEpisode(
  value: unknown
): value is Episode {
  if (!value || typeof value !== "object") {
    return false;
  }

  const episode = value as Episode;

  return (
    typeof episode.id === "string" &&
    typeof episode.title === "string" &&
    typeof episode.logline === "string" &&
    typeof episode.synopsis === "string" &&
    Number.isFinite(episode.targetMinutes) &&
    statuses.includes(episode.status) &&
    validProject(episode.document)
  );
}

function readSeries(
  project: Project
): SeriesData {
  const raw = project.notes?.[SERIES_KEY];

  if (!raw) {
    return {
      version: 1,

      seasons: [
        {
          id: uid(),
          title: "Season 01",
          synopsis: "",
          episodes: [],
        },
      ],
    };
  }

  const data = JSON.parse(raw);

  if (
    !data ||
    data.version !== 1 ||
    !Array.isArray(data.seasons) ||
    !data.seasons.every(
      (season: Season) =>
        season &&
        typeof season.id === "string" &&
        typeof season.title === "string" &&
        typeof season.synopsis === "string" &&
        Array.isArray(season.episodes) &&
        season.episodes.every(isEpisode)
    )
  ) {
    throw new Error(
      "The saved series data could not be read."
    );
  }

  return data as SeriesData;
}

function episodeCode(
  season: number,
  episode: number
) {
  return (
    "S" +
    String(season + 1).padStart(2, "0") +
    "E" +
    String(episode + 1).padStart(2, "0")
  );
}

function countWords(episode: Episode) {
  return episode.document.scenes
    .flatMap((scene) => scene.blocks)
    .filter((block) => block.type !== "Marker")
    .map((block) => block.text)
    .join(" ")
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
}

function moveItem<T>(
  items: T[],
  index: number,
  direction: -1 | 1
): T[] {
  const next = [...items];
  const target = index + direction;

  if (
    index < 0 ||
    target < 0 ||
    target >= next.length
  ) {
    return next;
  }

  [next[index], next[target]] = [
    next[target],
    next[index],
  ];

  return next;
}

function SeriesManager(props: Props) {
  const { p, update, back, saved } = props;

  const initial = useRef<SeriesData | null>(
    null
  );

  if (!initial.current) {
    initial.current = readSeries(p);
  }

  const data = p.notes?.[SERIES_KEY]
    ? readSeries(p)
    : initial.current;

  const dataRef = useRef(data);
  dataRef.current = data;

  const projectRef = useRef(p);
  projectRef.current = p;

  const [selectedSeason, setSelectedSeason] =
    useState(
      data.seasons[0]?.id || ""
    );

  const [selectedEpisode, setSelectedEpisode] =
    useState("");

  const [openEpisode, setOpenEpisode] =
    useState<Selection | null>(null);

  const [masterOpen, setMasterOpen] =
    useState(false);

  const [pendingDelete, setPendingDelete] =
    useState<Selection | null>(null);

  const [deleteSeasonId, setDeleteSeasonId] =
    useState<string | null>(null);

  const [search, setSearch] =
    useState("");

  const season = data.seasons.find(
    (item) => item.id === selectedSeason
  );

  const episode = season?.episodes.find(
    (item) => item.id === selectedEpisode
  );

  const seasonIndex = data.seasons.findIndex(
    (item) => item.id === selectedSeason
  );

  const episodes = data.seasons.flatMap(
    (item) => item.episodes
  );

  const completed = episodes.filter(
    (item) => item.status === "Completed"
  ).length;

  const totalMinutes = episodes.reduce(
    (sum, item) =>
      sum + item.targetMinutes,
    0
  );

  const totalWords = episodes.reduce(
    (sum, item) =>
      sum + countWords(item),
    0
  );

  const instagram =
    p.kind === "Instagram series";

  function save(next: SeriesData) {
    dataRef.current = next;

    const current = projectRef.current;

    const updated: Project = {
      ...current,

      notes: {
        ...current.notes,

        [SERIES_KEY]:
          JSON.stringify(next),
      },
    };

    projectRef.current = updated;

    update(updated);
  }

  function updateSeason(
    id: string,
    fields: Partial<Season>
  ) {
    const current = dataRef.current;

    save({
      ...current,

      seasons: current.seasons.map(
        (item) =>
          item.id === id
            ? { ...item, ...fields }
            : item
      ),
    });
  }

  function updateEpisode(
    seasonId: string,
    episodeId: string,
    fields: Partial<Episode>
  ) {
    const current = dataRef.current;

    save({
      ...current,

      seasons: current.seasons.map(
        (item) =>
          item.id === seasonId
            ? {
                ...item,

                episodes: item.episodes.map(
                  (entry) =>
                    entry.id === episodeId
                      ? {
                          ...entry,
                          ...fields,
                        }
                      : entry
                ),
              }
            : item
      ),
    });
  }

  function addSeason() {
    const current = dataRef.current;

    const next: Season = {
      id: uid(),

      title:
        "Season " +
        String(
          current.seasons.length + 1
        ).padStart(2, "0"),

      synopsis: "",
      episodes: [],
    };

    save({
      ...current,

      seasons: [
        ...current.seasons,
        next,
      ],
    });

    setSelectedSeason(next.id);
    setSelectedEpisode("");
  }

  function addEpisode(seasonId: string) {
    const current =
      dataRef.current.seasons.find(
        (item) => item.id === seasonId
      );

    if (!current) {
      return;
    }

    const title =
      "Episode " +
      String(
        current.episodes.length + 1
      ).padStart(2, "0");

    const parent = projectRef.current;

    const document = createProject(
      title,
      parent.author,
      parent.kind
    );

    // Copy the current character bible.
    // The episode can subsequently edit its
    // own character information independently.

    const characters =
      parent.notes?.[CHARACTER_KEY];

    if (characters) {
      document.notes[CHARACTER_KEY] =
        characters;
    }

    const next: Episode = {
      id: uid(),
      title,
      logline: "",
      synopsis: "",
      targetMinutes: instagram ? 3 : 35,
      status: "Planned",
      document,
    };

    updateSeason(seasonId, {
      episodes: [
        ...current.episodes,
        next,
      ],
    });

    setSelectedSeason(seasonId);
    setSelectedEpisode(next.id);
  }

  function removeSeason(id: string) {
    const current = dataRef.current;

    const remaining = current.seasons.filter(
      (item) => item.id !== id
    );

    save({
      ...current,
      seasons: remaining,
    });

    if (selectedSeason === id) {
      setSelectedSeason(
        remaining[0]?.id || ""
      );

      setSelectedEpisode("");
    }

    setDeleteSeasonId(null);
  }

  function removeEpisode(
    seasonId: string,
    episodeId: string
  ) {
    const current =
      dataRef.current.seasons.find(
        (item) => item.id === seasonId
      );

    if (!current) return;

    const remaining =
      current.episodes.filter(
        (item) => item.id !== episodeId
      );

    updateSeason(seasonId, {
      episodes: remaining,
    });

    if (selectedEpisode === episodeId) {
      setSelectedEpisode(
        remaining[0]?.id || ""
      );
    }

    setPendingDelete(null);
  }

  function renameEpisode(
    seasonId: string,
    entry: Episode,
    title: string
  ) {
    updateEpisode(
      seasonId,
      entry.id,

      {
        title,

        document: {
          ...entry.document,
          title,
        },
      }
    );
  }

  function copySeriesCharacters(
    seasonId: string,
    entry: Episode
  ) {
    const characters =
      projectRef.current.notes?.[
        CHARACTER_KEY
      ];

    if (!characters) return;

    updateEpisode(
      seasonId,
      entry.id,

      {
        document: {
          ...entry.document,

          notes: {
            ...entry.document.notes,
            [CHARACTER_KEY]: characters,
          },
        },
      }
    );
  }

  // Main series workspace.
  // The existing screenplay and development
  // modules remain untouched.

  if (masterOpen) {
    return (
      <Workspace
        {...props}
        key={p.id}
        back={() =>
          setMasterOpen(false)
        }
      />
    );
  }

  // Independent episode workspace.

  if (openEpisode) {
    const activeSeason = data.seasons.find(
      (item) =>
        item.id === openEpisode.seasonId
    );

    const activeEpisode =
      activeSeason?.episodes.find(
        (item) =>
          item.id === openEpisode.episodeId
      );

    if (activeEpisode) {
      const documentId =
        p.id +
        "--episode--" +
        activeEpisode.id;

      const document: Project = {
        ...activeEpisode.document,

        id: documentId,
      };

      return (
        <Workspace
          {...props}

          key={documentId}

          p={document}

          back={() =>
            setOpenEpisode(null)
          }

          update={(changed: Project) => {
            updateEpisode(
              openEpisode.seasonId,
              openEpisode.episodeId,

              {
                title: changed.title,

                document: {
                  ...changed,

                  id:
                    activeEpisode.document.id,

                  updated: Date.now(),
                },
              }
            );
          }}
        />
      );
    }
  }

  return (
    <div className="series-hub">

      <header className="series-topbar">

        <button
          className="series-icon-button"
          type="button"
          onClick={back}
          title="Back to projects"
          aria-label="Back to projects"
        >
          <ArrowLeft size={19} />
        </button>

        <div className="series-breadcrumb">
          Projects
          <span>/</span>
          {p.title}
        </div>

        <div className="series-spacer" />

        <span className="series-save-state">
          <CheckCircle2 size={15} />

          {saved
            ? (props.filePath ? "All changes saved" : "Recovery saved")
            : (props.fileError ? "File not saved" : "Saving...")}
        </span>

        <small title={props.filePath || "Recovery storage"} style={{maxWidth:180,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{props.filePath || "No linked project file"}</small>
        <button type="button" className="series-secondary" onClick={props.onSave || (() => download(p))}>Save</button>
        {props.onReveal && <button type="button" className="series-secondary" onClick={props.onReveal}>Folder</button>}
        <button
          type="button"
          className="series-secondary"
          onClick={props.onSaveAs || (() => download(p))}
        >
          <Download size={16} />
          Save series as
        </button>

      </header>

      <div className="series-layout">

        <aside className="series-sidebar">

          <div className="series-sidebar-title">
            SERIES WORKSPACE
          </div>

          <button
            type="button"
            className="series-master-button"
            onClick={() =>
              setMasterOpen(true)
            }
          >
            <BookOpen size={19} />

            <span>
              <strong>Series development</strong>

              <small>
                Story, characters and architecture
              </small>
            </span>

            <ArrowRight size={15} />
          </button>

          <div className="series-sidebar-heading">
            <span>SEASONS</span>

            <button
              type="button"
              className="series-icon-button"
              aria-label="Add season"
              title="Add season"
              onClick={addSeason}
            >
              <Plus size={17} />
            </button>
          </div>

          {data.seasons.map((item, index) => (
            <button
              type="button"

              key={item.id}

              className={
                "series-season-link " +
                (
                  item.id === selectedSeason
                    ? "active"
                    : ""
                )
              }

              onClick={() => {
                setSelectedSeason(item.id);
                setSelectedEpisode(
                  item.episodes[0]?.id || ""
                );
              }}
            >
              <FolderOpen
                size={19}
                strokeWidth={1.5}
              />

              <div>
                <strong>{item.title}</strong>

                <small>
                  {item.episodes.length} episodes
                </small>
              </div>

              <span>
                {String(index + 1)
                  .padStart(2, "0")}
              </span>

            </button>
          ))}

          <button
            type="button"
            className="series-add-button"
            onClick={addSeason}
          >
            <Plus size={16} />
            New season
          </button>

          <div className="series-sidebar-footer">
            <span className="series-online-dot" />
            Offline workspace
          </div>

        </aside>

        <main className="series-main">

          <section className="series-hero">

            <div>
              <div className="series-eyebrow">
                {instagram
                  ? "INSTAGRAM SERIES"
                  : "WEB SERIES"}
              </div>

              <h1>{p.title}</h1>

              <p>
                {p.author || "Untitled author"}
              </p>
            </div>

            <div className="series-hero-icon">
              {instagram
                ? <Smartphone
                    size={70}
                    strokeWidth={0.9}
                  />
                : <MonitorPlay
                    size={80}
                    strokeWidth={0.9}
                  />
              }
            </div>

          </section>

          <div className="series-stats">

            <div>
              <small>Seasons</small>
              <strong>
                {data.seasons.length}
              </strong>
            </div>

            <div>
              <small>Episodes</small>
              <strong>
                {episodes.length}
              </strong>
            </div>

            <div>
              <small>Completed</small>
              <strong>
                {completed}
              </strong>
            </div>

            <div>
              <small>Planned minutes</small>
              <strong>
                {totalMinutes}
              </strong>
            </div>

          </div>

          <div className="series-total-progress">

            <span>
              {totalWords.toLocaleString()} words
              across all episodes
            </span>

            <span>
              {episodes.length
                ? Math.round(
                    completed /
                    episodes.length * 100
                  )
                : 0
              }% completed
            </span>

          </div>

          {season ? (
            <>

              <section className="series-season-details">

                <div className="series-heading-row">

                  <div>
                    <div className="series-eyebrow">
                      SEASON DEVELOPMENT
                    </div>

                    <input
                      className="series-season-title"

                      aria-label="Season title"

                      value={season.title}

                      onChange={(event) =>
                        updateSeason(
                          season.id,

                          {
                            title:
                              event.target.value,
                          }
                        )
                      }
                    />
                  </div>

                  <div className="series-action-group">

                    <button
                      type="button"

                      className="series-icon-button"

                      aria-label="Move season up"

                      disabled={seasonIndex === 0}

                      onClick={() =>
                        save({
                          ...data,

                          seasons: moveItem(
                            data.seasons,
                            seasonIndex,
                            -1
                          ),
                        })
                      }
                    >
                      <ArrowUp size={16} />
                    </button>

                    <button
                      type="button"

                      className="series-icon-button"

                      aria-label="Move season down"

                      disabled={
                        seasonIndex ===
                        data.seasons.length - 1
                      }

                      onClick={() =>
                        save({
                          ...data,

                          seasons: moveItem(
                            data.seasons,
                            seasonIndex,
                            1
                          ),
                        })
                      }
                    >
                      <ArrowDown size={16} />
                    </button>

                    <button
                      type="button"

                      className="series-icon-button series-danger"

                      aria-label="Delete season"

                      onClick={() =>
                        setDeleteSeasonId(
                          season.id
                        )
                      }
                    >
                      <Trash2 size={16} />
                    </button>

                  </div>

                </div>

                <label>
                  Season synopsis

                  <textarea
                    rows={4}

                    value={season.synopsis}

                    onChange={(event) =>
                      updateSeason(
                        season.id,

                        {
                          synopsis:
                            event.target.value,
                        }
                      )
                    }

                    placeholder={
                      "Describe the overall narrative and character journey of this season."
                    }
                  />
                </label>

                {deleteSeasonId === season.id && (
                  <div className="series-warning">

                    <strong>
                      Delete {season.title}?
                    </strong>

                    <p>
                      This removes all episodes
                      and screenplay documents
                      contained in this season.
                      Export a backup first.
                    </p>

                    <div className="series-action-group">

                      <button
                        type="button"

                        className="series-secondary"

                        onClick={() =>
                          setDeleteSeasonId(null)
                        }
                      >
                        Cancel
                      </button>

                      <button
                        type="button"

                        className="series-secondary series-danger"

                        onClick={() =>
                          removeSeason(season.id)
                        }
                      >
                        Delete season
                      </button>

                    </div>

                  </div>
                )}

              </section>

              <section className="series-episodes">

                <div className="series-heading-row">

                  <div>
                    <h2>Episodes</h2>

                    <small>
                      Individual screenplay documents
                    </small>
                  </div>

                  <button
                    type="button"

                    className="series-primary"

                    onClick={() =>
                      addEpisode(season.id)
                    }
                  >
                    <Plus size={17} />
                    New episode
                  </button>

                </div>

                <input
                  className="series-search"

                  value={search}

                  onChange={(event) =>
                    setSearch(
                      event.target.value
                    )
                  }

                  placeholder="Find an episode..."
                  aria-label="Find an episode"
                />

                {season.episodes.map(
                  (item, index) => {
                    if (
                      !item.title
                        .toLowerCase()
                        .includes(
                          search.toLowerCase()
                        )
                    ) {
                      return null;
                    }

                    return (
                      <div
                        key={item.id}

                        className={
                          "series-episode-card " +
                          (
                            item.id ===
                            selectedEpisode
                              ? "active"
                              : ""
                          )
                        }
                      >

                        <button
                          type="button"

                          className="series-episode-main"

                          onClick={() =>
                            setSelectedEpisode(
                              item.id
                            )
                          }
                        >

                          <span className="series-episode-number">
                            {episodeCode(
                              seasonIndex,
                              index
                            )}
                          </span>

                          <FileText
                            size={23}
                            strokeWidth={1.4}
                          />

                          <span className="series-episode-info">

                            <strong>
                              {item.title ||
                                "Untitled episode"}
                            </strong>

                            <small>
                              {
                                item.document
                                  .scenes.length
                              } scenes
                              {" · "}
                              {item.targetMinutes} min
                            </small>

                          </span>

                          <span
                            className={
                              "series-status " +
                              (
                                item.status ===
                                "Completed"
                                  ? "completed"
                                  : ""
                              )
                            }
                          >
                            {item.status}
                          </span>

                        </button>

                        <div className="series-episode-actions">

                          <button
                            type="button"

                            className="series-icon-button"

                            disabled={index === 0}

                            title="Move episode up"

                            aria-label="Move episode up"

                            onClick={() =>
                              updateSeason(
                                season.id,

                                {
                                  episodes: moveItem(
                                    season.episodes,
                                    index,
                                    -1
                                  ),
                                }
                              )
                            }
                          >
                            <ArrowUp size={14} />
                          </button>

                          <button
                            type="button"

                            className="series-icon-button"

                            disabled={
                              index ===
                              season.episodes.length - 1
                            }

                            title="Move episode down"

                            aria-label="Move episode down"

                            onClick={() =>
                              updateSeason(
                                season.id,

                                {
                                  episodes: moveItem(
                                    season.episodes,
                                    index,
                                    1
                                  ),
                                }
                              )
                            }
                          >
                            <ArrowDown size={14} />
                          </button>

                          <button
                            type="button"

                            className="series-secondary"

                            onClick={() =>
                              setOpenEpisode({
                                seasonId: season.id,
                                episodeId: item.id,
                              })
                            }
                          >
                            Open
                            <ArrowRight size={14} />
                          </button>

                        </div>

                      </div>
                    );
                  }
                )}

                {!season.episodes.length && (
                  <div className="series-empty">

                    <MonitorPlay
                      size={45}
                      strokeWidth={1}
                    />

                    <h3>No episodes yet</h3>

                    <p>
                      Create your first episode
                      and begin writing.
                    </p>

                    <button
                      type="button"

                      className="series-primary"

                      onClick={() =>
                        addEpisode(season.id)
                      }
                    >
                      <Plus size={16} />
                      Create first episode
                    </button>

                  </div>
                )}

              </section>

              {episode && (
                <section className="series-episode-details">

                  <div className="series-eyebrow">
                    EPISODE DEVELOPMENT
                  </div>

                  <input
                    className="series-season-title"

                    aria-label="Episode title"

                    value={episode.title}

                    onChange={(event) =>
                      renameEpisode(
                        season.id,
                        episode,
                        event.target.value
                      )
                    }
                  />

                  <div className="series-field-grid">

                    <label>
                      <span>
                        <Clock size={14} />
                        Target duration (minutes)
                      </span>

                      <input
                        type="number"
                        min={0.5}
                        max={300}
                        step={0.5}

                        value={
                          episode.targetMinutes
                        }

                        onChange={(event) =>
                          updateEpisode(
                            season.id,
                            episode.id,

                            {
                              targetMinutes:
                                Math.max(
                                  0.5,

                                  Math.min(
                                    300,

                                    Number(
                                      event.target.value
                                    ) || 0.5
                                  )
                                ),
                            }
                          )
                        }
                      />

                    </label>

                    <label>
                      Draft status

                      <select
                        value={episode.status}

                        onChange={(event) =>
                          updateEpisode(
                            season.id,
                            episode.id,

                            {
                              status:
                                event.target
                                  .value as EpisodeStatus,
                            }
                          )
                        }
                      >
                        {statuses.map((status) => (
                          <option key={status}>
                            {status}
                          </option>
                        ))}
                      </select>

                    </label>

                  </div>

                  <label>
                    Episode logline

                    <textarea
                      rows={3}

                      value={episode.logline}

                      onChange={(event) =>
                        updateEpisode(
                          season.id,
                          episode.id,

                          {
                            logline:
                              event.target.value,
                          }
                        )
                      }

                      placeholder={
                        "What is this episode about?"
                      }
                    />

                  </label>

                  <label>
                    Episode synopsis

                    <textarea
                      rows={7}

                      value={episode.synopsis}

                      onChange={(event) =>
                        updateEpisode(
                          season.id,
                          episode.id,

                          {
                            synopsis:
                              event.target.value,
                          }
                        )
                      }

                      placeholder={
                        "Develop the episode's story, conflict and ending."
                      }
                    />
                  </label>

                  <div className="series-action-group">

                    <button
                      type="button"

                      className="series-secondary"

                      disabled={
                        !p.notes?.[CHARACTER_KEY]
                      }

                      onClick={() => {
                        if (
                          window.confirm(
                            "Replace this episode's character bible with the current series character bible?"
                          )
                        ) {
                          copySeriesCharacters(
                            season.id,
                            episode
                          );
                        }
                      }}
                    >
                      Copy series characters
                    </button>

                    <button
                      type="button"

                      className="series-primary"

                      onClick={() =>
                        setOpenEpisode({
                          seasonId: season.id,
                          episodeId: episode.id,
                        })
                      }
                    >
                      Write screenplay
                      <ArrowRight size={16} />
                    </button>

                  </div>

                  <div className="series-delete-area">

                    {pendingDelete?.episodeId ===
                      episode.id &&
                    pendingDelete.seasonId ===
                      season.id ? (
                      <div className="series-warning">

                        <strong>
                          Delete this episode?
                        </strong>

                        <p>
                          This removes its screenplay
                          and development notes from
                          the series. Make a backup
                          before deleting.
                        </p>

                        <div className="series-action-group">

                          <button
                            type="button"

                            className="series-secondary"

                            onClick={() =>
                              setPendingDelete(null)
                            }
                          >
                            Cancel
                          </button>

                          <button
                            type="button"

                            className="series-secondary series-danger"

                            onClick={() =>
                              removeEpisode(
                                season.id,
                                episode.id
                              )
                            }
                          >
                            Delete episode
                          </button>

                        </div>

                      </div>
                    ) : (
                      <button
                        type="button"

                        className="series-secondary series-danger"

                        onClick={() =>
                          setPendingDelete({
                            seasonId: season.id,
                            episodeId: episode.id,
                          })
                        }
                      >
                        <Trash2 size={15} />
                        Delete episode
                      </button>
                    )}

                  </div>

                </section>
              )}

            </>
          ) : (
            <div className="series-empty">

              <FolderOpen
                size={45}
                strokeWidth={1}
              />

              <h3>Create a season</h3>

              <button
                type="button"

                className="series-primary"

                onClick={addSeason}
              >
                <Plus size={16} />
                New season
              </button>

            </div>
          )}

        </main>

      </div>

    </div>
  );
}

export default function SeriesWorkspace(
  props: Props
) {
  if (!isSeriesProject(props.p)) {
    return <Workspace {...props} />;
  }

  try {
    readSeries(props.p);
  } catch {
    return (
      <div className="series-hub">
        <main className="series-main">

          <h2>Unable to read series data</h2>

          <p>
            Your existing project has not
            been overwritten.
          </p>

          <div className="series-action-group">

            <button
              className="series-secondary"

              onClick={props.back}
            >
              Back to projects
            </button>

            <button
              className="series-primary"

              onClick={() =>
                download(props.p)
              }
            >
              Save project as
            </button>

          </div>

        </main>
      </div>
    );
  }

  return (
    <SeriesManager
      {...props}
      key={props.p.id}
    />
  );
}
