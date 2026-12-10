
import { useState } from "react";
import type { Scene } from "../model";

interface Props {
  scenes: Scene[];
  selected?: string;
  onSelect: (id: string) => void;
  onReorder: (scenes: Scene[]) => void;
  onClose: () => void;
}

export default function SceneManager({
  scenes,
  selected,
  onSelect,
  onReorder,
  onClose,
}: Props) {
  const [query, setQuery] = useState("");
  const [draggedId, setDraggedId] =
    useState<string | null>(null);

  const [dropTarget, setDropTarget] =
    useState<string | null>(null);

  function moveScene(id: string, direction: number) {
    const index = scenes.findIndex(
      (scene) => scene.id === id
    );

    const target = index + direction;

    if (
      index < 0 ||
      target < 0 ||
      target >= scenes.length
    ) {
      return;
    }

    const updated = [...scenes];

    const [scene] = updated.splice(index, 1);

    updated.splice(target, 0, scene);

    onReorder(updated);
  }

  function dropScene(targetId: string) {
    if (!draggedId || draggedId === targetId) {
      setDraggedId(null);
      setDropTarget(null);
      return;
    }

    const sourceIndex = scenes.findIndex(
      (scene) => scene.id === draggedId
    );

    const targetIndex = scenes.findIndex(
      (scene) => scene.id === targetId
    );

    if (sourceIndex < 0 || targetIndex < 0) {
      return;
    }

    const updated = [...scenes];

    const [scene] = updated.splice(
      sourceIndex,
      1
    );

    updated.splice(targetIndex, 0, scene);

    onReorder(updated);

    setDraggedId(null);
    setDropTarget(null);
  }

  const filteredScenes = scenes.filter(
    (scene) =>
      scene.heading
        .toLowerCase()
        .includes(query.toLowerCase())
  );

  return (
    <div className="to-modal-overlay">
      <section className="to-scene-manager">
        <header className="to-modal-header">
          <div>
            <h2>Scene Navigator</h2>

            <p>
              Organize and navigate your screenplay.
            </p>
          </div>

          <button
            className="to-close"
            onClick={onClose}
          >
            ✕
          </button>
        </header>

        <div className="to-scene-search">
          <input
            autoFocus
            value={query}
            placeholder="Search scene headings..."
            onChange={(event) =>
              setQuery(event.target.value)
            }
          />

          <span>{scenes.length} scenes</span>
        </div>

        <div className="to-scene-list">
          {filteredScenes.map((scene) => {
            const index = scenes.findIndex(
              (item) => item.id === scene.id
            );

            const words = scene.blocks
              .map((block) => block.text)
              .join(" ")
              .trim()
              .split(/\s+/u)
              .filter(Boolean).length;

            const characters = Array.from(
              new Set(
                scene.blocks
                  .filter(
                    (block) =>
                      block.type === "Character"
                  )
                  .map(
                    (block) =>
                      block.text.trim()
                  )
                  .filter(Boolean)
              )
            );

            const dialogueCount =
              scene.blocks.filter(
                (block) =>
                  block.type === "Dialogue"
              ).length;

            return (
              <article
                key={scene.id}
                draggable
                className={[
                  "to-scene-card",
                  selected === scene.id
                    ? "selected"
                    : "",
                  dropTarget === scene.id
                    ? "drop-target"
                    : "",
                  draggedId === scene.id
                    ? "dragging"
                    : "",
                ].join(" ")}
                onDragStart={(event) => {
                  setDraggedId(scene.id);

                  event.dataTransfer.effectAllowed =
                    "move";

                  event.dataTransfer.setData(
                    "text/plain",
                    scene.id
                  );
                }}
                onDragOver={(event) => {
                  event.preventDefault();

                  setDropTarget(scene.id);
                }}
                onDrop={(event) => {
                  event.preventDefault();

                  dropScene(scene.id);
                }}
                onDragEnd={() => {
                  setDraggedId(null);
                  setDropTarget(null);
                }}
              >
                <div className="to-drag-handle">
                  ⠿
                </div>

                <div className="to-scene-number">
                  {String(index + 1).padStart(
                    2,
                    "0"
                  )}
                </div>

                <button
                  className="to-scene-information"
                  onClick={() => {
                    onSelect(scene.id);
                    onClose();
                  }}
                >
                  <strong>
                    {scene.heading ||
                      "Untitled scene"}
                  </strong>

                  <div className="to-scene-meta">
                    {words} words
                    {" · "}
                    {dialogueCount} dialogues
                  </div>

                  {characters.length > 0 && (
                    <div className="to-scene-characters">
                      {characters
                        .slice(0, 5)
                        .join(", ")}
                    </div>
                  )}
                </button>

                <div className="to-scene-actions">
                  <button
                    title="Move scene up"
                    disabled={index === 0}
                    onClick={() =>
                      moveScene(scene.id, -1)
                    }
                  >
                    ↑
                  </button>

                  <button
                    title="Move scene down"
                    disabled={
                      index === scenes.length - 1
                    }
                    onClick={() =>
                      moveScene(scene.id, 1)
                    }
                  >
                    ↓
                  </button>
                </div>
              </article>
            );
          })}

          {filteredScenes.length === 0 && (
            <div className="to-empty-state">
              No matching scenes.
            </div>
          )}
        </div>

        <footer className="to-modal-footer">
          <span>
            Drag scenes to change their order.
          </span>

          <button onClick={onClose}>
            Done
          </button>
        </footer>
      </section>
    </div>
  );
}