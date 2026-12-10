
import {
  useEffect,
  useMemo,
  useState,
} from "react";

import type { CSSProperties } from "react";

import {
  ideaCategories,
  ideaStatuses,
  categoryColors,
  createIdea,
  duplicateIdea,
  readIdeaBank,
  serializeIdeaBank,
  matchesIdea,
  parseTags,
  wordCount,
  formatDate,
} from "../utils/ideaBank";

import type {
  Idea,
  IdeaCategory,
  IdeaStatus,
} from "../utils/ideaBank";

import "../styles/ideaBank.css";

interface Props {
  value?: string;
  onChange: (value: string) => void;
  legacyNotes?: string;
}

type SortMode =
  | "updated"
  | "created"
  | "title";

type ViewMode =
  | "grid"
  | "list";

export default function IdeaBank({
  value,
  onChange,
  legacyNotes,
}: Props) {
  const ideas = useMemo(
    () => readIdeaBank(value),
    [value]
  );

  const [query, setQuery] =
    useState("");

  const [category, setCategory] =
    useState<IdeaCategory | "All">(
      "All"
    );

  const [status, setStatus] =
    useState<IdeaStatus | "All">(
      "All"
    );

  const [favoritesOnly, setFavoritesOnly] =
    useState(false);

  const [sortMode, setSortMode] =
    useState<SortMode>("updated");

  const [viewMode, setViewMode] =
    useState<ViewMode>("grid");

  const [selectedId, setSelectedId] =
    useState<string | null>(null);

  const [tagInput, setTagInput] =
    useState("");

  const [showLegacy, setShowLegacy] =
    useState(false);

  const selected = ideas.find(
    (idea) => idea.id === selectedId
  );

  useEffect(() => {
    const idea = readIdeaBank(value)
      .find((item) => item.id === selectedId);

    setTagInput(
      idea?.tags.join(", ") || ""
    );
  }, [selectedId]);

  function saveIdeas(updated: Idea[]) {
    onChange(
      serializeIdeaBank(updated)
    );
  }

  function updateIdea(
    id: string,
    changes: Partial<Idea>
  ) {
    saveIdeas(
      ideas.map((idea) =>
        idea.id === id
          ? {
              ...idea,
              ...changes,
              updatedAt:
                new Date().toISOString(),
            }
          : idea
      )
    );
  }

  function addIdea() {
    const idea = createIdea(
      category === "All"
        ? "Story Concept"
        : category
    );

    if (status !== "All") {
      idea.status = status;
    }

    if (favoritesOnly) {
      idea.favorite = true;
    }

    saveIdeas([idea, ...ideas]);

    setQuery("");
    setSelectedId(idea.id);
    setTagInput("");
  }

  function copyIdea(idea: Idea) {
    const copy = duplicateIdea(idea);

    saveIdeas([copy, ...ideas]);

    setSelectedId(copy.id);

    setTagInput(copy.tags.join(", "));
  }

  function removeIdea(idea: Idea) {
    const confirmed = window.confirm(
      `Delete "${idea.title || "Untitled idea"}"?`
    );

    if (!confirmed) return;

    saveIdeas(
      ideas.filter(
        (item) => item.id !== idea.id
      )
    );

    if (selectedId === idea.id) {
      setSelectedId(null);
    }
  }

  function openIdea(idea: Idea) {
    setSelectedId(idea.id);

    setTagInput(
      idea.tags.join(", ")
    );
  }

  function closeIdea() {
    setSelectedId(null);
  }

  function importLegacyNotes() {
    if (!legacyNotes?.trim()) return;

    const idea = createIdea(
      "Miscellaneous"
    );

    idea.title = "Original idea notes";

    idea.content = legacyNotes;

    saveIdeas([idea, ...ideas]);

    setSelectedId(idea.id);

    setShowLegacy(false);
  }

  const filteredIdeas = useMemo(() => {
    return ideas
      .filter((idea) => {
        if (
          category !== "All" &&
          idea.category !== category
        ) {
          return false;
        }

        if (
          status !== "All" &&
          idea.status !== status
        ) {
          return false;
        }

        if (
          status === "All" &&
          idea.status === "Archived"
        ) {
          return false;
        }

        if (
          favoritesOnly &&
          !idea.favorite
        ) {
          return false;
        }

        return matchesIdea(
          idea,
          query
        );
      })
      .sort((a, b) => {
        if (sortMode === "title") {
          return a.title.localeCompare(
            b.title
          );
        }

        if (sortMode === "created") {
          return b.createdAt.localeCompare(
            a.createdAt
          );
        }

        return b.updatedAt.localeCompare(
          a.updatedAt
        );
      });
  }, [
    ideas,
    query,
    category,
    status,
    favoritesOnly,
    sortMode,
  ]);

  const activeIdeas = ideas.filter(
    (idea) => idea.status !== "Archived"
  );

  const favoriteCount =
    activeIdeas.filter(
      (idea) => idea.favorite
    ).length;

  const developingCount =
    ideas.filter(
      (idea) =>
        idea.status === "Developing"
    ).length;

  const readyCount =
    ideas.filter(
      (idea) =>
        idea.status === "Ready"
    ).length;

  const archivedCount =
    ideas.filter(
      (idea) =>
        idea.status === "Archived"
    ).length;

  function resetFilters() {
    setQuery("");
    setCategory("All");
    setStatus("All");
    setFavoritesOnly(false);
  }

  return (
    <div className="ib-workspace">
      <aside className="ib-sidebar">
        <div className="ib-sidebar-heading">
          <span>WRITER'S NOTEBOOK</span>

          <h2>Idea Bank</h2>
        </div>

        <button
          className="ib-new-button"
          onClick={addIdea}
        >
          <span>+</span>
          New idea
        </button>

        <div className="ib-section-label">
          COLLECTION
        </div>

        <button
          className={
            category === "All" &&
            status === "All" &&
            !favoritesOnly
              ? "ib-nav active"
              : "ib-nav"
          }
          onClick={resetFilters}
        >
          <span>All ideas</span>
          <small>{activeIdeas.length}</small>
        </button>

        <button
          className={
            favoritesOnly
              ? "ib-nav active"
              : "ib-nav"
          }
          onClick={() => {
            setCategory("All");
            setStatus("All");
            setFavoritesOnly(true);
          }}
        >
          <span>★ Favorites</span>
          <small>{favoriteCount}</small>
        </button>

        <button
          className={
            status === "Archived"
              ? "ib-nav active"
              : "ib-nav"
          }
          onClick={() => {
            setCategory("All");
            setFavoritesOnly(false);
            setStatus("Archived");
          }}
        >
          <span>Archived</span>

          <small>{archivedCount}</small>
        </button>

        <div className="ib-section-label">
          CATEGORIES
        </div>

        <div className="ib-categories">
          {ideaCategories.map((item) => (
            <button
              key={item}
              className={[
                "ib-nav",
                category === item
                  ? "active"
                  : "",
              ].join(" ")}
              onClick={() => {
                setCategory(item);
                setStatus("All");
                setFavoritesOnly(false);
              }}
            >
              <span className="ib-category-name">
                <i
                  style={{
                    background:
                      categoryColors[item],
                  }}
                />

                {item}
              </span>

              <small>
                {
                  activeIdeas.filter(
                    (idea) =>
                      idea.category === item
                  ).length
                }
              </small>
            </button>
          ))}
        </div>

        <div className="ib-sidebar-bottom">
          Saved with your project
        </div>
      </aside>

      <main className="ib-main">
        <header className="ib-header">
          <div>
            <div className="ib-eyebrow">
              DEVELOPMENT / IDEAS
            </div>

            <h1>
              {favoritesOnly
                ? "Favorites"
                : status === "Archived"
                  ? "Archive"
                  : category === "All"
                    ? "All Ideas"
                    : category}
            </h1>

            <p>
              Collect ideas before they become
              stories.
            </p>
          </div>

          <button
            className="ib-primary"
            onClick={addIdea}
          >
            + New idea
          </button>
        </header>

        <section className="ib-statistics">
          <div>
            <span>TOTAL IDEAS</span>
            <strong>{ideas.length}</strong>
          </div>

          <div>
            <span>DEVELOPING</span>
            <strong>{developingCount}</strong>
          </div>

          <div>
            <span>READY TO USE</span>
            <strong>{readyCount}</strong>
          </div>

          <div>
            <span>FAVORITES</span>
            <strong>{favoriteCount}</strong>
          </div>
        </section>

        {legacyNotes?.trim() && (
          <section className="ib-legacy">
            <div>
              <strong>
                Previous idea notes
              </strong>

              <p>
                Your original notes have
                been preserved.
              </p>
            </div>

            <button
              onClick={() =>
                setShowLegacy(!showLegacy)
              }
            >
              {showLegacy
                ? "Hide notes"
                : "View notes"}
            </button>

            <button
              onClick={importLegacyNotes}
            >
              Copy to idea card
            </button>

            {showLegacy && (
              <pre>{legacyNotes}</pre>
            )}
          </section>
        )}

        <div className="ib-toolbar">
          <input
            className="ib-search"
            placeholder="Search ideas, notes, tags..."
            value={query}
            onChange={(e) =>
              setQuery(e.target.value)
            }
          />

          <select
            aria-label="Filter by status"
            value={status}
            onChange={(e) =>
              setStatus(
                e.target.value as
                  | IdeaStatus
                  | "All"
              )
            }
          >
            <option value="All">
              All statuses
            </option>

            {ideaStatuses.map((item) => (
              <option
                key={item}
                value={item}
              >
                {item}
              </option>
            ))}
          </select>

          <select
            aria-label="Sort ideas"
            value={sortMode}
            onChange={(e) =>
              setSortMode(
                e.target.value as SortMode
              )
            }
          >
            <option value="updated">
              Recently edited
            </option>

            <option value="created">
              Recently created
            </option>

            <option value="title">
              Title A-Z
            </option>
          </select>

          <div className="ib-view-toggle">
            <button
              title="Grid view"
              className={
                viewMode === "grid"
                  ? "active"
                  : ""
              }
              onClick={() =>
                setViewMode("grid")
              }
            >
              ▦
            </button>

            <button
              title="List view"
              className={
                viewMode === "list"
                  ? "active"
                  : ""
              }
              onClick={() =>
                setViewMode("list")
              }
            >
              ☰
            </button>
          </div>
        </div>

        <div className="ib-results">
          {filteredIdeas.length}{" "}
          {filteredIdeas.length === 1
            ? "idea"
            : "ideas"}
        </div>

        {filteredIdeas.length > 0 ? (
          <div
            className={
              viewMode === "grid"
                ? "ib-grid"
                : "ib-list"
            }
          >
            {filteredIdeas.map((idea) => (
              <article
                key={idea.id}
                className="ib-card"
                style={
                  {
                    "--idea-accent":
                      categoryColors[
                        idea.category
                      ],
                  } as CSSProperties
                }
              >
                <div className="ib-card-header">
                  <span className="ib-category">
                    <i />
                    {idea.category}
                  </span>

                  <button
                    className={[
                      "ib-favorite",
                      idea.favorite
                        ? "active"
                        : "",
                    ].join(" ")}
                    title={
                      idea.favorite
                        ? "Remove favorite"
                        : "Add favorite"
                    }
                    onClick={() =>
                      updateIdea(idea.id, {
                        favorite:
                          !idea.favorite,
                      })
                    }
                  >
                    {idea.favorite
                      ? "★"
                      : "☆"}
                  </button>
                </div>

                <button
                  className="ib-card-body"
                  onClick={() =>
                    openIdea(idea)
                  }
                >
                  <h3>
                    {idea.title ||
                      "Untitled idea"}
                  </h3>

                  <p>
                    {idea.content ||
                      "No notes added yet."}
                  </p>
                </button>

                {idea.tags.length > 0 && (
                  <div className="ib-tags">
                    {idea.tags
                      .slice(0, 4)
                      .map((tag) => (
                        <span key={tag}>
                          #{tag}
                        </span>
                      ))}
                  </div>
                )}

                <footer className="ib-card-footer">
                  <span
                    className="ib-status-badge"
                    data-status={idea.status}
                  >
                    {idea.status}
                  </span>

                  <span>
                    {formatDate(
                      idea.updatedAt
                    )}
                  </span>
                </footer>
              </article>
            ))}
          </div>
        ) : (
          <div className="ib-empty">
            <div className="ib-empty-icon">
              ✎
            </div>

            <h2>
              {ideas.length
                ? "No matching ideas"
                : "Every story starts with an idea."}
            </h2>

            <p>
              {ideas.length
                ? "Try another search or filter."
                : "Capture a moment, a line of dialogue, an image or a whole story."}
            </p>

            <button
              className="ib-primary"
              onClick={
                ideas.length
                  ? resetFilters
                  : addIdea
              }
            >
              {ideas.length
                ? "Clear filters"
                : "Create first idea"}
            </button>
          </div>
        )}
      </main>

      {selected && (
        <div className="ib-editor-overlay">
          <section
            className="ib-editor"
            role="dialog"
            aria-modal="true"
            aria-label="Edit idea"
          >
            <header className="ib-editor-header">
              <div>
                <div className="ib-eyebrow">
                  IDEA DEVELOPMENT
                </div>

                <span className="ib-save-status">
                  Saved to project
                </span>
              </div>

              <div className="ib-editor-actions">
                <button
                  title="Toggle favorite"
                  onClick={() =>
                    updateIdea(
                      selected.id,
                      {
                        favorite:
                          !selected.favorite,
                      }
                    )
                  }
                >
                  {selected.favorite
                    ? "★"
                    : "☆"}
                </button>

                <button
                  title="Close editor"
                  onClick={closeIdea}
                >
                  ✕
                </button>
              </div>
            </header>

            <div className="ib-editor-scroll">
              <input
                key={selected.id}
                className="ib-title-input"
                autoFocus
                placeholder="Title your idea..."
                value={selected.title}
                onChange={(e) =>
                  updateIdea(
                    selected.id,
                    {
                      title: e.target.value,
                    }
                  )
                }
              />

              <div className="ib-editor-fields">
                <label>
                  CATEGORY

                  <select
                    value={selected.category}
                    onChange={(e) =>
                      updateIdea(
                        selected.id,
                        {
                          category:
                            e.target.value as IdeaCategory,
                        }
                      )
                    }
                  >
                    {ideaCategories.map(
                      (item) => (
                        <option
                          key={item}
                          value={item}
                        >
                          {item}
                        </option>
                      )
                    )}
                  </select>
                </label>

                <label>
                  STATUS

                  <select
                    value={selected.status}
                    onChange={(e) =>
                      updateIdea(
                        selected.id,
                        {
                          status:
                            e.target.value as IdeaStatus,
                        }
                      )
                    }
                  >
                    {ideaStatuses.map(
                      (item) => (
                        <option
                          key={item}
                          value={item}
                        >
                          {item}
                        </option>
                      )
                    )}
                  </select>
                </label>
              </div>

              <label className="ib-field">
                IDEA / NOTES

                <textarea
                  className="ib-content-input"
                  placeholder="Write freely. It doesn't have to be perfect."
                  value={selected.content}
                  onChange={(e) =>
                    updateIdea(
                      selected.id,
                      {
                        content:
                          e.target.value,
                      }
                    )
                  }
                />
              </label>

              <label className="ib-field">
                TAGS

                <input
                  placeholder="Marriage, thriller, character..."
                  value={tagInput}
                  onChange={(e) => {
                    setTagInput(
                      e.target.value
                    );

                    updateIdea(
                      selected.id,
                      {
                        tags: parseTags(
                          e.target.value
                        ),
                      }
                    );
                  }}
                />

                <small>
                  Separate tags with commas.
                </small>
              </label>

              <label className="ib-field">
                REFERENCE / SOURCE

                <textarea
                  className="ib-reference-input"
                  placeholder="Film, book, article, URL, personal observation..."
                  value={selected.reference}
                  onChange={(e) =>
                    updateIdea(
                      selected.id,
                      {
                        reference:
                          e.target.value,
                      }
                    )
                  }
                />
              </label>

              <div className="ib-editor-metadata">
                <span>
                  Created:{" "}
                  {formatDate(
                    selected.createdAt
                  )}
                </span>

                <span>
                  {wordCount(
                    selected.content
                  )} words
                </span>
              </div>
            </div>

            <footer className="ib-editor-footer">
              <button
                className="ib-danger"
                onClick={() =>
                  removeIdea(selected)
                }
              >
                Delete
              </button>

              <div>
                <button
                  onClick={() =>
                    copyIdea(selected)
                  }
                >
                  Duplicate
                </button>

                <button
                  onClick={() =>
                    updateIdea(
                      selected.id,
                      {
                        status:
                          selected.status ===
                          "Archived"
                            ? "Raw Idea"
                            : "Archived",
                      }
                    )
                  }
                >
                  {selected.status ===
                  "Archived"
                    ? "Restore"
                    : "Archive"}
                </button>

                <button
                  className="ib-primary"
                  onClick={closeIdea}
                >
                  Done
                </button>
              </div>
            </footer>
          </section>
        </div>
      )}
    </div>
  );
}
