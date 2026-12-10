import {
  useState,
  useEffect,
  useMemo,
  useCallback,
} from "react";

import {
  History,
  Plus,
  Clock,
  FileText,
  Download,
  RotateCcw,
  Trash2,
  Search,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
  GitBranch,
  Eye,
} from "lucide-react";

import type {
  Project,
} from "../model";

import {
  listDrafts,
  saveDraft,
  deleteDraft,
  restoreDraft,
  exportDraft,
  countWords,
  projectSignature,
} from "../utils/draftHistory";

import type {
  DraftSnapshot,
} from "../utils/draftHistory";

import "../styles/draftHistory.css";

interface Props {
  project: Project;

  onRestore: (
    project: Project
  ) => void;
}

type Filter =
  | "all"
  | "manual"
  | "automatic"
  | "before-restore";

export default function DraftHistory({
  project,
  onRestore,
}: Props) {
  const [drafts, setDrafts] =
    useState<DraftSnapshot[]>([]);

  const [selectedId, setSelectedId] =
    useState<string | null>(null);

  const [filter, setFilter] =
    useState<Filter>("all");

  const [search, setSearch] =
    useState("");

  const [name, setName] =
    useState("");

  const [description, setDescription] =
    useState("");

  const [showCreate, setShowCreate] =
    useState(false);

  const [loading, setLoading] =
    useState(true);

  const [busy, setBusy] =
    useState(false);

  const [error, setError] =
    useState("");

  const [notice, setNotice] =
    useState("");

  const refresh = useCallback(
    async () => {
      try {
        const result =
          await listDrafts(
            project.id
          );

        setDrafts(result);

        setSelectedId(
          (previous) => {
            if (
              previous &&
              result.some(
                (item) =>
                  item.id === previous
              )
            ) {
              return previous;
            }

            return (
              result[0]?.id ||
              null
            );
          }
        );

        setError("");
      } catch (error) {
        setError(
          error instanceof Error
            ? error.message
            : "Unable to load draft history."
        );
      } finally {
        setLoading(false);
      }
    },

    [project.id]
  );

  useEffect(() => {
    void refresh();

    const timer =
      window.setInterval(
        refresh,
        15000
      );

    return () =>
      window.clearInterval(timer);
  }, [refresh]);

  const selected = drafts.find(
    (draft) =>
      draft.id === selectedId
  );

  const filteredDrafts = useMemo(
    () =>
      drafts.filter(
        (draft) => {
          const matchesFilter =
            filter === "all" ||
            draft.type === filter;

          const query =
            search
              .trim()
              .toLowerCase();

          const matchesSearch =
            !query ||
            [
              draft.name,
              draft.description,
              draft.project.title,
            ]
              .join(" ")
              .toLowerCase()
              .includes(query);

          return (
            matchesFilter &&
            matchesSearch
          );
        }
      ),

    [drafts, search, filter]
  );

  const currentWords =
    countWords(project);

  const sameAsSelected =
    selected
      ? projectSignature(
          selected.project
        ) ===
        projectSignature(project)
      : false;

  function clearMessages() {
    setError("");
    setNotice("");
  }

  async function createSnapshot() {
    if (
      busy ||
      !name.trim()
    ) {
      return;
    }

    setBusy(true);

    clearMessages();

    try {
      const snapshot =
        await saveDraft(
          project,
          name,
          description,
          "manual"
        );

      await refresh();

      setSelectedId(
        snapshot.id
      );

      setShowCreate(false);
      setName("");
      setDescription("");

      setNotice(
        "Draft saved successfully."
      );
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Could not save draft."
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleRestore(
    snapshot: DraftSnapshot
  ) {
    if (busy) return;

    const confirmed =
      window.confirm(
        `Restore "${snapshot.name}"?\n\n` +
        "Your current working project will be saved as a safety checkpoint first.\n\n" +
        "The entire project, including notes and characters, will be restored. The editor's undo history will reset."
      );

    if (!confirmed) return;

    setBusy(true);

    clearMessages();

    try {
      const restored =
        await restoreDraft(
          project,
          snapshot
        );

      onRestore(restored);
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Draft restoration failed."
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(
    snapshot: DraftSnapshot
  ) {
    if (busy) return;

    const confirmed =
      window.confirm(
        `Permanently delete "${snapshot.name}"?\n\n` +
        "This will not delete your current working project."
      );

    if (!confirmed) return;

    setBusy(true);

    clearMessages();

    try {
      await deleteDraft(
        project.id,
        snapshot.id
      );

      await refresh();

      setNotice(
        "Draft deleted."
      );
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Could not delete draft."
      );
    } finally {
      setBusy(false);
    }
  }

  function openCreate() {
    const manualCount =
      drafts.filter(
        (draft) =>
          draft.type === "manual"
      ).length;

    setName(
      `Draft ${String(
        manualCount + 1
      ).padStart(2, "0")}`
    );

    setDescription("");
    clearMessages();

    setShowCreate(true);
  }

  function formatDate(
    timestamp: number
  ) {
    return new Date(
      timestamp
    ).toLocaleString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  }

  function difference(
    value: number
  ) {
    return value > 0
      ? `+${value}`
      : String(value);
  }

  return (
    <div className="dh-root">

      <header className="dh-header">

        <div className="dh-heading">
          <div className="dh-eyebrow">
            PROJECT MANAGEMENT
          </div>

          <h1>
            Version history
          </h1>

          <p>
            Preserve drafts and recover earlier versions
            of your screenplay.
          </p>
        </div>

        <button
          className="dh-primary"
          disabled={busy}
          onClick={openCreate}
        >
          <Plus size={17} />

          Save new draft
        </button>

      </header>

      <div className="dh-content">

        <aside className="dh-sidebar">

          <div className="dh-current">

            <div className="dh-current-label">
              <span className="dh-live-dot" />

              CURRENT WORKING DRAFT
            </div>

            <strong>
              {project.title ||
                "Untitled project"}
            </strong>

            <small>
              {project.scenes.length} scenes
              {" · "}
              {currentWords.toLocaleString()}
              {" words"}
            </small>

          </div>

          <div className="dh-search">

            <Search size={16} />

            <input
              aria-label="Search drafts"
              placeholder="Search drafts..."

              value={search}

              onChange={(event) =>
                setSearch(
                  event.target.value
                )
              }
            />

          </div>

          <select
            className="dh-filter"
            aria-label="Draft type"

            value={filter}

            onChange={(event) =>
              setFilter(
                event.target.value as Filter
              )
            }
          >
            <option value="all">
              All versions
            </option>

            <option value="manual">
              Manual drafts
            </option>

            <option value="automatic">
              Automatic checkpoints
            </option>

            <option value="before-restore">
              Safety checkpoints
            </option>
          </select>

          <div className="dh-timeline-label">
            SAVED VERSIONS

            <span>
              {filteredDrafts.length}
            </span>
          </div>

          <div className="dh-timeline">

            {loading && (
              <div className="dh-empty-small">
                Loading history...
              </div>
            )}

            {!loading &&
              !filteredDrafts.length && (
                <div className="dh-empty-small">
                  No matching drafts.
                </div>
              )}

            {filteredDrafts.map(
              (draft) => (
                <button
                  key={draft.id}

                  disabled={busy}

                  className={
                    "dh-version " +
                    (
                      draft.id === selectedId
                        ? "selected"
                        : ""
                    )
                  }

                  onClick={() =>
                    setSelectedId(
                      draft.id
                    )
                  }
                >
                  <div
                    className={
                      "dh-version-icon " +
                      draft.type
                    }
                  >
                    {draft.type === "automatic"
                      ? <Clock size={17} />

                      : draft.type === "before-restore"
                        ? <ShieldCheck size={17} />

                        : <GitBranch size={17} />
                    }
                  </div>

                  <div className="dh-version-info">

                    <strong>
                      {draft.name}
                    </strong>

                    <small>
                      {formatDate(
                        draft.createdAt
                      )}
                    </small>

                    <small>
                      {draft.sceneCount}
                      {" scenes · "}

                      {draft.wordCount.toLocaleString()}
                      {" words"}
                    </small>

                  </div>
                </button>
              )
            )}

          </div>

          <div className="dh-storage-info">

            <ShieldCheck size={17} />

            <span>
              Stored locally on this device.
              Manual drafts are not automatically deleted.
            </span>

          </div>

        </aside>

        <main className="dh-detail">

          {error && (
            <div
              className="dh-message error"
              role="alert"
            >
              <AlertCircle size={17} />

              {error}
            </div>
          )}

          {notice && (
            <div
              className="dh-message success"
              role="status"
            >
              <CheckCircle2 size={17} />

              {notice}
            </div>
          )}

          {!selected && (
            <div className="dh-empty">

              <History size={42} />

              <h2>
                Your writing history
              </h2>

              <p>
                Save your first draft to create a
                permanent checkpoint of the current project.
              </p>

              <button
                className="dh-primary"
                disabled={busy}
                onClick={openCreate}
              >
                <Plus size={17} />

                Create draft
              </button>

            </div>
          )}

          {selected && (
            <>
              <div className="dh-detail-header">

                <div>
                  <div className="dh-eyebrow">
                    SAVED VERSION
                  </div>

                  <h2>
                    {selected.name}
                  </h2>

                  <p>
                    {formatDate(
                      selected.createdAt
                    )}
                  </p>
                </div>

                <span className="dh-type">
                  {
                    selected.type === "manual"
                      ? "Manual draft"

                      : selected.type === "automatic"
                        ? "Automatic"

                        : "Safety checkpoint"
                  }
                </span>

              </div>

              {selected.description && (
                <div className="dh-description">
                  {selected.description}
                </div>
              )}

              {sameAsSelected && (
                <div className="dh-identical">
                  <CheckCircle2 size={16} />

                  Identical to the current working project.
                </div>
              )}

              <div className="dh-stat-grid">

                <div className="dh-stat">
                  <span>SCENES</span>

                  <strong>
                    {selected.sceneCount}
                  </strong>
                </div>

                <div className="dh-stat">
                  <span>WORDS</span>

                  <strong>
                    {selected.wordCount.toLocaleString()}
                  </strong>
                </div>

                <div className="dh-stat">
                  <span>NOTES</span>

                  <strong>
                    {
                      Object.keys(
                        selected.project.notes
                      ).length
                    }
                  </strong>
                </div>

              </div>

              <section className="dh-comparison">

                <h3>
                  Compared with current draft
                </h3>

                <div className="dh-comparison-row">
                  <span>Scene difference</span>

                  <strong>
                    {
                      difference(
                        project.scenes.length -
                          selected.sceneCount
                      )
                    }
                  </strong>
                </div>

                <div className="dh-comparison-row">
                  <span>Word difference</span>

                  <strong>
                    {
                      difference(
                        currentWords -
                          selected.wordCount
                      )
                    }
                  </strong>
                </div>

                <small>
                  Positive values indicate that the current
                  draft contains more scenes or words.
                </small>

              </section>

              <div className="dh-preview-header">

                <Eye size={17} />

                <h3>
                  Screenplay preview
                </h3>

                <span>
                  Read only
                </span>

              </div>

              <div className="dh-preview">

                <div className="dh-preview-title">
                  {selected.project.title}
                </div>

                {selected.project.scenes.map(
                  (scene, index) => (
                    <section
                      key={scene.id}
                      className="dh-preview-scene"
                    >
                      <h4>
                        {index + 1}.
                        {" "}
                        {scene.heading}
                      </h4>

                      {scene.blocks.map(
                        (block) => (
                          <p
                            key={block.id}

                            className={
                              "dh-script-" +
                              block.type.toLowerCase()
                            }
                          >
                            {block.text}
                          </p>
                        )
                      )}
                    </section>
                  )
                )}

              </div>

              <div className="dh-actions">

                <button
                  className="dh-danger"
                  disabled={busy}

                  onClick={() =>
                    void handleDelete(
                      selected
                    )
                  }
                >
                  <Trash2 size={16} />

                  Delete
                </button>

                <div className="dh-action-spacer" />

                <button
                  className="dh-secondary"

                  disabled={busy}

                  onClick={() =>
                    exportDraft(selected)
                  }
                >
                  <Download size={16} />

                  Export draft
                </button>

                <button
                  className="dh-primary"

                  disabled={
                    busy ||
                    sameAsSelected
                  }

                  onClick={() =>
                    void handleRestore(
                      selected
                    )
                  }
                >
                  <RotateCcw size={16} />

                  Restore this version
                </button>

              </div>
            </>
          )}

        </main>

      </div>

      {showCreate && (
        <div
          className="dh-modal-overlay"

          onMouseDown={(event) => {
            if (
              event.target ===
                event.currentTarget &&
              !busy
            ) {
              setShowCreate(false);
            }
          }}
        >
          <form
            className="dh-modal"

            role="dialog"

            aria-modal="true"

            aria-labelledby="dh-modal-title"

            onSubmit={(event) => {
              event.preventDefault();

              void createSnapshot();
            }}
          >
            <FileText size={28} />

            <h2 id="dh-modal-title">
              Save a new draft
            </h2>

            <p>
              Create a separate checkpoint without
              changing your current screenplay.
            </p>

            <label>
              Draft name

              <input
                autoFocus

                required

                disabled={busy}

                maxLength={100}

                value={name}

                placeholder="Draft 01"

                onChange={(event) =>
                  setName(
                    event.target.value
                  )
                }
              />
            </label>

            <label>
              Revision notes

              <textarea
                disabled={busy}

                rows={5}

                value={description}

                placeholder="What changed in this draft?"

                onChange={(event) =>
                  setDescription(
                    event.target.value
                  )
                }
              />
            </label>

            {error && (
              <div
                className="dh-message error"
                role="alert"
              >
                {error}
              </div>
            )}

            <div className="dh-modal-actions">

              <button
                type="button"

                className="dh-secondary"

                disabled={busy}

                onClick={() =>
                  setShowCreate(false)
                }
              >
                Cancel
              </button>

              <button
                className="dh-primary"

                type="submit"

                disabled={
                  busy ||
                  !name.trim()
                }
              >
                {busy
                  ? "Saving..."
                  : "Save draft"}
              </button>

            </div>

          </form>

        </div>
      )}

    </div>
  );
}