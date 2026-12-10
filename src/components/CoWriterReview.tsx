
import { useMemo, useRef, useState } from "react";

import {
  Upload,
  Download,
  Users,
  CheckCircle2,
  AlertTriangle,
  FileText,
  ArrowRight,
  ShieldCheck,
  GitCompare,
} from "lucide-react";

import {
  type Project,
  type Scene,
  download,
  validProject,
} from "../model";

import { saveDraft } from "../utils/draftHistory";

import "../styles/coWriterReview.css";

interface Props {
  project: Project;
  onApply: (project: Project) => void;
}

type ReviewStatus =
  | "Ready"
  | "Conflict"
  | "Applied"
  | "New scene"
  | "Deleted scene";

interface ReviewItem {
  id: string;
  original?: Scene;
  current?: Scene;
  incoming?: Scene;
  status: ReviewStatus;
}

function canonical(value: unknown): string {
  if (Array.isArray(value)) {
    return (
      "[" +
      value.map(canonical).join(",") +
      "]"
    );
  }

  if (value && typeof value === "object") {
    const object =
      value as Record<string, unknown>;

    return (
      "{" +
      Object.keys(object)
        .filter((key) => object[key] !== undefined)
        .sort()
        .map(
          (key) =>
            JSON.stringify(key) +
            ":" +
            canonical(object[key])
        )
        .join(",") +
      "}"
    );
  }

  return JSON.stringify(value) ?? "undefined";
}

function same(
  a?: Scene,
  b?: Scene
): boolean {
  return canonical(a) === canonical(b);
}

function validateScenes(
  scenes: Scene[]
) {
  const ids = new Set<string>();

  for (const scene of scenes) {
    if (!scene.id || ids.has(scene.id)) {
      throw new Error(
        "Missing or duplicate scene ID."
      );
    }

    ids.add(scene.id);

    for (const block of scene.blocks) {
      if (!block.id || ids.has(block.id)) {
        throw new Error(
          "Missing or duplicate screenplay block ID."
        );
      }

      ids.add(block.id);
    }
  }
}

async function readProject(
  file: File
): Promise<Project> {
  if (file.size > 25 * 1024 * 1024) {
    throw new Error(
      "The project file exceeds 25 MB."
    );
  }

  const data: unknown = JSON.parse(
    await file.text()
  );

  if (!validProject(data)) {
    throw new Error(
      "Select a valid InkKathe project backup."
    );
  }

  validateScenes(data.scenes);

  return data;
}

function buildReview(
  original: Project,
  current: Project,
  incoming: Project
): ReviewItem[] {
  const originalMap = new Map(
    original.scenes.map(
      (scene) => [scene.id, scene]
    )
  );

  const currentMap = new Map(
    current.scenes.map(
      (scene) => [scene.id, scene]
    )
  );

  const incomingMap = new Map(
    incoming.scenes.map(
      (scene) => [scene.id, scene]
    )
  );

  const ids = new Set([
    ...incoming.scenes.map((s) => s.id),
    ...original.scenes.map((s) => s.id),
  ]);

  const result: ReviewItem[] = [];

  for (const id of ids) {
    const base = originalMap.get(id);
    const local = currentMap.get(id);
    const remote = incomingMap.get(id);

    if (same(base, remote)) {
      continue;
    }

    let status: ReviewStatus;

    if (same(local, remote)) {
      status = "Applied";
    } else if (!same(base, local)) {
      status = "Conflict";
    } else if (!base && remote) {
      status = "New scene";
    } else if (base && !remote) {
      status = "Deleted scene";
    } else {
      status = "Ready";
    }

    result.push({
      id,
      original: base,
      current: local,
      incoming: remote,
      status,
    });
  }

  return result;
}

