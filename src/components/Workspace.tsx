import CoWriterReview from "./CoWriterReview";
import { Film as VerticalStudioIcon } from "lucide-react";
import VerticalSeriesPlanner, {
  VERTICAL_PLANNER_KEY,
} from "./VerticalSeriesPlanner";

import StoryArchitecture, {
  ARCHITECTURE_KEY,
} from "./StoryArchitecture";

import { Settings } from "lucide-react";
import {
  useState,
  useMemo,
} from "react";

import {
  ArrowLeft,
  BookOpen,
  Users,
  ListTree,
  FileText,
  NotebookPen,
  CheckCircle2,
  Download,
  FileOutput,
  PanelLeft,
  Lightbulb,
  Flag,
  FileSignature,
  BarChart3,
  History,
  ShieldCheck,
  AlertCircle,
  Network,
} from "lucide-react";

import {
  titlePage,
  download,
  uid,
} from "../model";

import type {
  Project,
  Scene,
} from "../model";

import ScriptEditor from "./ScriptEditor";

import TitlePage, {
  Cover,
} from "./TitlePage";

import IdeaBank from "./IdeaBank";

import StoryDevelopment from "./StoryDevelopment";

import CharacterBible, {
  CHARACTER_KEY,
} from "./CharacterBible";

import BeatBoard, {
  BEAT_BOARD_KEY,
} from "./BeatBoard";

import DirectorNotebook, {
  DIRECTOR_KEY,
} from "./DirectorNotebook";

import ScriptBreakdown, {
  BREAKDOWN_KEY,
} from "./ScriptBreakdown";

import ExportDialog from "./ExportDialog";

import DraftHistory from "./DraftHistory";

import Collaboration from "./SceneCollaboration";

import {
  useDraftRecovery,
} from "../hooks/useDraftRecovery";

import {
  IDEA_BANK_KEY,
} from "../utils/ideaBank";

import {
  STORY_KEY,
} from "../utils/story";

import {
  readCharacterNames,
} from "../utils/screenplay";

const modules = [
  ["Idea bank", Lightbulb],
  ["Story & treatment", BookOpen],
  ["Characters", Users],
  ["Beat sheet", ListTree],
  ["Story architecture", BookOpen],
  ["Vertical series studio", VerticalStudioIcon],
  ["Title page", FileSignature],
  ["Screenplay", FileText],
  ["Director’s notes", NotebookPen],
  ["Production breakdown", BarChart3],
  ["Version history", History],
  ["Collaboration", Network],
  ["Co-writer review", Network],
  
] as const;

interface WorkspaceProps {
  p: Project;
  update: (project: Project) => void;
  back: () => void;
  saved: boolean;
  filePath?: string;
  fileError?: string;
  savedAt?: number;
  onSave?: () => void;
  onSaveAs?: () => void;
  onReveal?: () => void;
  onOpenSettings: () => void;
}

const moduleContainerStyle = {
  display: "flex",
  flex: 1,
  width: "100%",
  minWidth: 0,
  minHeight: 0,
  overflow: "hidden",
};

