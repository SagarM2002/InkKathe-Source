import PhoneticInput from "./PhoneticInput";
import {
  type WritingLanguage,
  loadWritingLanguage,
  saveWritingLanguage,
} from "../utils/phoneticTyping";
import {
  useEffect,
  useRef,
  useState,
} from "react";

import {
  Users,
  Wifi,
  WifiOff,
  Plus,
  Copy,
  Download,
  Undo2,
  Redo2,
  Flag,
  LogOut,
  Radio,
  FileText,
} from "lucide-react";

import * as Y from "yjs";

import {
  WebsocketProvider,
} from "y-websocket";

import {
  IndexeddbPersistence,
} from "y-indexeddb";

import {
  ySyncPlugin,
  yCursorPlugin,
  yUndoPlugin,
  undo,
  redo,
  prosemirrorToYXmlFragment,
} from "y-prosemirror";

import {
  EditorState,
} from "prosemirror-state";

import {
  EditorView,
} from "prosemirror-view";

import {
  keymap,
} from "prosemirror-keymap";

import {
  baseKeymap,
} from "prosemirror-commands";

import {
  type Project,
  type Scene,
  type TextStyle,
  textStyles,
  uid,
  download,
  validProject,
} from "../model";

import {
  saveDraft,
} from "../utils/draftHistory";

import {
  liveSchema,
  liveElements,
  scenesToLiveDoc,
  liveDocToScenes,
  nextLiveElement,
  makeLiveParagraph,
  formatLiveText,
  clearLiveFormatting,
  activeLiveFormatting,
  type LiveElement,
} from "../utils/liveScreenplay";

import "prosemirror-view/style/prosemirror.css";

import {
  toggleDualDialogue,
} from "../utils/dualDialogue";

import "../styles/liveCollaboration.css";

interface Props {
  project: Project;
  onApply: (project: Project) => void;
}

interface Writer {
  id: number;
  name: string;
  color: string;
}

interface Session {
  doc: Y.Doc;
  provider: WebsocketProvider;
  database: IndexeddbPersistence;
  room: string;
}

const writerColors = [
  "#2563eb",
  "#dc2626",
  "#059669",
  "#9333ea",
  "#ea580c",
  "#0891b2",
  "#be185d",
];