function ScenePreview({
  scene,
  label,
}: {
  scene?: Scene;
  label: string;
}) {
  return (
    <div className="cwr-preview">
      <div className="cwr-preview-label">
        {label}
      </div>

      {!scene ? (
        <div className="cwr-empty">
          Scene not present in this draft.
        </div>
      ) : (
        <div className="cwr-paper">
          <h3>{scene.heading}</h3>

          {scene.blocks.map((block) => (
            <div
              key={block.id}
              className={
                "cwr-line cwr-" +
                block.type.toLowerCase()
              }
            >
              {block.text || "\u00a0"}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function CoWriterReview({
  project,
  onApply,
}: Props) {
  const [baseline, setBaseline] =
    useState<Project | null>(null);

  const [revised, setRevised] =
    useState<Project | null>(null);

  const [baselineName, setBaselineName] =
    useState("");

  const [revisedName, setRevisedName] =
    useState("");

  const [selectedId, setSelectedId] =
    useState("");

  const [dismissed, setDismissed] =
    useState<string[]>([]);

  const [showOriginal, setShowOriginal] =
    useState(false);

  const [error, setError] =
    useState("");

  const [message, setMessage] =
    useState("");

  const [busy, setBusy] =
    useState(false);

  const latestProject = useRef(project);
  latestProject.current = project;

  const originalInput =
    useRef<HTMLInputElement>(null);

  const revisedInput =
    useRef<HTMLInputElement>(null);

  const changes = useMemo(
    () =>
      baseline && revised
        ? buildReview(
            baseline,
            project,
            revised
          )
        : [],
    [baseline, project, revised]
  );

  const pending = changes.filter(
    (item) =>
      item.status !== "Applied" &&
      !dismissed.includes(item.id)
  );

  const selected =
    changes.find(
      (item) => item.id === selectedId
    ) || pending[0];

  const conflictCount = pending.filter(
    (item) => item.status === "Conflict"
  ).length;

  const acceptedCount = changes.filter(
    (item) => item.status === "Applied"
  ).length;

  async function loadFile(
    file: File,
    kind: "original" | "revised"
  ) {
    setBusy(true);
    setError("");
    setMessage("");

    try {
      const data = await readProject(file);

      const other =
        kind === "original"
          ? revised
          : baseline;

      if (other) {
        const otherIds = new Set(
          other.scenes.map((s) => s.id)
        );

        const related = data.scenes.some(
          (s) => otherIds.has(s.id)
        );

        if (
          !related &&
          data.id !== other.id
        ) {
          throw new Error(
            "These drafts do not share any scene IDs. " +
              "Make sure they belong to the same screenplay."
          );
        }
      }

      if (kind === "original") {
        const localIds = new Set(
          latestProject.current.scenes.map(
            (s) => s.id
          )
        );

        if (
          data.id !== latestProject.current.id &&
          !data.scenes.some(
            (s) => localIds.has(s.id)
          )
        ) {
          throw new Error(
            "The original backup does not appear " +
              "to belong to this screenplay."
          );
        }

        setBaseline(data);
        setBaselineName(file.name);
      } else {
        setRevised(data);
        setRevisedName(file.name);
      }

      setDismissed([]);
      setSelectedId("");
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Unable to read the project."
      );
    } finally {
      setBusy(false);
    }
  }

  function resetReview() {
    setBaseline(null);
    setRevised(null);
    setBaselineName("");
    setRevisedName("");
    setSelectedId("");
    setDismissed([]);
    setMessage("");
    setError("");
  }

  async function applyChange(
    item: ReviewItem
  ) {
    if (busy) return;

    const before = latestProject.current;

    const actual = before.scenes.find(
      (s) => s.id === item.id
    );

    if (!same(actual, item.current)) {
      setError(
        "This scene changed during review. " +
          "Review its latest version before accepting."
      );
      return;
    }

    const warning =
      item.status === "Conflict"
        ? "Both writers modified this scene. Accepting " +
          "will replace your current scene with the " +
          "co-writer's version."
        : !item.incoming
        ? "Accepting will remove this scene."
        : "Accept this co-writer's scene revision?";

    if (
      !window.confirm(
        warning +
          "\n\nA recovery snapshot will be created first."
      )
    ) {
      return;
    }

    setBusy(true);
    setError("");
    setMessage("");

    try {
      let scenes = [...before.scenes];

      const index = scenes.findIndex(
        (s) => s.id === item.id
      );

      if (item.incoming) {
        const nextScene =
          structuredClone(item.incoming);

        if (index >= 0) {
          scenes[index] = nextScene;
        } else {
          // Insert a new scene near its closest
          // preceding scene in the revised draft.
          const incomingIndex =
            revised?.scenes.findIndex(
              (s) => s.id === item.id
            ) ?? -1;

          let insertAt = scenes.length;

          if (revised && incomingIndex >= 0) {
            for (
              let i = incomingIndex - 1;
              i >= 0;
              i--
            ) {
              const previousIndex =
                scenes.findIndex(
                  (s) =>
                    s.id === revised.scenes[i].id
                );

              if (previousIndex >= 0) {
                insertAt = previousIndex + 1;
                break;
              }
            }
          }

          scenes.splice(
            insertAt,
            0,
            nextScene
          );
        }
      } else {
        scenes = scenes.filter(
          (s) => s.id !== item.id
        );
      }

      if (!scenes.length) {
        throw new Error(
          "The final scene cannot be removed here."
        );
      }

      validateScenes(scenes);

      await saveDraft(
        before,
        "Before co-writer review",
        "Recovery snapshot before accepting scene changes.",
        "before-restore"
      );

      if (
        canonical(latestProject.current) !==
        canonical(before)
      ) {
        throw new Error(
          "The project changed while saving recovery. " +
            "Please try again."
        );
      }

      onApply({
        ...before,
        scenes,
        updated: Date.now(),
      });

      setSelectedId("");
      setMessage("Scene revision accepted.");
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Unable to apply scene revision."
      );
    } finally {
      setBusy(false);
    }
  }

  function keepLocal(
    item: ReviewItem
  ) {
    setDismissed(
      (previous) => [...previous, item.id]
    );

    setSelectedId("");

    setMessage(
      "Your version has been retained."
    );
  }

  return (
    <div className="cwr-root">
      <header className="cwr-header">
        <div>
          <div className="cwr-eyebrow">
            COLLABORATIVE WRITING
          </div>

          <h1>
            <Users size={26} />
            Co-writer Review
          </h1>

          <p>
            Compare, review and accept revisions
            without overwriting your screenplay.
          </p>
        </div>

        <div className="cwr-badge">
          <ShieldCheck size={16} />
          Offline review
        </div>
      </header>

      <div className="cwr-import-grid">
        <section className="cwr-card">
          <span className="cwr-eyebrow">
            STEP 01
          </span>

          <h3>Original shared draft</h3>

          <p>
            Load the exact backup you originally
            shared with your co-writer.
          </p>

          <input
            ref={originalInput}
            type="file"
            accept=".inkkathe,.takeone,.json"
            hidden
            onChange={(event) => {
              const file =
                event.target.files?.[0];

              if (file) {
                void loadFile(
                  file,
                  "original"
                );
              }

              event.target.value = "";
            }}
          />

          <button
            className="cwr-button"
            disabled={busy}
            onClick={() =>
              originalInput.current?.click()
            }
          >
            <Upload size={16} />
            Load original draft
          </button>

          {baseline && (
            <div className="cwr-loaded">
              <CheckCircle2 size={15} />
              {baselineName}
            </div>
          )}
        </section>

        <section className="cwr-card">
          <span className="cwr-eyebrow">
            STEP 02
          </span>

          <h3>Co-writer's revised draft</h3>

          <p>
            Load the completed revision your
            co-writer sent back.
          </p>

          <input
            ref={revisedInput}
            type="file"
            accept=".inkkathe,.takeone,.json"
            hidden
            onChange={(event) => {
              const file =
                event.target.files?.[0];

              if (file) {
                void loadFile(
                  file,
                  "revised"
                );
              }

              event.target.value = "";
            }}
          />

          <button
            className="cwr-button"
            disabled={busy}
            onClick={() =>
              revisedInput.current?.click()
            }
          >
            <Upload size={16} />
            Load revised draft
          </button>

          {revised && (
            <div className="cwr-loaded">
              <CheckCircle2 size={15} />
              {revisedName}
            </div>
          )}
        </section>

        <section className="cwr-card">
          <span className="cwr-eyebrow">
            YOUR WORKING COPY
          </span>

          <h3>{project.title}</h3>

          <p>
            {project.scenes.length} scenes.
            Create a backup before sharing your work.
          </p>

          <button
            className="cwr-button"
            onClick={() =>
              download(latestProject.current)
            }
          >
            <Download size={16} />
            Download current draft
          </button>
        </section>
      </div>

      {error && (
        <div
          className="cwr-error"
          role="alert"
        >
          <AlertTriangle size={18} />
          {error}
        </div>
      )}

      {message && (
        <div
          className="cwr-success"
          role="status"
        >
          <CheckCircle2 size={18} />
          {message}
        </div>
      )}

      {baseline && revised ? (
        <>
          <div className="cwr-stats">
            <div>
              <strong>{changes.length}</strong>
              <span>Revised scenes</span>
            </div>

            <div>
              <strong>{pending.length}</strong>
              <span>Pending review</span>
            </div>

            <div>
              <strong>{conflictCount}</strong>
              <span>Conflicts</span>
            </div>

            <div>
              <strong>{acceptedCount}</strong>
              <span>Already matched</span>
            </div>

            <button
              className="cwr-button"
              disabled={busy}
              onClick={resetReview}
            >
              Reset review
            </button>
          </div>

          <div className="cwr-review-layout">
            <aside className="cwr-scene-list">
              <h3>Scene revisions</h3>

              {changes.length === 0 && (
                <p className="cwr-empty">
                  No scene content changes found.
                </p>
              )}

              {changes.map((item) => (
                <button
                  key={item.id}
                  className={
                    "cwr-scene-item " +
                    (selected?.id === item.id
                      ? "active"
                      : "")
                  }
                  disabled={busy}
                  onClick={() =>
                    setSelectedId(item.id)
                  }
                >
                  <FileText size={17} />

                  <div>
                    <strong>
                      {item.incoming?.heading ||
                        item.original?.heading ||
                        "Untitled scene"}
                    </strong>

                    <small
                      className={
                        item.status === "Conflict"
                          ? "cwr-conflict-text"
                          : ""
                      }
                    >
                      {dismissed.includes(
                        item.id
                      ) &&
                      item.status !== "Applied"
                        ? "Local version retained"
                        : item.status}
                    </small>
                  </div>
                </button>
              ))}
            </aside>

            <main className="cwr-comparison">
              {selected ? (
                <>
                  <div className="cwr-compare-header">
                    <div>
                      <span className="cwr-eyebrow">
                        SCENE COMPARISON
                      </span>

                      <h2>
                        {selected.incoming?.heading ||
                          selected.original?.heading ||
                          "Untitled scene"}
                      </h2>
                    </div>

                    <label className="cwr-toggle">
                      <input
                        type="checkbox"
                        checked={showOriginal}
                        onChange={(event) =>
                          setShowOriginal(
                            event.target.checked
                          )
                        }
                      />
                      Show original
                    </label>
                  </div>

                  {selected.status === "Conflict" && (
                    <div className="cwr-error">
                      <AlertTriangle size={18} />

                      Both writers changed this scene.
                      Compare both versions carefully
                      before accepting.
                    </div>
                  )}

                  {showOriginal && (
                    <ScenePreview
                      scene={selected.original}
                      label="ORIGINAL SHARED DRAFT"
                    />
                  )}

                  <div className="cwr-compare-grid">
                    <ScenePreview
                      scene={selected.current}
                      label="YOUR CURRENT DRAFT"
                    />

                    <ScenePreview
                      scene={selected.incoming}
                      label="CO-WRITER'S REVISION"
                    />
                  </div>

                  <div className="cwr-actions">
                    <span className="cwr-eyebrow">
                      {selected.status}
                    </span>

                    {selected.status !== "Applied" && (
                      <>
                        {dismissed.includes(
                          selected.id
                        ) ? (
                          <button
                            className="cwr-button"
                            onClick={() =>
                              setDismissed(
                                (previous) =>
                                  previous.filter(
                                    (id) =>
                                      id !==
                                      selected.id
                                  )
                              )
                            }
                          >
                            Reopen review
                          </button>
                        ) : (
                          <>
                            <button
                              className="cwr-button"
                              disabled={busy}
                              onClick={() =>
                                keepLocal(selected)
                              }
                            >
                              Keep my version
                            </button>

                            <button
                              className="cwr-primary"
                              disabled={busy}
                              onClick={() =>
                                void applyChange(
                                  selected
                                )
                              }
                            >
                              <CheckCircle2 size={17} />

                              {busy
                                ? "Saving..."
                                : selected.status ===
                                  "Conflict"
                                ? "Use co-writer's version"
                                : "Accept revision"}
                            </button>
                          </>
                        )}
                      </>
                    )}
                  </div>
                </>
              ) : (
                <div className="cwr-welcome">
                  <CheckCircle2 size={40} />
                  <h2>Review complete</h2>
                  <p>
                    No pending scene revisions.
                  </p>
                </div>
              )}
            </main>
          </div>
        </>
      ) : (
        <div className="cwr-welcome">
          <GitCompare size={48} strokeWidth={1.2} />

          <h2>Good writing is collaborative.</h2>

          <p>
            Load the original and revised project
            files to begin your three-way comparison.
          </p>

          <div className="cwr-workflow">
            <span>Original draft</span>
            <ArrowRight size={17} />
            <span>Revised draft</span>
            <ArrowRight size={17} />
            <span>Review</span>
          </div>
        </div>
      )}

      <footer className="cwr-footer">
        <ShieldCheck size={15} />

        Reviews affect screenplay scenes only.
        Your title page, story development,
        characters and other project data are retained.
      </footer>
    </div>
  );
}
