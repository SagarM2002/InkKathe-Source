
import {
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  BookOpen,
  CheckCircle2,
  Circle,
  Download,
  Expand,
  History,
  Lightbulb,
  Link2,
  Minimize2,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";

import {
  storySections,
  readStory,
  serializeStory,
  createStoryEntry,
  createSnapshot,
  restoreSnapshot,
  countWords,
  storyWordCount,
  exportStoryText,
} from "../utils/story";

import type {
  StoryData,
  StorySectionId,
  StoryEntry,
  StorySnapshot,
} from "../utils/story";

import {
  readIdeaBank,
  categoryColors,
  matchesIdea,
} from "../utils/ideaBank";

import "../styles/storyDevelopment.css";

interface Props {
  projectTitle: string;
  value?: string;
  ideaBankValue?: string;
  legacyNotes?: string;
  onChange: (value: string) => void;
}

type StoryView =
  | StorySectionId
  | "subplots"
  | "endings"
  | "versions"
  | "linkedIdeas";

type EntryCollection =
  | "subplots"
  | "endings";

const groups = [
  "Foundation",
  "Narrative",
  "Creative direction",
];

export default function StoryDevelopment({
  projectTitle,
  value,
  ideaBankValue,
  legacyNotes,
  onChange,
}: Props) {
  const story = useMemo(
    () => readStory(value),
    [value]
  );

  const ideas = useMemo(
    () => readIdeaBank(ideaBankValue),
    [ideaBankValue]
  );

  const [active, setActive] =
    useState<StoryView>("logline");

  const [focusMode, setFocusMode] =
    useState(false);

  const [showIdeaPicker, setShowIdeaPicker] =
    useState(false);

  const [ideaQuery, setIdeaQuery] =
    useState("");

  const [versionName, setVersionName] =
    useState("");

  const [showLegacy, setShowLegacy] =
    useState(false);

  const [message, setMessage] =
    useState("");

  const currentSection =
    storySections.find(
      (section) => section.id === active
    );

  const completed = storySections.filter(
    (section) =>
      story.sections[section.id].trim().length > 0
  ).length;

  const progress = Math.round(
    (completed / storySections.length) * 100
  );

  const linkedIdeas = ideas.filter(
    (idea) =>
      story.linkedIdeaIds.includes(idea.id)
  );

  const missingIdeas =
    story.linkedIdeaIds.filter(
      (id) =>
        !ideas.some((idea) => idea.id === id)
    );

  const availableIdeas = ideas.filter(
    (idea) =>
      idea.status !== "Archived" &&
      !story.linkedIdeaIds.includes(idea.id) &&
      matchesIdea(idea, ideaQuery)
  );

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setFocusMode(false);
        setShowIdeaPicker(false);
      }
    }

    window.addEventListener(
      "keydown",
      handleKeyDown
    );

    return () => {
      window.removeEventListener(
        "keydown",
        handleKeyDown
      );
    };
  }, []);

  useEffect(() => {
    if (!message) return;

    const timer = window.setTimeout(
      () => setMessage(""),
      3500
    );

    return () => window.clearTimeout(timer);
  }, [message]);

  function save(data: StoryData) {
    onChange(serializeStory(data));
  }

  function updateSection(
    id: StorySectionId,
    content: string
  ) {
    save({
      ...story,

      sections: {
        ...story.sections,
        [id]: content,
      },
    });
  }

  function addEntry(
    collection: EntryCollection
  ) {
    const entry = createStoryEntry();

    save({
      ...story,

      [collection]: [
        ...story[collection],
        entry,
      ],
    });
  }

  function updateEntry(
    collection: EntryCollection,
    id: string,
    changes: Partial<StoryEntry>
  ) {
    save({
      ...story,

      [collection]:
        story[collection].map((entry) =>
          entry.id === id
            ? {
                ...entry,
                ...changes,
              }
            : entry
        ),
    });
  }

  function deleteEntry(
    collection: EntryCollection,
    entry: StoryEntry
  ) {
    if (
      !window.confirm(
        `Delete "${entry.title || "Untitled"}"?`
      )
    ) {
      return;
    }

    save({
      ...story,

      [collection]:
        story[collection].filter(
          (item) => item.id !== entry.id
        ),
    });
  }

  function saveVersion() {
    const name =
      versionName.trim() ||
      `Version ${story.snapshots.length + 1}`;

    const snapshot =
      createSnapshot(story, name);

    save({
      ...story,

      snapshots: [
        snapshot,
        ...story.snapshots,
      ],
    });

    setVersionName("");
    setMessage("Story version saved.");
  }

  function loadVersion(
    snapshot: StorySnapshot
  ) {
    const confirmed = window.confirm(
      `Restore "${snapshot.name}"? Your current story will be saved as a separate version first.`
    );

    if (!confirmed) return;

    const backup = createSnapshot(
      story,
      `Before restoring ${snapshot.name}`
    );

    const restored = restoreSnapshot(
      story,
      snapshot
    );

    save({
      ...restored,

      snapshots: [
        backup,
        ...story.snapshots,
      ],
    });

    setMessage("Story version restored.");
  }

  function deleteVersion(
    snapshot: StorySnapshot
  ) {
    if (
      !window.confirm(
        `Delete version "${snapshot.name}"?`
      )
    ) {
      return;
    }

    save({
      ...story,

      snapshots: story.snapshots.filter(
        (item) => item.id !== snapshot.id
      ),
    });
  }

  function linkIdea(id: string) {
    if (
      story.linkedIdeaIds.includes(id)
    ) {
      return;
    }

    save({
      ...story,

      linkedIdeaIds: [
        ...story.linkedIdeaIds,
        id,
      ],
    });

    setMessage("Idea linked to story.");
  }

  function unlinkIdea(id: string) {
    save({
      ...story,

      linkedIdeaIds:
        story.linkedIdeaIds.filter(
          (item) => item !== id
        ),
    });
  }

  function appendIdea(
    id: string,
    section: StorySectionId
  ) {
    const idea = ideas.find(
      (item) => item.id === id
    );

    if (!idea) return;

    const existing =
      story.sections[section];

    const addition = [
      idea.title || "Untitled idea",
      idea.content,
    ]
      .filter(Boolean)
      .join("\n\n");

    updateSection(
      section,

      existing.trim()
        ? `${existing}\n\n${addition}`
        : addition
    );

    setActive(section);

    setMessage("Idea copied into section.");
  }

  function importLegacy() {
    if (!legacyNotes?.trim()) return;

    const existing =
      story.sections.story;

    if (
      existing.includes(legacyNotes)
    ) {
      setMessage("Original notes already copied.");
      return;
    }

    updateSection(
      "story",

      existing.trim()
        ? `${existing}\n\n${legacyNotes}`
        : legacyNotes
    );

    setActive("story");
    setShowLegacy(false);

    setMessage("Original story notes copied.");
  }

  function exportText() {
    const text = exportStoryText(
      projectTitle,
      story
    );

    const blob = new Blob(
      [text],
      {
        type: "text/plain;charset=utf-8",
      }
    );

    const url =
      URL.createObjectURL(blob);

    const link =
      document.createElement("a");

    const filename =
      projectTitle.replace(
        /[<>:"/\\|?*]/g,
        "_"
      ) || "Untitled";

    link.href = url;
    link.download = `${filename}-Story.txt`;

    document.body.appendChild(link);

    link.click();
    link.remove();

    window.setTimeout(
      () => URL.revokeObjectURL(url),
      1000
    );
  }

  const totalWords = storyWordCount(story);

  function renderEntries(
    collection: EntryCollection
  ) {
    const isSubplot =
      collection === "subplots";

    const title = isSubplot
      ? "Subplots"
      : "Alternative endings";

    const entries = story[collection];

    return (
      <div className="sd-content-area">
        <div className="sd-document-heading">
          <div>
            <div className="sd-eyebrow">
              NARRATIVE DEVELOPMENT
            </div>

            <h1>{title}</h1>

            <p>
              {isSubplot
                ? "Develop the parallel stories that enrich the main narrative."
                : "Explore alternative conclusions without changing your main story."}
            </p>
          </div>

          <button
            className="sd-primary"
            onClick={() => addEntry(collection)}
          >
            <Plus size={15} />
            {isSubplot
              ? "Add subplot"
              : "Add ending"}
          </button>
        </div>

        {entries.length === 0 && (
          <div className="sd-empty">
            <BookOpen size={30} />

            <h3>
              {isSubplot
                ? "No subplots yet"
                : "No alternative endings yet"}
            </h3>

            <p>
              Add an entry to begin developing.
            </p>
          </div>
        )}

        <div className="sd-entry-list">
          {entries.map((entry, index) => (
            <article
              className="sd-entry"
              key={entry.id}
            >
              <header>
                <span className="sd-eyebrow">
                  {isSubplot
                    ? "SUBPLOT"
                    : "ENDING"}{" "}
                  {String(index + 1).padStart(
                    2,
                    "0"
                  )}
                </span>

                <button
                  className="sd-icon"
                  title="Delete entry"
                  onClick={() =>
                    deleteEntry(
                      collection,
                      entry
                    )
                  }
                >
                  <Trash2 size={15} />
                </button>
              </header>

              <input
                className="sd-entry-title"
                placeholder={
                  isSubplot
                    ? "Name this subplot..."
                    : "Name this ending..."
                }
                value={entry.title}
                onChange={(e) =>
                  updateEntry(
                    collection,
                    entry.id,
                    {
                      title: e.target.value,
                    }
                  )
                }
              />

              <textarea
                placeholder="Start developing..."
                value={entry.content}
                onChange={(e) =>
                  updateEntry(
                    collection,
                    entry.id,
                    {
                      content: e.target.value,
                    }
                  )
                }
              />

              <footer>
                {countWords(entry.content)} words
              </footer>
            </article>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div
      className={[
        "sd-workspace",
        focusMode ? "sd-focus-mode" : "",
      ].join(" ")}
    >
      <aside className="sd-sidebar">
        <div className="sd-sidebar-heading">
          <div className="sd-eyebrow">
            STORY DEVELOPMENT
          </div>

          <h2>Story & Treatment</h2>
        </div>

        <div className="sd-progress">
          <div>
            <span>Sections written</span>
            <strong>{progress}%</strong>
          </div>

          <div className="sd-progress-track">
            <div
              style={{
                width: `${progress}%`,
              }}
            />
          </div>

          <small>
            {completed} of {storySections.length}
            {" "}sections
          </small>
        </div>

        {groups.map((group) => (
          <div key={group}>
            <div className="sd-nav-label">
              {group.toUpperCase()}
            </div>

            {storySections
              .filter(
                (section) =>
                  section.group === group
              )
              .map((section) => (
                <button
                  key={section.id}
                  className={[
                    "sd-nav",
                    active === section.id
                      ? "active"
                      : "",
                  ].join(" ")}
                  onClick={() =>
                    setActive(section.id)
                  }
                >
                  {story.sections[
                    section.id
                  ].trim() ? (
                    <CheckCircle2
                      size={13}
                      className="sd-complete"
                    />
                  ) : (
                    <Circle size={13} />
                  )}

                  <span>{section.title}</span>
                </button>
              ))}
          </div>
        ))}

        <div className="sd-nav-label">
          STORY LIBRARY
        </div>

        <button
          className={
            "sd-nav " +
            (active === "subplots"
              ? "active"
              : "")
          }
          onClick={() =>
            setActive("subplots")
          }
        >
          <BookOpen size={14} />
          <span>Subplots</span>
          <small>
            {story.subplots.length}
          </small>
        </button>

        <button
          className={
            "sd-nav " +
            (active === "endings"
              ? "active"
              : "")
          }
          onClick={() =>
            setActive("endings")
          }
        >
          <BookOpen size={14} />
          <span>Alternative endings</span>
          <small>
            {story.endings.length}
          </small>
        </button>

        <button
          className={
            "sd-nav " +
            (active === "linkedIdeas"
              ? "active"
              : "")
          }
          onClick={() =>
            setActive("linkedIdeas")
          }
        >
          <Lightbulb size={14} />
          <span>Linked ideas</span>
          <small>
            {linkedIdeas.length}
          </small>
        </button>

        <button
          className={
            "sd-nav " +
            (active === "versions"
              ? "active"
              : "")
          }
          onClick={() =>
            setActive("versions")
          }
        >
          <History size={14} />
          <span>Story versions</span>
          <small>
            {story.snapshots.length}
          </small>
        </button>

        <div className="sd-sidebar-footer">
          {totalWords.toLocaleString("en-IN")}
          {" "}words in story
        </div>
      </aside>

      <main className="sd-main">
        <header className="sd-toolbar">
          <span>
            {projectTitle || "Untitled project"}
            {" / "}
            {currentSection?.title ||
              (
                active === "subplots"
                  ? "Subplots"
                  : active === "endings"
                    ? "Alternative endings"
                    : active === "versions"
                      ? "Versions"
                      : "Linked ideas"
              )}
          </span>

          <div className="sd-toolbar-actions">
            <button
              onClick={() => {
                setIdeaQuery("");
                setShowIdeaPicker(true);
              }}
            >
              <Link2 size={14} />
              Link idea
            </button>

            <button onClick={exportText}>
              <Download size={14} />
              Export text
            </button>

            <button
              title={
                focusMode
                  ? "Exit focus mode"
                  : "Enter focus mode"
              }
              onClick={() =>
                setFocusMode(
                  (previous) => !previous
                )
              }
            >
              {focusMode ? (
                <Minimize2 size={15} />
              ) : (
                <Expand size={15} />
              )}

              {focusMode
                ? "Exit focus"
                : "Focus"}
            </button>
          </div>
        </header>

        {legacyNotes?.trim() && (
          <div className="sd-legacy">
            <span>
              Previous story notes available.
            </span>

            <button
              onClick={() =>
                setShowLegacy(
                  (previous) => !previous
                )
              }
            >
              {showLegacy
                ? "Hide"
                : "View"}
            </button>

            <button onClick={importLegacy}>
              Copy into detailed story
            </button>

            {showLegacy && (
              <pre>{legacyNotes}</pre>
            )}
          </div>
        )}

        <div className="sd-scroll">
          {currentSection && (
            <div className="sd-document">
              <div className="sd-eyebrow">
                {currentSection.group.toUpperCase()}
              </div>

              <h1>
                {currentSection.title}
              </h1>

              <p className="sd-description">
                {currentSection.description}
              </p>

              <div className="sd-document-divider" />

              <textarea
                key={currentSection.id}
                className="sd-writing-area"
                aria-label={currentSection.title}
                value={
                  story.sections[
                    currentSection.id
                  ]
                }
                placeholder="Start writing..."
                onChange={(e) =>
                  updateSection(
                    currentSection.id,
                    e.target.value
                  )
                }
                spellCheck={false}
              />

              <div className="sd-document-footer">
                <span>
                  {
                    countWords(
                      story.sections[
                        currentSection.id
                      ]
                    )
                  }{" "}
                  words
                </span>

                <span>
                  Stored with project
                </span>
              </div>
            </div>
          )}

          {active === "subplots" &&
            renderEntries("subplots")}

          {active === "endings" &&
            renderEntries("endings")}

          {active === "versions" && (
            <div className="sd-content-area">
              <div className="sd-eyebrow">
                REVISION HISTORY
              </div>

              <h1>Story versions</h1>

              <p className="sd-description">
                Save a version before making
                major changes to your story.
              </p>

              <div className="sd-version-create">
                <input
                  placeholder="Version name, e.g. Original ending"
                  value={versionName}
                  onChange={(e) =>
                    setVersionName(
                      e.target.value
                    )
                  }
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      saveVersion();
                    }
                  }}
                />

                <button
                  className="sd-primary"
                  onClick={saveVersion}
                >
                  <Plus size={15} />
                  Save version
                </button>
              </div>

              {story.snapshots.length === 0 && (
                <div className="sd-empty">
                  <History size={30} />

                  <h3>
                    No saved versions
                  </h3>

                  <p>
                    Create your first story
                    snapshot above.
                  </p>
                </div>
              )}

              <div className="sd-version-list">
                {story.snapshots.map(
                  (snapshot) => (
                    <article
                      key={snapshot.id}
                      className="sd-version-card"
                    >
                      <History size={20} />

                      <div>
                        <strong>
                          {snapshot.name}
                        </strong>

                        <small>
                          {
                            new Date(
                              snapshot.createdAt
                            ).toLocaleString("en-IN")
                          }
                        </small>
                      </div>

                      <button
                        onClick={() =>
                          loadVersion(snapshot)
                        }
                      >
                        Restore
                      </button>

                      <button
                        className="sd-icon"
                        title="Delete version"
                        onClick={() =>
                          deleteVersion(snapshot)
                        }
                      >
                        <Trash2 size={15} />
                      </button>
                    </article>
                  )
                )}
              </div>
            </div>
          )}

          {active === "linkedIdeas" && (
            <div className="sd-content-area">
              <div className="sd-document-heading">
                <div>
                  <div className="sd-eyebrow">
                    CONNECTED DEVELOPMENT
                  </div>

                  <h1>Linked ideas</h1>

                  <p>
                    Bring your Idea Bank into
                    the story development process.
                  </p>
                </div>

                <button
                  className="sd-primary"
                  onClick={() => {
                    setIdeaQuery("");
                    setShowIdeaPicker(true);
                  }}
                >
                  <Link2 size={15} />
                  Link ideas
                </button>
              </div>

              {linkedIdeas.length === 0 &&
                missingIdeas.length === 0 && (
                  <div className="sd-empty">
                    <Lightbulb size={30} />

                    <h3>
                      No linked ideas yet
                    </h3>

                    <p>
                      Connect an existing idea
                      from your Idea Bank.
                    </p>
                  </div>
                )}

              <div className="sd-linked-grid">
                {linkedIdeas.map((idea) => (
                  <article
                    className="sd-linked-card"
                    key={idea.id}
                    style={{
                      borderTopColor:
                        categoryColors[
                          idea.category
                        ],
                    }}
                  >
                    <div
                      className="sd-eyebrow"
                      style={{
                        color:
                          categoryColors[
                            idea.category
                          ],
                      }}
                    >
                      {idea.category}
                    </div>

                    <h3>
                      {idea.title ||
                        "Untitled idea"}
                    </h3>

                    <p>{idea.content}</p>

                    <footer>
                      <select
                        aria-label="Copy idea to section"
                        value=""
                        onChange={(e) => {
                          if (e.target.value) {
                            appendIdea(
                              idea.id,
                              e.target
                                .value as StorySectionId
                            );
                          }
                        }}
                      >
                        <option value="">
                          Copy to section...
                        </option>

                        {storySections.map(
                          (section) => (
                            <option
                              key={section.id}
                              value={section.id}
                            >
                              {section.title}
                            </option>
                          )
                        )}
                      </select>

                      <button
                        onClick={() =>
                          unlinkIdea(idea.id)
                        }
                      >
                        Unlink
                      </button>
                    </footer>
                  </article>
                ))}

                {missingIdeas.map((id) => (
                  <article
                    key={id}
                    className="sd-linked-card"
                  >
                    <h3>Unavailable idea</h3>

                    <p>
                      This idea may have been
                      deleted from the Idea Bank.
                    </p>

                    <button
                      onClick={() =>
                        unlinkIdea(id)
                      }
                    >
                      Remove link
                    </button>
                  </article>
                ))}
              </div>
            </div>
          )}
        </div>

        <footer className="sd-statusbar">
          <span>
            {totalWords.toLocaleString("en-IN")}
            {" "}total words
          </span>

          <span>
            {linkedIdeas.length}
            {" "}linked ideas
          </span>

          <span>
            {story.snapshots.length}
            {" "}saved versions
          </span>
        </footer>
      </main>

      {message && (
        <div
          className="sd-toast"
          role="status"
        >
          <CheckCircle2 size={17} />
          {message}
        </div>
      )}

      {showIdeaPicker && (
        <div className="sd-modal-overlay">
          <section
            className="sd-idea-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Link ideas"
          >
            <header>
              <div>
                <h2>Link an idea</h2>

                <p>
                  Select cards from your
                  Idea Bank.
                </p>
              </div>

              <button
                className="sd-icon"
                onClick={() =>
                  setShowIdeaPicker(false)
                }
              >
                <X size={19} />
              </button>
            </header>

            <div className="sd-idea-search">
              <Search size={16} />

              <input
                autoFocus
                placeholder="Search ideas..."
                value={ideaQuery}
                onChange={(e) =>
                  setIdeaQuery(
                    e.target.value
                  )
                }
              />
            </div>

            <div className="sd-idea-results">
              {availableIdeas.map((idea) => (
                <button
                  key={idea.id}
                  className="sd-idea-option"
                  onClick={() =>
                    linkIdea(idea.id)
                  }
                >
                  <div>
                    <small
                      style={{
                        color:
                          categoryColors[
                            idea.category
                          ],
                      }}
                    >
                      {idea.category}
                    </small>

                    <strong>
                      {idea.title ||
                        "Untitled idea"}
                    </strong>

                    <p>{idea.content}</p>
                  </div>

                  <Plus size={18} />
                </button>
              ))}

              {availableIdeas.length === 0 && (
                <div className="sd-empty">
                  No available ideas found.
                </div>
              )}
            </div>

            <footer>
              <button
                className="sd-primary"
                onClick={() =>
                  setShowIdeaPicker(false)
                }
              >
                Done
              </button>
            </footer>
          </section>
        </div>
      )}
    </div>
  );
}