export default function LiveCollaboration({
  project,
  onApply,
}: Props) {
  const mountRef =
    useRef<HTMLDivElement | null>(null);

  const viewRef =
    useRef<EditorView | null>(null);

  const [writingLanguage, setWritingLanguage] =
    useState<WritingLanguage>(loadWritingLanguage);

  function changeWritingLanguage(language: WritingLanguage) {
    setWritingLanguage(language);
    saveWritingLanguage(language);
  }

  const sessionRef =
    useRef<Session | null>(null);

  const sourceRef =
    useRef(project);

  sourceRef.current = project;

  const [name, setName] =
    useState(project.author || "");

  const [address, setAddress] =
    useState("ws://localhost:1431");

  const [joinCode, setJoinCode] =
    useState("");

  const [roomCode, setRoomCode] =
    useState("");

  const [active, setActive] =
    useState(false);

  const [ready, setReady] =
    useState(false);

  const [status, setStatus] =
    useState("disconnected");

  const [writers, setWriters] =
    useState<Writer[]>([]);

  const [scenes, setScenes] =
    useState<Scene[]>([]);

  const [kind, setKind] =
    useState<LiveElement>("Action");

  const [
    activeFormatting,
    setActiveFormatting,
  ] = useState<TextStyle[]>([]);

  const [error, setError] =
    useState("");

  const [notice, setNotice] =
    useState("");

  const [applying, setApplying] =
    useState(false);

  const [localReady, setLocalReady] =
    useState(false);

  const [title, setTitle] =
    useState(project.title);

  const wordCount = scenes
    .flatMap((scene) => [
      scene.heading,

      ...scene.blocks
        .filter(
          (block) =>
            block.type !== "Marker"
        )
        .map((block) => block.text),
    ])
    .join(" ")
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;

  function stopSession() {
    viewRef.current?.destroy();

    viewRef.current = null;

    const current = sessionRef.current;

    sessionRef.current = null;

    if (current) {
      current.provider.destroy();

      void current.database.destroy();

      current.doc.destroy();
    }
  }

  useEffect(() => {
    return () => {
      stopSession();
    };
  }, []);

  function startSession(
    mode: "create" | "join"
  ) {
    setError("");
    setNotice("");

    if (!name.trim()) {
      setError("Enter your writer name.");
      return;
    }

    const serverAddress = address
      .trim()
      .replace(/\/+$/, "");

    try {
      const parsed = new URL(serverAddress);

      if (
        !["ws:", "wss:"].includes(
          parsed.protocol
        ) ||
        parsed.pathname !== "/" ||
        parsed.search ||
        parsed.hash
      ) {
        throw new Error();
      }
    } catch {
      setError(
        "Enter a valid WebSocket server address."
      );

      return;
    }

    const code =
      mode === "create"
        ? uid()
            .replace(/-/g, "")
            .toLowerCase()
        : joinCode
            .trim()
            .replace(/-/g, "")
            .toLowerCase();

    if (!/^[a-f0-9]{32}$/.test(code)) {
      setError("Invalid room code.");
      return;
    }

    stopSession();

    const room = `takeone-${code}`;

    const doc = new Y.Doc();

    const database =
      new IndexeddbPersistence(
        `takeone-live-${room}`,
        doc
      );

    const provider =
      new WebsocketProvider(
        serverAddress,
        room,
        doc,
        {
          connect: false,
        }
      );

    const session: Session = {
      doc,
      provider,
      database,
      room,
    };

    sessionRef.current = session;

    const projectData =
      doc.getMap<unknown>("project-data");

    const fragment =
      doc.getXmlFragment("screenplay");

    let initialized = false;

    let closed = false;

    const color =
      writerColors[
        Math.floor(
          Math.random() *
            writerColors.length
        )
      ];

    provider.awareness.setLocalStateField(
      "user",
      {
        name: name.trim().slice(0, 60),
        color,
      }
    );

    setRoomCode(code);
    setActive(true);
    setReady(false);
    setLocalReady(false);
    setStatus("connecting");
    setWriters([]);
    setScenes([]);

    function currentSession() {
      return (
        !closed &&
        sessionRef.current === session
      );
    }

    function updateWriters() {
      if (!currentSession()) return;

      const result: Writer[] = [];

      provider.awareness
        .getStates()
        .forEach((state, id) => {
          if (!state.user) return;

          result.push({
            id,

            name: String(
              state.user.name || "Writer"
            ),

            color:
              /^#[a-fA-F0-9]{6}$/.test(
                state.user.color
              )
                ? state.user.color
                : "#64748b",
          });
        });

      setWriters(result);
    }

    provider.awareness.on(
      "change",
      updateWriters
    );

    provider.on("status", (event) => {
      if (!currentSession()) return;

      setStatus(event.status);
    });

    function initializeRoom() {
      if (
        !currentSession() ||
        initialized
      ) {
        return;
      }

      const stored =
        projectData.get("project");

      if (!validProject(stored)) {
        return;
      }

      setTitle(stored.title);

      initialized = true;

      setReady(true);
      setError("");
    }

    projectData.observe(initializeRoom);

    provider.on("sync", (synced: boolean) => {
      if (
        !currentSession() ||
        !synced
      ) {
        return;
      }

      if (
        mode === "create" &&
        !projectData.has("project")
      ) {
        const initial =
          structuredClone(
            sourceRef.current
          );

        doc.transact(() => {
          prosemirrorToYXmlFragment(
            scenesToLiveDoc(
              initial.scenes
            ),
            fragment
          );

          projectData.set(
            "project",
            initial
          );
        });
      }

      initializeRoom();

      if (!initialized) {
        setError(
          "Room does not exist yet. Check the room code, or wait for the host to initialize it."
        );
      }
    });

    database.on("synced", () => {
      if (!currentSession()) return;

      setLocalReady(true);

      initializeRoom();

      provider.connect();

      updateWriters();
    });

    doc.on("destroy", () => {
      closed = true;

      projectData.unobserve(
        initializeRoom
      );

      provider.awareness.off(
        "change",
        updateWriters
      );
    });
  }

  useEffect(() => {
    if (
      !ready ||
      !active ||
      !mountRef.current ||
      !sessionRef.current
    ) {
      return;
    }

    const session = sessionRef.current;

    const fragment =
      session.doc.getXmlFragment(
        "screenplay"
      );

    function refresh(view: EditorView) {
      setScenes(
        liveDocToScenes(view.state.doc)
      );

      setActiveFormatting(
        activeLiveFormatting(view.state)
      );

      const parent =
        view.state.selection.$from.parent;

      setKind(
        (
          parent.attrs.kind ||
          "Action"
        ) as LiveElement
      );

      setError("");
    }

    function changeElement(
      state: EditorState,
      dispatch:
        | ((transaction: any) => void)
        | undefined,
      value: LiveElement
    ) {
      const { $from } = state.selection;

      if (
        $from.depth < 1 ||
        $from.parent.type !==
          liveSchema.nodes.paragraph
      ) {
        return false;
      }

      const position = $from.before(1);

      if (dispatch) {
        dispatch(
          state.tr.setNodeMarkup(
            position,
            undefined,
            {
              ...$from.parent.attrs,

              kind: value,

              id:
                $from.parent.attrs.id ||
                uid(),
            }
          )
        );
      }

      return true;
    }

    const state = EditorState.create({
      schema: liveSchema,

      plugins: [
        ySyncPlugin(fragment),

        yCursorPlugin(
          session.provider.awareness
        ),

        yUndoPlugin(),

        keymap({
          "Mod-Shift-d": toggleDualDialogue,

          "Mod-b": formatLiveText("bold"),

          "Mod-i": formatLiveText("italic"),

          "Mod-u": formatLiveText("underline"),

          "Mod-Shift-x": formatLiveText("strike"),

          "Mod-Shift-Space": clearLiveFormatting,

          "Mod-z": undo,

          "Mod-y": redo,

          "Mod-Shift-z": redo,

          "Mod-1": (state, dispatch) =>
            changeElement(
              state,
              dispatch,
              "Heading"
            ),

          "Mod-2": (state, dispatch) =>
            changeElement(
              state,
              dispatch,
              "Action"
            ),

          "Mod-3": (state, dispatch) =>
            changeElement(
              state,
              dispatch,
              "Character"
            ),

          "Mod-4": (state, dispatch) =>
            changeElement(
              state,
              dispatch,
              "Dialogue"
            ),

          "Mod-5": (state, dispatch) =>
            changeElement(
              state,
              dispatch,
              "Parenthetical"
            ),

          "Mod-6": (state, dispatch) =>
            changeElement(
              state,
              dispatch,
              "Transition"
            ),

          "Mod-7": (state, dispatch) =>
            changeElement(
              state,
              dispatch,
              "Marker"
            ),

          Tab: (state, dispatch) => {
            const current =
              state.selection.$from.parent
                .attrs.kind as LiveElement;

            const index =
              liveElements.indexOf(
                current
              );

            const next =
              liveElements[
                (index + 1) %
                  liveElements.length
              ];

            return changeElement(
              state,
              dispatch,
              next
            );
          },

          "Shift-Tab": (
            state,
            dispatch
          ) => {
            const current =
              state.selection.$from.parent
                .attrs.kind as LiveElement;

            const index =
              liveElements.indexOf(
                current
              );

            const next =
              liveElements[
                (
                  index -
                  1 +
                  liveElements.length
                ) % liveElements.length
              ];

            return changeElement(
              state,
              dispatch,
              next
            );
          },

          Enter: (state, dispatch) => {
            const {
              $from,
              empty,
            } = state.selection;

            if (
              !empty ||
              $from.depth < 1
            ) {
              return false;
            }

            const current =
              $from.parent.attrs.kind ||
              "Action";

            const next =
              nextLiveElement(current);

            if (
              !state.doc.canReplace(
                $from.index(0) + 1,
                $from.index(0) + 1
              )
            ) {
              return false;
            }

            if (dispatch) {
              try {
                dispatch(
                  state.tr
                    .split(
                      state.selection.from,
                      1,
                      [
                        {
                          type:
                            liveSchema.nodes
                              .paragraph,

                          attrs: {
                            kind: next,
                            id: uid(),
                          },
                        },
                      ]
                    )
                    .scrollIntoView()
                );
              } catch {
                return false;
              }
            }

            return true;
          },

          "Shift-Enter": (
            state,
            dispatch
          ) => {
            if (dispatch) {
              dispatch(
                state.tr
                  .replaceSelectionWith(
                    liveSchema.nodes
                      .hard_break.create()
                  )
                  .scrollIntoView()
              );
            }

            return true;
          },
        }),

        keymap(baseKeymap),
      ],
    });

    const view = new EditorView(
      mountRef.current,
      {
        state,

        attributes: {
          class: "live-editor",

          spellcheck: "false",

          "aria-label":
            "Collaborative screenplay editor",
        },

     dispatchTransaction(this: EditorView, transaction) {
  const next = this.state.apply(transaction);

  this.updateState(next);

  refresh(this);
},

        handleTextInput(
          editor,
          from,
          to,
          text
        ) {
          if (editor.composing) {
            return false;
          }

          const current =
            editor.state.selection.$from
              .parent.attrs.kind;

          if (
            current === "Heading" ||
            current === "Character" ||
            current === "Transition"
          ) {
            editor.dispatch(
              editor.state.tr.insertText(
                text.toUpperCase(),
                from,
                to
              )
            );

            return true;
          }

          return false;
        },
      }
    );

    viewRef.current = view;

    refresh(view);

    return () => {
      if (
        viewRef.current === view
      ) {
        viewRef.current = null;

        view.destroy();
      }
    };
  }, [ready, active]);

  function changeKind(
    value: LiveElement
  ) {
    const view = viewRef.current;

    if (!view) return;

    const { $from } =
      view.state.selection;

    if ($from.depth < 1) return;

    view.dispatch(
      view.state.tr.setNodeMarkup(
        $from.before(1),
        undefined,
        {
          ...$from.parent.attrs,

          kind: value,

          id:
            $from.parent.attrs.id ||
            uid(),
        }
      )
    );

    view.focus();
  }

  function insertScene() {
    const view = viewRef.current;

    if (!view) return;

    const position =
      view.state.doc.content.size;

    const transaction =
      view.state.tr.insert(
        position,
        [
          makeLiveParagraph(
            "Heading",
            "INT. LOCATION - DAY"
          ),

          makeLiveParagraph(
            "Action"
          ),
        ]
      );

    view.dispatch(
      transaction.scrollIntoView()
    );

    view.focus();
  }

  function insertMarker() {
    const view = viewRef.current;

    if (!view) return;

    const { $from } =
      view.state.selection;

    const position =
      $from.depth >= 1
        ? $from.after(1)
        : view.state.doc.content.size;

    view.dispatch(
      view.state.tr.insert(
        position,

        makeLiveParagraph(
          "Marker",
          "NEW MARKER"
        )
      ).scrollIntoView()
    );
  }

  function navigateToScene(id: string) {
    const view = viewRef.current;

    if (!view) return;

    view.state.doc.forEach(
      (node, position) => {
        if (node.attrs.id !== id) {
          return;
        }

        const element =
          view.nodeDOM(position);

        if (
          element instanceof HTMLElement
        ) {
          element.scrollIntoView({
            behavior: "smooth",
            block: "center",
          });
        }
      }
    );
  }

  function getWorkingProject(): Project | null {
    const session = sessionRef.current;

    const view = viewRef.current;

    if (!session || !view) {
      return null;
    }

    const original =
      session.doc
        .getMap<unknown>("project-data")
        .get("project");

    if (!validProject(original)) {
      return null;
    }

    return {
      ...structuredClone(original),

      scenes: liveDocToScenes(
        view.state.doc
      ),

      updated: Date.now(),
    };
  }

  function backup() {
    const current =
      getWorkingProject();

    if (current) {
      download(current);
    }
  }

  async function applyProject() {
    const current =
      getWorkingProject();

    if (!current) return;

    if (
      !window.confirm(
        "Import this shared screenplay into your local project? A recovery snapshot will be created first."
      )
    ) {
      return;
    }

    setApplying(true);

    try {
      const previous =
        sourceRef.current;

      await saveDraft(
        previous,

        "Before live collaboration import",

        "Local version before importing the shared screenplay.",

        "before-restore"
      );

      onApply({
        ...current,

        id: previous.id,

        updated: Date.now(),
      });
    } catch {
      setError(
        "Could not create the recovery snapshot."
      );
    } finally {
      setApplying(false);
    }
  }

  function leave() {
    if (
      !window.confirm(
        "Leave the live writing room? Your locally cached changes will remain on this device."
      )
    ) {
      return;
    }

    stopSession();

    setActive(false);
    setReady(false);
    setStatus("disconnected");
    setLocalReady(false);
    setWriters([]);
    setJoinCode(roomCode);

    setNotice(
      "Room closed. Use the same room code to return."
    );
  }

  async function copyRoom() {
    try {
      await navigator.clipboard.writeText(
        roomCode
      );

      setNotice("Room code copied.");
    } catch {
      setNotice(
        `Room code: ${roomCode}`
      );
    }
  }

  return (
    <div className="live-root">
      <header className="live-header">
        <div>
          <div className="live-eyebrow">
            INKKATHE / WRITERS' ROOM
          </div>

          <h1>Live Collaboration</h1>

          <p>
            Write together, in real time.
          </p>
        </div>

        <div
          className={
            "live-status " +
            (
              status === "connected"
                ? "online"
                : ""
            )
          }
        >
          {status === "connected" ? (
            <Wifi size={16} />
          ) : (
            <WifiOff size={16} />
          )}

          {status === "connected"
            ? "Connected"
            : status === "connecting"
              ? "Connecting"
              : "Offline"}
        </div>
      </header>

      {error && (
        <div className="live-alert error">
          {error}
        </div>
      )}

      {notice && (
        <div className="live-alert">
          {notice}

          <button
            onClick={() =>
              setNotice("")
            }
          >
            Dismiss
          </button>
        </div>
      )}

      {!active && (
        <div className="live-setup">
          <div className="live-setup-panel">
            <Radio size={26} />

            <h2>Your writing room</h2>

            <p>
              Start a shared screenplay or
              join your co-writer.
            </p>

            <label>
              Writer name
            </label>

            <input
              value={name}
              placeholder="Your name"
              onChange={(e) =>
                setName(e.target.value)
              }
            />

            <label>
              Server address
            </label>

            <input
              value={address}
              onChange={(e) =>
                setAddress(e.target.value)
              }
            />

            <button
              className="primary"
              onClick={() =>
                startSession("create")
              }
            >
              <Plus size={16} />
              Create live room
            </button>

            <div className="live-divider" />

            <label>
              Existing room code
            </label>

            <input
              value={joinCode}
              placeholder="Paste room code"
              onChange={(e) =>
                setJoinCode(e.target.value)
              }
            />

            <button
              className="secondary"
              onClick={() =>
                startSession("join")
              }
            >
              <Users size={16} />
              Join live room
            </button>
          </div>
        </div>
      )}

      {active && (
        <>
          <div className="live-session">
            <div className="live-room">
              <small>ROOM CODE</small>

              <code>{roomCode}</code>
            </div>

            <button
              className="secondary"
              onClick={copyRoom}
              title="Copy room code"
            >
              <Copy size={15} />
              Copy
            </button>

            <span className="live-spacer" />

            <span className="live-cache">
              {localReady
                ? "Local cache ready"
                : "Opening local cache"}
            </span>

            <button
              className="secondary"
              disabled={!ready}
              onClick={backup}
            >
              <Download size={15} />
              Backup
            </button>

            <button
              className="primary"
              disabled={!ready || applying}
              onClick={applyProject}
            >
              {applying
                ? "Importing..."
                : "Import to project"}
            </button>

            <button
              className="icon-button"
              title="Leave room"
              onClick={leave}
            >
              <LogOut size={17} />
            </button>
          </div>

          <div className="live-workspace">
            <aside className="live-sidebar">
              <div className="live-section-label">
                PROJECT
              </div>

              <div className="live-project-title">
                {title}
              </div>

              <div className="live-section-label">
                WRITERS ({writers.length})
              </div>

              {writers.map((writer) => (
                <div
                  className="live-writer"
                  key={writer.id}
                >
                  <span
                    className="live-avatar"
                    style={{
                      background: writer.color,
                    }}
                  >
                    {writer.name
                      .slice(0, 1)
                      .toUpperCase()}
                  </span>

                  <div>
                    <strong>
                      {writer.name}
                    </strong>

                    <small>
                      {writer.id ===
                        sessionRef.current
                          ?.doc.clientID
                        ? "You"
                        : "Co-writer"}
                    </small>
                  </div>

                  <span
                    className="live-online-dot"
                    style={{
                      background: writer.color,
                    }}
                  />
                </div>
              ))}

              <div className="live-section-label">
                SCENE OUTLINE ({scenes.length})
              </div>

              {scenes.map((scene, index) => (
                <button
                  className="live-scene-link"
                  key={scene.id}
                  onClick={() =>
                    navigateToScene(
                      scene.id
                    )
                  }
                >
                  <span>
                    {String(index + 1)
                      .padStart(2, "0")}
                  </span>

                  <strong>
                    {scene.heading ||
                      "Untitled scene"}
                  </strong>
                </button>
              ))}
            </aside>

            <main className="live-main">
              <div className="live-toolbar">
                <PhoneticInput
                  getView={() => viewRef.current}
                  language={writingLanguage}
                  onLanguageChange={changeWritingLanguage}
                />

                <button
                  className="icon-button"
                  disabled={!ready}
                  title="Undo"
                  onClick={() => {
                    const view =
                      viewRef.current;

                    if (view) {
                     undo(view.state);
                      view.focus();
                    }
                  }}
                >
                  <Undo2 size={17} />
                </button>

                <button
                  className="icon-button"
                  disabled={!ready}
                  title="Redo"
                  onClick={() => {
                    const view =
                      viewRef.current;

                    if (view) {
                      redo(view.state);
                      view.focus();
                    }
                  }}
                >
                  <Redo2 size={17} />
                </button>

                <div className="live-toolbar-divider" />

                {textStyles.map((style) => {
                  const labels = {
                    bold: "Bold (Ctrl+B)",

                    italic: "Italic (Ctrl+I)",

                    underline: "Underline (Ctrl+U)",

                    strike: "Strikethrough (Ctrl+Shift+X)",
                  };

                  const symbols = {
                    bold: "B",
                    italic: "I",
                    underline: "U",
                    strike: "S",
                  };

                  const active =
                    activeFormatting.includes(style);

                  return (
                    <button
                      key={style}
                      className="icon-button"
                      disabled={
                        !ready ||
                        kind === "Heading"
                      }
                      title={labels[style]}
                      aria-label={labels[style]}
                      aria-pressed={active}
                      onMouseDown={(event) =>
                        event.preventDefault()
                      }
                      onClick={() => {
                        const view =
                          viewRef.current;

                        if (!view) return;

                        formatLiveText(style)(
                          view.state,
                          view.dispatch,
                          view
                        );

                        view.focus();
                      }}
                      style={{
                        minWidth: 30,

                        fontWeight:
                          style === "bold"
                            ? 700
                            : 400,

                        fontStyle:
                          style === "italic"
                            ? "italic"
                            : "normal",

                        textDecoration:
                          style === "underline"
                            ? "underline"
                            : style === "strike"
                              ? "line-through"
                              : "none",

                        background:
                          active
                            ? "#c4a46e"
                            : undefined,

                        color:
                          active
                            ? "#171717"
                            : undefined,
                      }}
                    >
                      {symbols[style]}
                    </button>
                  );
                })}

                <button
                  className="secondary"
                  disabled={!ready}
                  title="Clear text formatting"
                  aria-label="Clear text formatting"
                  onMouseDown={(event) =>
                    event.preventDefault()
                  }
                  onClick={() => {
                    const view =
                      viewRef.current;

                    if (!view) return;

                    clearLiveFormatting(
                      view.state,
                      view.dispatch,
                      view
                    );

                    view.focus();
                  }}
                >
                  Clear
                </button>

                <div className="live-toolbar-divider" />

                <button
                  className="secondary"
                  title="Toggle dual dialogue"
                  disabled={!ready}
                  onMouseDown={(event) =>
                    event.preventDefault()
                  }
                  onClick={() => {
                    const view =
                      viewRef.current;

                    if (!view) return;

                    const changed =
                      toggleDualDialogue(
                        view.state,
                        view.dispatch,
                        view
                      );

                    if (!changed) {
                      window.alert(
                        "Select the second of two consecutive character speeches."
                      );
                    }

                    view.focus();
                  }}
                >
                  Dual dialogue
                </button>

                <select
                  value={kind}
                  disabled={!ready}
                  onChange={(e) =>
                    changeKind(
                      e.target.value as LiveElement
                    )
                  }
                >
                  {liveElements.map(
                    (element) => (
                      <option
                        key={element}
                        value={element}
                      >
                        {element}
                      </option>
                    )
                  )}
                </select>

                <button
                  className="secondary"
                  disabled={!ready}
                  onClick={insertScene}
                >
                  <Plus size={15} />
                  Scene
                </button>

                <button
                  className="secondary"
                  disabled={!ready}
                  onClick={insertMarker}
                >
                  <Flag size={15} />
                  Marker
                </button>

                <span className="live-spacer" />

                <span className="live-sync-status">
                  {status === "connected"
                    ? "Live connection"
                    : "Local editing"}
                </span>
              </div>

              <div className="live-canvas">
                {!ready && (
                  <div className="live-waiting">
                    <Radio size={30} />

                    <h3>
                      Opening writing room
                    </h3>

                    <p>
                      Waiting for the shared
                      screenplay.
                    </p>
                  </div>
                )}

                <div
                  className="live-paper"
                  style={{
                    display:
                      ready
                        ? "block"
                        : "none",
                  }}
                >
                  <div ref={mountRef} />
                </div>
              </div>

              <footer className="live-footer">
                <span>
                  <FileText size={13} />
                  {scenes.length} scenes
                </span>

                <span>
                  {wordCount} words
                </span>

                <span>Unicode</span>

                <span>A4</span>

                <span className="live-spacer" />

                <span>
                  {writers.length} writers
                </span>
              </footer>
            </main>
          </div>
        </>
      )}
    </div>
  );
}