export default function Workspace({
  p,
  update,
  back,
  saved, filePath, fileError, savedAt, onSave, onSaveAs, onReveal,
  onOpenSettings,
}: WorkspaceProps) {
  const [tab, setTab] =
    useState("Screenplay");

  const [sid, setSid] =
    useState(p.scenes[0]?.id);

  const [navigationId, setNavigationId] =
    useState(p.scenes[0]?.id);

  const [focus, setFocus] =
    useState(0);

  const [sidebar, setSidebar] =
    useState(true);

  const [editorRevision, setEditorRevision] =
    useState(0);

  const [showExport, setShowExport] =
    useState(false);

  const [collaborationOpened, setCollaborationOpened] =
    useState(false);

  const {
    status: recoveryStatus,
    lastRecovery,
  } = useDraftRecovery(p);

  const data = titlePage(p);

  const characterNames = useMemo(
    () =>
      readCharacterNames(
        p.notes?.[CHARACTER_KEY]
      ),

    [p.notes?.[CHARACTER_KEY]]
  );

  function selectTab(name: string) {
    if (name === "Collaboration") {
      setCollaborationOpened(true);
    }

    setTab(name);
  }

  function navigate(id: string) {
    const scene = p.scenes.find(
      (scene) =>
        scene.id === id ||
        scene.blocks.some(
          (block) =>
            block.id === id
        )
    );

    if (scene) {
      setSid(scene.id);
    }

    setNavigationId(id);

    setFocus(
      (previous) => previous + 1
    );

    setTab("Screenplay");
  }

  function updateNote(
    key: string,
    value: string
  ) {
    update({
      ...p,

      notes: {
        ...p.notes,
        [key]: value,
      },
    });
  }

  function handleRestore(
    restored: Project
  ) {
    update(restored);

    const firstSceneId =
      restored.scenes[0]?.id;

    setSid(firstSceneId);

    setNavigationId(
      firstSceneId
    );

    setEditorRevision(
      (previous) =>
        previous + 1
    );

    setFocus(
      (previous) =>
        previous + 1
    );

    setTab("Screenplay");
  }

  function applyCollaboration(
    shared: Project
  ) {
    handleRestore(shared);

    setCollaborationOpened(false);
  }

  function createSceneFromBeat(
    heading: string,
    summary: string,
    beatId: string,
    boardValue: string
  ): string {
    const scene: Scene = {
      id: uid(),

      heading:
        heading.trim().toUpperCase() ||
        "INT. LOCATION - DAY",

      blocks: [
        {
          id: uid(),
          type: "Action",
          text: summary,
        },
      ],
    };

    let updatedBoard =
      boardValue;

    try {
      const board =
        JSON.parse(boardValue);

      if (
        Array.isArray(
          board.beats
        )
      ) {
        board.beats =
          board.beats.map(
            (beat: {
              id: string;
              sceneId?: string;
            }) =>
              beat.id === beatId
                ? {
                    ...beat,
                    sceneId: scene.id,
                  }

                : beat
          );

        updatedBoard =
          JSON.stringify(board);
      }
    } catch {
      // Preserve existing board data.
    }

    update({
      ...p,

      scenes: [
        ...p.scenes,
        scene,
      ],

      notes: {
        ...p.notes,

        [BEAT_BOARD_KEY]:
          updatedBoard,
      },
    });

    setEditorRevision(
      (previous) => previous + 1
    );

    setSid(scene.id);
    setNavigationId(scene.id);

    setFocus(
      (previous) => previous + 1
    );

    setTab("Screenplay");

    return scene.id;
  }

  const wordCount = useMemo(
    () =>
      p.scenes
        .flatMap((scene) => [
          scene.heading,

          ...scene.blocks
            .filter(
              (block) =>
                block.type !== "Marker"
            )
            .map(
              (block) =>
                block.text
            ),
        ])
        .join(" ")
        .trim()
        .split(/\s+/u)
        .filter(Boolean).length,

    [p.scenes]
  );

  function handleBack() {
    if (
      collaborationOpened &&
      !window.confirm(
        "Leave the project? Download or apply any collaboration changes before leaving."
      )
    ) {
      return;
    }

    back();
  }

  return (
    <div
      className={
        "workspace " +
        (
          !sidebar
            ? "collapsed"
            : ""
        )
      }
    >
      <header className="workspace-header">

        <button
          className="icon-button"
          onClick={handleBack}
          title="Back to projects"
        >
          <ArrowLeft size={18} />
        </button>

        <span className="header-divider" />

        <button
          className="icon-button"

          onClick={() =>
            setSidebar(
              (previous) =>
                !previous
            )
          }

          title="Toggle sidebar"
        >
          <PanelLeft size={18} />
        </button>

        <div className="project-heading">

          <input
            aria-label="Project title"

            value={p.title}

            onChange={(event) =>
              update({
                ...p,

                title:
                  event.target.value,
              })
            }
          />

          <small>
            {p.kind}
            {" · "}
            {data.draft || "Draft 01"}
          </small>
          <small title={filePath || "Local recovery only. Click Save to choose a project file."}
            style={{display:"block",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",maxWidth:"100%"}}>
            {filePath || "No linked project file · Recovery storage"}
          </small>

        </div>

        <button
          className="icon-button to-workspace-settings-button"
          title="Application settings"
          aria-label="Application settings"
          onClick={onOpenSettings}
        >
          <Settings size={19} />
        </button>

        <span className="save-status" title={fileError || (savedAt ? "Last saved: " + new Date(savedAt).toLocaleString() : "Automatic local recovery")}>

          {saved
            ? <CheckCircle2 size={15} />
            : <AlertCircle size={15} />
          }

          {saved
            ? (filePath ? "All changes saved" : "Recovery saved")
            : (fileError ? "File not saved" : "Saving...")}

        </span>

        <button
          className="secondary"

          onClick={() =>
            selectTab("Collaboration")
          }
        >
          <Users size={16} />

          Collaborate
        </button>

        <button
          className="secondary"

          onClick={() =>
            selectTab("Version history")
          }
        >
          <History size={16} />

          History
        </button>

        <button className="secondary" onClick={onSave || (() => download(p))} title="Save (Ctrl+S)">Save</button>
        {onReveal && <button className="secondary" onClick={onReveal} title={filePath ? "Show project folder" : "Show recovery folder"}>Folder</button>}
        <button
          className="secondary"

          onClick={onSaveAs || (() => download(p))}
        >
          <Download size={16} />

          Save As
        </button>

        <button
          className="primary"

          onClick={() =>
            setShowExport(true)
          }
        >
          <FileOutput size={16} />

          Export
        </button>

      </header>

      <aside className="workspace-sidebar">

        <div className="nav-label">
          DEVELOPMENT
        </div>

        {modules.filter(([name]) =>
          name !== "Vertical series studio" ||
          [
            "Series",
            "Web series",
            "Instagram series",
          ].includes(p.kind)
        ).map(
          ([name, Icon]) => (
            <button
              key={name}

              className={
                "nav-item " +
                (
                  tab === name
                    ? "selected"
                    : ""
                )
              }

              onClick={() =>
                selectTab(name)
              }
            >
              <Icon size={17} />

              {name}
            </button>
          )
        )}

        <div className="scene-list-head">

          <span>
            SCENE OUTLINE{" "}

            <small>
              {p.scenes.length}
            </small>
          </span>

        </div>

        {p.scenes.map(
          (scene, index) => (
            <div key={scene.id}>

              <button
                className={
                  "scene-link " +
                  (
                    sid === scene.id
                      ? "current"
                      : ""
                  )
                }

                onClick={() =>
                  navigate(scene.id)
                }
              >
                <span>
                  {
                    String(index + 1)
                      .padStart(2, "0")
                  }
                </span>

                <div>
                  {
                    scene.heading ||
                    "Untitled scene"
                  }
                </div>
              </button>

              {scene.blocks
                .filter(
                  (block) =>
                    block.type === "Marker"
                )
                .map(
                  (block) => (
                    <button
                      className="outline-marker"

                      key={block.id}

                      onClick={() =>
                        navigate(block.id)
                      }
                    >
                      <Flag size={12} />

                      {
                        block.text ||
                        "Marker"
                      }
                    </button>
                  )
                )}

            </div>
          )
        )}

      </aside>

      <main className="workspace-main">

        <div
          className="editor-panel"

          style={{
            display:
              tab === "Screenplay"
                ? "flex"
                : "none",

            minWidth: 0,

            minHeight: 0,

            flex: 1,
          }}
        >
          <ScriptEditor
            key={
              `${p.id}-${editorRevision}`
            }

            scenes={p.scenes}

            characterNames={
              characterNames
            }

            onChange={(scenes) =>
              update({
                ...p,
                scenes,
              })
            }

            selected={navigationId}

            onSelect={setSid}

            focusRequest={focus}
          />
        </div>

        {tab === "Idea bank" && (
          <div style={moduleContainerStyle}>

            <IdeaBank
              key={p.id}

              value={
                p.notes?.[IDEA_BANK_KEY] ||
                ""
              }

              legacyNotes={
                p.notes?.["Idea bank"] ||
                ""
              }

              onChange={(value) =>
                updateNote(
                  IDEA_BANK_KEY,
                  value
                )
              }
            />

          </div>
        )}

        {tab === "Story & treatment" && (
          <div style={moduleContainerStyle}>

            <StoryDevelopment
              key={p.id}

              projectTitle={p.title}

              value={
                p.notes?.[STORY_KEY] ||
                ""
              }

              ideaBankValue={
                p.notes?.[IDEA_BANK_KEY] ||
                ""
              }

              legacyNotes={
                p.notes?.["Story & treatment"] ||
                ""
              }

              onChange={(value) =>
                updateNote(
                  STORY_KEY,
                  value
                )
              }
            />

          </div>
        )}

        {tab === "Characters" && (
          <div style={moduleContainerStyle}>

            <CharacterBible
              key={p.id}

              project={p}

              value={
                p.notes?.[CHARACTER_KEY] ||
                ""
              }

              onChange={(value) =>
                updateNote(
                  CHARACTER_KEY,
                  value
                )
              }
            />

          </div>
        )}

        {tab === "Vertical series studio" && (
          <div style={moduleContainerStyle}>

            <VerticalSeriesPlanner
              key={p.id}
              project={p}

              value={
                p.notes?.[VERTICAL_PLANNER_KEY] || ""
              }

              onChange={(value) =>
                updateNote(
                  VERTICAL_PLANNER_KEY,
                  value
                )
              }

              onNavigateScene={navigate}
            />

          </div>
        )}

        {tab === "Story architecture" && (
          <div style={moduleContainerStyle}>
            <StoryArchitecture
              key={p.id}
              project={p}
              value={
                p.notes?.[ARCHITECTURE_KEY] || ""
              }
              onChange={(value) =>
                updateNote(
                  ARCHITECTURE_KEY,
                  value
                )
              }
              onNavigateScene={navigate}
            />
          </div>
        )}

        {tab === "Beat sheet" && (
          <div style={moduleContainerStyle}>

            <BeatBoard
              key={p.id}

              project={p}

              value={
                p.notes?.[BEAT_BOARD_KEY] ||
                ""
              }

              onChange={(value) =>
                updateNote(
                  BEAT_BOARD_KEY,
                  value
                )
              }

              onNavigateScene={navigate}

              onCreateScene={
                createSceneFromBeat
              }
            />

          </div>
        )}

        {tab === "Title page" && (
          <TitlePage
            p={p}
            onChange={update}
          />
        )}

        {tab === "Director’s notes" && (
          <div style={moduleContainerStyle}>

            <DirectorNotebook
              key={p.id}

              project={p}

              value={
                p.notes?.[DIRECTOR_KEY] ||
                ""
              }

              legacyNotes={
                p.notes?.["Director’s notes"] ||
                ""
              }

              onChange={(value) =>
                updateNote(
                  DIRECTOR_KEY,
                  value
                )
              }

              onNavigateScene={navigate}
            />

          </div>
        )}

        {tab === "Production breakdown" && (
          <div style={moduleContainerStyle}>

            <ScriptBreakdown
              key={p.id}

              project={p}

              value={
                p.notes?.[BREAKDOWN_KEY] ||
                ""
              }

              onChange={(value) =>
                updateNote(
                  BREAKDOWN_KEY,
                  value
                )
              }

              onNavigateScene={navigate}
            />

          </div>
        )}

        
        {tab === "Co-writer review" && (
          <div style={moduleContainerStyle}>
            <CoWriterReview
              key={p.id}
              project={p}
              onApply={(reviewed) =>
                handleRestore(reviewed)
              }
            />
          </div>
        )}

        
        

        {tab === "Version history" && (
          <div style={moduleContainerStyle}>

            <DraftHistory
              key={p.id}

              project={p}

              onRestore={
                handleRestore
              }
            />

          </div>
        )}

        {collaborationOpened && (
          <div
            style={{
              ...moduleContainerStyle,

              display:
                tab === "Collaboration"
                  ? "flex"
                  : "none",
            }}
          >
            <Collaboration
              key={p.id}

              project={p}

              onApply={
                applyCollaboration
              }
            />
          </div>
        )}

      </main>

      <footer className="statusbar">

        <span>
          {p.scenes.length} scenes
        </span>

        <span>
          {wordCount} words
        </span>

        <span>
          {tab}
        </span>

        <span
          title={
            lastRecovery
              ? new Date(
                  lastRecovery
                ).toLocaleString("en-IN")

              : "Automatic recovery"
          }

          style={{
            display: "inline-flex",

            alignItems: "center",

            gap: 5,

            color:
              recoveryStatus === "error"
                ? "#dc9595"
                : undefined,
          }}
        >
          {recoveryStatus === "error"
            ? <AlertCircle size={12} />
            : <ShieldCheck size={12} />
          }

          {
            recoveryStatus === "saving"
              ? "Creating checkpoint..."

              : recoveryStatus === "error"
                ? "Recovery unavailable"

                : "Recovery enabled"
          }

        </span>

        <span>
          Unicode · Offline workspace
        </span>

      </footer>

      {showExport && (
        <ExportDialog
          project={p}

          onClose={() =>
            setShowExport(false)
          }
        />
      )}

      <article className="print-document">

        {data.include && (
          <Cover p={p} />
        )}

        {p.scenes.map(
          (scene, index) => (
            <section key={scene.id}>

              <h3>
                {index + 1}. {scene.heading}
              </h3>

              {scene.blocks
                .filter(
                  (block) =>
                    data.printMarkers ||
                    block.type !== "Marker"
                )
                .map(
                  (block) => (
                    <p
                      key={block.id}

                      className={
                        "script-text " +
                        block.type
                      }
                    >
                      {block.text}
                    </p>
                  )
                )}

            </section>
          )
        )}

      </article>

    </div>
  );
}