import type {
  EditorPreferences,
  PaperSize,
  ScriptFont,
} from "../utils/editorPreferences";

import {
  defaultPreferences,
} from "../utils/editorPreferences";

interface Props {
  preferences: EditorPreferences;
  onChange: (value: EditorPreferences) => void;
  onClose: () => void;
}

export default function EditorSettings({
  preferences,
  onChange,
  onClose,
}: Props) {
  function update<K extends keyof EditorPreferences>(
    key: K,
    value: EditorPreferences[K]
  ) {
    onChange({
      ...preferences,
      [key]: value,
    });
  }

  return (
    <div className="editor-settings-overlay">
      <section
        className="editor-settings-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Screenplay preferences"
      >
        <header className="editor-settings-header">
          <div>
            <h2>Screenplay Preferences</h2>
            <p>Customize your writing environment.</p>
          </div>

          <button onClick={onClose}>✕</button>
        </header>

        <div className="editor-settings-body">
          <h3>PAGE LAYOUT</h3>

          <label className="settings-row">
            Paper size

            <select
              value={preferences.paperSize}
              onChange={(e) =>
                update(
                  "paperSize",
                  e.target.value as PaperSize
                )
              }
            >
              <option value="A4">A4</option>
              <option value="Letter">US Letter</option>
            </select>
          </label>

          <label className="settings-row">
            Font family

            <select
              value={preferences.fontFamily}
              onChange={(e) =>
                update(
                  "fontFamily",
                  e.target.value as ScriptFont
                )
              }
            >
              <option value="Courier Prime">
                Courier Prime
              </option>

              <option value="Noto Sans Kannada">
                Noto Sans Kannada
              </option>
            </select>
          </label>

          <label className="settings-row">
            Font size

            <select
              value={preferences.fontSize}
              onChange={(e) =>
                update(
                  "fontSize",
                  Number(e.target.value)
                )
              }
            >
              {[10, 11, 12, 13, 14, 15, 16].map(
                (size) => (
                  <option key={size} value={size}>
                    {size} pt
                  </option>
                )
              )}
            </select>
          </label>

          <h3>SCENE FORMATTING</h3>

          {(
            [
              ["boldHeadings", "Bold scene headings"],
              ["underlineHeadings", "Underline scene headings"],
              ["sceneNumbers", "Show scene numbers"],
              ["pageNumbers", "Show page numbers in preview"],
            ] as const
          ).map(([key, label]) => (
            <label className="settings-row" key={key}>
              {label}

              <input
                type="checkbox"
                checked={preferences[key]}
                onChange={(e) =>
                  update(key, e.target.checked)
                }
              />
            </label>
          ))}
        </div>

        <footer className="editor-settings-footer">
          <button
            onClick={() =>
              onChange({ ...defaultPreferences })
            }
          >
            Restore defaults
          </button>

          <button
            className="settings-done-button"
            onClick={onClose}
          >
            Done
          </button>
        </footer>
      </section>
    </div>
  );
}