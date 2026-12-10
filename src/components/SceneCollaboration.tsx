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
  Save,
  Download,
  Copy,
  MessageSquare,
  CheckCircle2,
  AlertTriangle,
  LogOut,
  Trash2,
  RefreshCw,
  FileText,
} from "lucide-react";

import {
  type Project,
  type Scene,
  type ElementType,
  elementTypes,
  uid,
  download,
  validProject,
} from "../model";

import {
  saveDraft,
} from "../utils/draftHistory";

import {
  preserveEditedFormatting,
} from "../utils/richText";

import "../styles/collaboration.css";

interface Props {
  project: Project;
  onApply: (project: Project) => void;
}

interface Member {
  id: string;
  name: string;
  sceneId: string | null;
}

interface Comment {
  id: string;
  sceneId: string;
  author: string;
  text: string;
  createdAt: number;
  resolved: boolean;
}

interface LocalDraft {
  scene: Scene;
  baseVersion: number;
  conflict?: boolean;
}

type Drafts = Record<string, LocalDraft>;

type Versions = Record<string, number>;

interface PendingSave {
  requestId: string;
  sceneId: string;
}

export default function Collaboration({
  project,
  onApply,
}: Props) {
  const socketRef = useRef<WebSocket | null>(null);

  const clientIdRef = useRef("");

  const sharedRef = useRef<Project | null>(null);

  const draftsRef = useRef<Drafts>({});

  const versionsRef = useRef<Versions>({});

  const projectRef = useRef(project);

  projectRef.current = project;

  const [name, setName] = useState(
    project.author || "Writer"
  );

  const [address, setAddress] = useState(
    "ws://localhost:1430"
  );

  const [joinCode, setJoinCode] = useState("");

  const [roomCode, setRoomCode] = useState("");

  const [shared, setShared] =
    useState<Project | null>(null);

  const [drafts, setDrafts] = useState<Drafts>({});

  const [versions, setVersions] =
    useState<Versions>({});

  const [members, setMembers] =
    useState<Member[]>([]);

  const [comments, setComments] =
    useState<Comment[]>([]);

  const [commentText, setCommentText] =
    useState("");

  const [selected, setSelected] = useState("");

  const [connected, setConnected] =
    useState(false);

  const [connecting, setConnecting] =
    useState(false);

  const [pending, setPending] =
    useState<PendingSave | null>(null);

  const pendingRef =
    useRef<PendingSave | null>(null);

  const [notice, setNotice] = useState("");

  const [error, setError] = useState("");

  const [showComments, setShowComments] =
    useState(true);

  const [applying, setApplying] =
    useState(false);

  function replaceDrafts(next: Drafts) {
    draftsRef.current = next;
    setDrafts(next);
  }

  function replaceShared(next: Project) {
    sharedRef.current = next;
    setShared(next);
  }

  function replaceVersions(next: Versions) {
    versionsRef.current = next;
    setVersions(next);
  }

  function replacePending(
    next: PendingSave | null
  ) {
    pendingRef.current = next;
    setPending(next);
  }

  function send(message: object) {
    const socket = socketRef.current;

    if (
      !socket ||
      socket.readyState !== WebSocket.OPEN
    ) {
      setError("Not connected to the server.");
      return false;
    }

    socket.send(JSON.stringify(message));
    return true;
  }

  function receiveScene(
    scene: Scene,
    version: number,
    authorId: string,
    requestId?: string
  ) {
    const current = sharedRef.current;

    if (!current) return;

    const existing = current.scenes.some(
      (item) => item.id === scene.id
    );

    replaceShared({
      ...current,
      updated: Date.now(),

      scenes: existing
        ? current.scenes.map((item) =>
            item.id === scene.id
              ? scene
              : item
          )
        : [...current.scenes, scene],
    });

    replaceVersions({
      ...versionsRef.current,
      [scene.id]: version,
    });

    const draft = draftsRef.current[scene.id];

    if (!draft) return;

    const active = pendingRef.current;

    if (
      authorId === clientIdRef.current &&
      active?.requestId === requestId &&
      active?.sceneId === scene.id
    ) {
      const next = {
        ...draftsRef.current,
      };

      delete next[scene.id];

      replaceDrafts(next);
      replacePending(null);
    } else {
      replaceDrafts({
        ...draftsRef.current,

        [scene.id]: {
          ...draft,
          conflict: draft.baseVersion !== version,
        },
      });
    }
  }

  function connect(
    mode: "create" | "join"
  ) {
    setError("");
    setNotice("");

    if (!name.trim()) {
      setError("Enter your writer name.");
      return;
    }

    if (
      mode === "join" &&
      !joinCode.trim()
    ) {
      setError("Enter the collaboration room code.");
      return;
    }

    if (
      Object.keys(draftsRef.current).length &&
      !window.confirm(
        "Connecting to a new room will clear your unsaved collaboration drafts. Continue?"
      )
    ) {
      return;
    }

    const previous = socketRef.current;

    socketRef.current = null;
    previous?.close();

    setConnecting(true);
    setConnected(false);

    let socket: WebSocket;

    try {
      socket = new WebSocket(address.trim());
    } catch {
      setConnecting(false);
      setError("Invalid server address.");
      return;
    }

    socketRef.current = socket;

    socket.onopen = () => {
      if (socketRef.current !== socket) return;

      socket.send(
        JSON.stringify(
          mode === "create"
            ? {
                type: "create-room",
                name,
                project: projectRef.current,
              }
            : {
                type: "join-room",
                name,
                code: joinCode,
              }
        )
      );
    };

    socket.onmessage = (event) => {
      if (socketRef.current !== socket) return;

      let message: any;

      try {
        message = JSON.parse(event.data);
      } catch {
        setError("Invalid server response.");
        return;
      }

      switch (message.type) {
        case "connected":
          clientIdRef.current = message.clientId;
          break;

        case "joined": {
          if (!validProject(message.project)) {
            setError("Received an invalid project.");
            socket.close();
            return;
          }

          clientIdRef.current = message.clientId;

          replaceShared(message.project);
          replaceDrafts({});
          replaceVersions(message.sceneVersions);
          replacePending(null);

          setRoomCode(message.code);
          setMembers(message.members || []);
          setComments(message.comments || []);

          setSelected(
            message.project.scenes[0]?.id || ""
          );

          setConnected(true);
          setConnecting(false);
          setNotice("Connected to collaboration room.");

          break;
        }

        case "members":
          setMembers(message.members || []);
          break;

        case "scene-added":
        case "scene-updated":
          receiveScene(
            message.scene,
            message.version,
            message.authorId,
            message.requestId
          );

          setNotice(
            `${message.authorName} saved a scene.`
          );

          break;

        case "scene-conflict": {
          const scene = message.scene as Scene;

          receiveScene(
            scene,
            message.version,
            "",
            undefined
          );

          const draft =
            draftsRef.current[scene.id];

          if (draft) {
            replaceDrafts({
              ...draftsRef.current,

              [scene.id]: {
                ...draft,
                conflict: true,
              },
            });
          }

          replacePending(null);

          setError(
            "Another writer changed this scene. Your draft has been preserved."
          );

          break;
        }

        case "comments":
          setComments(message.comments || []);
          break;

        case "snapshot": {
          if (!validProject(message.project)) {
            return;
          }

          const nextDrafts: Drafts = {};

          for (
            const [id, draft]
            of Object.entries(draftsRef.current)
          ) {
            nextDrafts[id] = {
              ...draft,

              conflict:
                draft.baseVersion !==
                message.sceneVersions[id],
            };
          }

          replaceShared(message.project);
          replaceVersions(message.sceneVersions);
          replaceDrafts(nextDrafts);

          setComments(message.comments || []);
          setNotice("Shared screenplay refreshed.");

          break;
        }

        case "error":
          setError(message.message);
          setConnecting(false);

          if (
            pendingRef.current?.requestId ===
            message.requestId
          ) {
            replacePending(null);
          }

          break;
      }
    };

    socket.onerror = () => {
      if (socketRef.current !== socket) return;

      setError("Unable to connect to the server.");
      setConnecting(false);
    };

    socket.onclose = () => {
      if (socketRef.current !== socket) return;

      setConnected(false);
      setConnecting(false);
      replacePending(null);

      setNotice(
        "Disconnected. You can still download your working copy."
      );
    };
  }

  useEffect(() => {
    if (
      connected &&
      selected &&
      socketRef.current?.readyState ===
        WebSocket.OPEN
    ) {
      socketRef.current.send(
        JSON.stringify({
          type: "presence",
          sceneId: selected,
        })
      );
    }
  }, [selected, connected]);

  useEffect(() => {
    function beforeUnload(event: BeforeUnloadEvent) {
      if (
        Object.keys(draftsRef.current).length ||
        pendingRef.current
      ) {
        event.preventDefault();
        event.returnValue = "";
      }
    }

    window.addEventListener(
      "beforeunload",
      beforeUnload
    );

    return () => {
      window.removeEventListener(
        "beforeunload",
        beforeUnload
      );

      const socket = socketRef.current;

      socketRef.current = null;
      socket?.close();
    };
  }, []);

  const scene =
    drafts[selected]?.scene ||
    shared?.scenes.find(
      (item) => item.id === selected
    );

  const draft = drafts[selected];

  const sceneComments = comments.filter(
    (comment) => comment.sceneId === selected
  );

  const busy =
    pending?.sceneId === selected;

  const dirtyCount =
    Object.keys(drafts).length;

  function editScene(next: Scene) {
    if (!connected || busy) return;

    const existing =
      draftsRef.current[next.id];

    replaceDrafts({
      ...draftsRef.current,

      [next.id]: {
        scene: next,

        baseVersion:
          existing?.baseVersion ??
          versionsRef.current[next.id] ??
          0,

        conflict: existing?.conflict,
      },
    });
  }

  function editBlock(
    blockId: string,
    changes: {
      type?: ElementType;
      text?: string;
    }
  ) {
    if (!scene) return;

    editScene({
      ...scene,

      blocks: scene.blocks.map((block) =>
        block.id === blockId
          ? {
              ...block,
              ...changes,

              formatting:
                changes.text === undefined
                  ? block.formatting
                  : preserveEditedFormatting(
                      block.text,
                      changes.text,
                      block.formatting
                    ),
            }
          : block
      ),
    });
  }

  function saveScene() {
    const current =
      draftsRef.current[selected];

    if (
      !current ||
      current.conflict ||
      pendingRef.current
    ) {
      return;
    }

    setError("");

    const requestId = uid();

    replacePending({
      requestId,
      sceneId: selected,
    });

    const sent = send({
      type: "save-scene",
      requestId,
      scene: current.scene,
      baseVersion: current.baseVersion,
    });

    if (!sent) {
      replacePending(null);
    }
  }

  function addScene() {
    const id = uid();

    send({
      type: "add-scene",

      scene: {
        id,
        heading: "INT. LOCATION - DAY",

        blocks: [
          {
            id: uid(),
            type: "Action",
            text: "",
          },
        ],
      },
    });
  }

  function addBlock() {
    if (!scene) return;

    editScene({
      ...scene,

      blocks: [
        ...scene.blocks,

        {
          id: uid(),
          type: "Action",
          text: "",
        },
      ],
    });
  }

  function discardDraft() {
    if (
      !window.confirm(
        "Discard your local changes to this scene?"
      )
    ) {
      return;
    }

    const next = {
      ...draftsRef.current,
    };

    delete next[selected];

    replaceDrafts(next);
    setError("");
  }

  function workingCopy(): Project | null {
    const current = sharedRef.current;

    if (!current) return null;

    return {
      ...current,

      scenes: current.scenes.map(
        (item) =>
          draftsRef.current[item.id]?.scene ||
          item
      ),

      updated: Date.now(),
    };
  }

  function backupWorkingCopy() {
    const copy = workingCopy();

    if (copy) download(copy);
  }

  async function applyProject() {
    if (!shared || dirtyCount || pending) {
      setError(
        "Save or resolve all scene drafts before importing."
      );

      return;
    }

    if (
      !window.confirm(
        "Replace your local screenplay with the shared project? A recovery snapshot will be created first."
      )
    ) {
      return;
    }

    setApplying(true);
    setError("");

    try {
      const current = projectRef.current;

      await saveDraft(
        current,
        "Before collaboration import",
        "Local project before importing shared changes.",
        "before-restore"
      );

      onApply({
        ...structuredClone(shared),
        id: current.id,
        updated: Date.now(),
      });
    } catch {
      setError("Could not create recovery snapshot.");
    } finally {
      setApplying(false);
    }
  }

  function disconnect() {
    if (
      Object.keys(draftsRef.current).length &&
      !window.confirm(
        "You have unsaved scene drafts. Disconnect anyway?"
      )
    ) {
      return;
    }

    socketRef.current?.close();
  }

  function addComment() {
    if (!commentText.trim() || !selected) {
      return;
    }

    if (
      send({
        type: "add-comment",
        sceneId: selected,
        text: commentText.trim(),
      })
    ) {
      setCommentText("");
    }
  }

  return (
    <div className="co-root">

      <header className="co-header">

        <div>
          <div className="co-eyebrow">
            INKKATHE STUDIO
          </div>

          <h1>Collaboration</h1>

          <p>
            Shared screenplay workspace
          </p>
        </div>

        <span
          className={
            "co-status " +
            (connected ? "connected" : "")
          }
        >
          {connected ? (
            <Wifi size={16} />
          ) : (
            <WifiOff size={16} />
          )}

          {connected ? "Connected" : "Offline"}
        </span>

      </header>

      {error && (
        <div className="co-message error">
          <AlertTriangle size={17} />
          {error}
        </div>
      )}

      {notice && (
        <div className="co-message success">
          {notice}
        </div>
      )}

      {!connected && (
        <div className="co-setup">

          <div className="co-setup-card">

            <h2>Start a writing session</h2>

            <p>
              Share this project with your co-writers.
            </p>

            <label>Writer name</label>

            <input
              value={name}
              onChange={(e) =>
                setName(e.target.value)
              }
            />

            <label>Server address</label>

            <input
              value={address}
              onChange={(e) =>
                setAddress(e.target.value)
              }
            />

            <button
              className="primary"
              disabled={connecting}
              onClick={() => connect("create")}
            >
              <Plus size={17} />
              Create writing room
            </button>

          </div>

          <div className="co-setup-card">

            <h2>Join your co-writer</h2>

            <p>
              Enter an existing room code.
            </p>

            <label>Room code</label>

            <input
              value={joinCode}
              onChange={(e) =>
                setJoinCode(e.target.value)
              }
              placeholder="Enter room code"
            />

            <button
              className="secondary"
              disabled={connecting}
              onClick={() => connect("join")}
            >
              <Users size={17} />

              {connecting
                ? "Connecting..."
                : "Join room"}
            </button>

            {shared && (
              <button
                className="secondary"
                onClick={backupWorkingCopy}
              >
                <Download size={16} />
                Download last working copy
              </button>
            )}

          </div>

        </div>
      )}

      {connected && shared && (
        <>

          <div className="co-session-bar">

            <span className="co-badge">
              ROOM
            </span>

            <strong className="co-room-code">
              {roomCode}
            </strong>

            <button
              className="icon-button"
              title="Copy room code"
              onClick={async () => {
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
              }}
            >
              <Copy size={15} />
            </button>

            <span className="co-spacer" />

            <span className="co-muted">
              {dirtyCount} unsaved scenes
            </span>

            <button
              className="icon-button"
              title="Refresh"
              onClick={() =>
                send({ type: "refresh" })
              }
            >
              <RefreshCw size={16} />
            </button>

            <button
              className="secondary"
              onClick={backupWorkingCopy}
            >
              <Download size={15} />
              Backup
            </button>

            <button
              className="primary"
              disabled={
                !!dirtyCount ||
                !!pending ||
                applying
              }
              onClick={applyProject}
            >
              Import to project
            </button>

            <button
              className="icon-button"
              title="Disconnect"
              onClick={disconnect}
            >
              <LogOut size={17} />
            </button>

          </div>

          <div className="co-workspace">

            <aside className="co-sidebar">

              <div className="co-section-label">
                WRITERS ({members.length})
              </div>

              {members.map((member) => (
                <div
                  key={member.id}
                  className="co-member"
                >

                  <div className="co-avatar">
                    {member.name
                      .slice(0, 1)
                      .toUpperCase()}
                  </div>

                  <div className="co-member-info">

                    <strong>
                      {member.name}

                      {member.id ===
                        clientIdRef.current &&
                        " (You)"}
                    </strong>

                    <small>
                      {member.sceneId
                        ? `Scene ${
                            shared.scenes.findIndex(
                              (item) =>
                                item.id ===
                                member.sceneId
                            ) + 1
                          }`
                        : "In workspace"}
                    </small>

                  </div>

                  <span className="co-online-dot" />

                </div>
              ))}

              <div className="co-section-heading">

                <span>SCENES</span>

                <button
                  className="icon-button"
                  title="Add scene"
                  onClick={addScene}
                >
                  <Plus size={16} />
                </button>

              </div>

              {shared.scenes.map(
                (item, index) => {
                  const activeWriters =
                    members.filter(
                      (member) =>
                        member.sceneId === item.id &&
                        member.id !== clientIdRef.current
                    );

                  return (
                    <button
                      key={item.id}
                      className={
                        "co-scene-link " +
                        (selected === item.id
                          ? "selected"
                          : "")
                      }
                      onClick={() =>
                        setSelected(item.id)
                      }
                    >

                      <span className="co-scene-number">
                        {String(index + 1)
                          .padStart(2, "0")}
                      </span>

                      <div>

                        <strong>
                          {drafts[item.id]
                            ?.scene.heading ||
                            item.heading}
                        </strong>

                        {activeWriters.length > 0 && (
                          <small>
                            {activeWriters
                              .map((writer) =>
                                writer.name
                              )
                              .join(", ")}
                            {" · Viewing/editing"}
                          </small>
                        )}

                        {drafts[item.id] && (
                          <small className="co-unsaved">
                            {drafts[item.id].conflict
                              ? "Conflict"
                              : "Unsaved"}
                          </small>
                        )}

                      </div>

                    </button>
                  );
                }
              )}

            </aside>

            <main className="co-main">

              {scene ? (
                <>

                  <div className="co-editor-toolbar">

                    <FileText size={17} />

                    <span>
                      Scene{" "}
                      {shared.scenes.findIndex(
                        (item) => item.id === selected
                      ) + 1}
                    </span>

                    <small className="co-muted">
                      Revision{" "}
                      {versions[selected] ?? 0}
                    </small>

                    <span className="co-spacer" />

                    <button
                      className="icon-button"
                      title="Toggle comments"
                      onClick={() =>
                        setShowComments(
                          !showComments
                        )
                      }
                    >
                      <MessageSquare size={17} />
                    </button>

                    <button
                      className="primary"
                      disabled={
                        !draft ||
                        draft.conflict ||
                        !!pending
                      }
                      onClick={saveScene}
                    >
                      <Save size={15} />

                      {busy
                        ? "Saving..."
                        : "Save scene"}
                    </button>

                  </div>

                  {draft?.conflict && (
                    <div className="co-conflict">

                      <strong>
                        Editing conflict
                      </strong>

                      <p>
                        Another writer saved this
                        scene after you started editing.
                        Your changes are still available.
                      </p>

                      <button
                        className="secondary"
                        onClick={backupWorkingCopy}
                      >
                        Download my version
                      </button>

                      <button
                        className="secondary"
                        onClick={discardDraft}
                      >
                        Load shared version
                      </button>

                    </div>
                  )}

                  <div className="co-paper-area">

                    <div className="co-paper">

                      <textarea
                        className="co-heading"
                        value={scene.heading}
                        disabled={busy}
                        rows={2}
                        onChange={(e) =>
                          editScene({
                            ...scene,

                            heading:
                              e.target.value
                                .toUpperCase(),
                          })
                        }
                      />

                      {scene.blocks.map((block) => (
                        <div
                          key={block.id}
                          className="co-block-container"
                        >

                          <div className="co-block-toolbar">

                            <select
                              value={block.type}
                              disabled={busy}
                              onChange={(e) =>
                                editBlock(
                                  block.id,
                                  {
                                   type: e.target.value as ElementType,
                                  }
                                )
                              }
                            >
                              {elementTypes.map(
                                (type) => (
                                  <option
                                    key={type}
                                    value={type}
                                  >
                                    {type}
                                  </option>
                                )
                              )}
                            </select>

                            <button
                              className="icon-button"
                              title="Remove block"
                              disabled={busy}
                              onClick={() => {
                                if (
                                  !window.confirm(
                                    "Remove this block?"
                                  )
                                ) {
                                  return;
                                }

                                editScene({
                                  ...scene,

                                  blocks:
                                    scene.blocks.filter(
                                      (item) =>
                                        item.id !== block.id
                                    ),
                                });
                              }}
                            >
                              <Trash2 size={13} />
                            </button>

                          </div>

                          <textarea
                            disabled={busy}
                            className={
                              "co-block co-" +
                              block.type.toLowerCase()
                            }
                            rows={
                              block.type === "Action" ||
                              block.type === "Dialogue"
                                ? Math.max(
                                    2,
                                    Math.ceil(
                                      block.text.length /
                                        55
                                    ),
                                    block.text.split("\n")
                                      .length
                                  )
                                : 2
                            }
                            value={block.text}
                            onChange={(e) => {
                              const uppercase =
                                block.type === "Character" ||
                                block.type === "Transition";

                              editBlock(block.id, {
                                text: uppercase
                                  ? e.target.value
                                      .toUpperCase()
                                  : e.target.value,
                              });
                            }}
                          />

                        </div>
                      ))}

                      <button
                        className="co-add-block"
                        disabled={busy}
                        onClick={addBlock}
                      >
                        <Plus size={16} />
                        Add screenplay element
                      </button>

                    </div>

                  </div>

                </>
              ) : (
                <div className="co-empty">
                  Select a scene to start writing.
                </div>
              )}

            </main>

            {showComments && (
              <aside className="co-comments">

                <div className="co-section-label">
                  SCENE DISCUSSION
                </div>

                <div className="co-comment-list">

                  {sceneComments.length === 0 && (
                    <p className="co-muted">
                      No comments on this scene.
                    </p>
                  )}

                  {sceneComments.map((comment) => (
                    <article
                      key={comment.id}
                      className={
                        "co-comment " +
                        (comment.resolved
                          ? "resolved"
                          : "")
                      }
                    >

                      <div className="co-comment-header">

                        <strong>
                          {comment.author}
                        </strong>

                        <button
                          className="icon-button"
                          title={
                            comment.resolved
                              ? "Reopen comment"
                              : "Resolve comment"
                          }
                          onClick={() =>
                            send({
                              type: "resolve-comment",

                              commentId:
                                comment.id,
                            })
                          }
                        >
                          <CheckCircle2 size={16} />
                        </button>

                      </div>

                      <small>
                        {new Date(
                          comment.createdAt
                        ).toLocaleString()}
                      </small>

                      <p>{comment.text}</p>

                      {comment.resolved && (
                        <small>Resolved</small>
                      )}

                    </article>
                  ))}

                </div>

                <div className="co-comment-compose">

                  <textarea
                    value={commentText}
                    onChange={(e) =>
                      setCommentText(e.target.value)
                    }
                    placeholder="Discuss this scene..."
                    rows={4}
                    disabled={!scene}
                  />

                  <button
                    className="primary"
                    disabled={
                      !scene ||
                      !commentText.trim()
                    }
                    onClick={addComment}
                  >
                    Post comment
                  </button>

                </div>

              </aside>
            )}

          </div>

        </>
      )}

    </div>
  );
}