import { useState } from "react";

import {
  Radio,
  Users,
} from "lucide-react";

import {
  type Project,
} from "../model";

import SceneCollaboration from "./SceneCollaboration";

import LiveCollaboration from "./LiveCollaboration";

import "../styles/collaborationMode.css";

interface Props {
  project: Project;
  onApply: (project: Project) => void;
}

type Mode =
  | "live"
  | "scene";

export default function Collaboration({
  project,
  onApply,
}: Props) {
  const [mode, setMode] =
    useState<Mode>("live");

  const [sceneOpened, setSceneOpened] =
    useState(false);

  function selectMode(value: Mode) {
    if (value === "scene") {
      setSceneOpened(true);
    }

    setMode(value);
  }

  return (
    <div className="collab-mode-root">
      <div className="collab-mode-toolbar">
        <button
          className={
            "collab-mode-button " +
            (
              mode === "live"
                ? "active"
                : ""
            )
          }
          onClick={() =>
            selectMode("live")
          }
        >
          <Radio size={16} />

          Live writing
        </button>

        <button
          className={
            "collab-mode-button " +
            (
              mode === "scene"
                ? "active"
                : ""
            )
          }
          onClick={() =>
            selectMode("scene")
          }
        >
          <Users size={16} />

          Scene collaboration
        </button>

        <span className="collab-mode-caption">
          WRITERS' ROOM
        </span>
      </div>

      <div
        className="collab-mode-content"
        style={{
          display:
            mode === "live"
              ? "flex"
              : "none",
        }}
      >
        <LiveCollaboration
          project={project}
          onApply={onApply}
        />
      </div>

      {sceneOpened && (
        <div
          className="collab-mode-content"
          style={{
            display:
              mode === "scene"
                ? "flex"
                : "none",
          }}
        >
          <SceneCollaboration
            project={project}
            onApply={onApply}
          />
        </div>
      )}
    </div>
  );
}