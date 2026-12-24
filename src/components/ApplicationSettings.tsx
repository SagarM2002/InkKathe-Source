import { useEffect, useState } from "react";
import { defaultProjectFolder, chooseDefaultProjectFolder, getRecoveryPath, showProjectFolder } from "../utils/linkedProjects";

import {
  Settings,
  Moon,
  PenLine,
  Languages,
  ShieldCheck,
  FileOutput,
  Keyboard,
  Info,
  X,
  RotateCcw,
  Check,
} from "lucide-react";

import {
  type ApplicationPreferences,
  loadApplicationPreferences,
  saveApplicationPreferences,
  defaultApplicationPreferences,
} from "../utils/applicationPreferences";

import {
  type EditorPreferences,
  loadEditorPreferences,
  saveEditorPreferences,
  defaultPreferences,
} from "../utils/editorPreferences";

const sections = [
  { id: "appearance", label: "Appearance", icon: Moon },
  { id: "writing", label: "Writing", icon: PenLine },
  { id: "language", label: "Language", icon: Languages },
  { id: "storage", label: "Storage & recovery", icon: ShieldCheck },
  { id: "export", label: "Export", icon: FileOutput },
  { id: "shortcuts", label: "Keyboard shortcuts", icon: Keyboard },
  { id: "about", label: "About", icon: Info },
];

const shortcuts = [
  ["Scene heading", "Ctrl + 1"],
  ["Action", "Ctrl + 2"],
  ["Character", "Ctrl + 3"],
  ["Dialogue", "Ctrl + 4"],
  ["Parenthetical", "Ctrl + 5"],
  ["Transition", "Ctrl + 6"],
  ["Marker", "Ctrl + 7"],
  ["Bold", "Ctrl + B"],
  ["Italic", "Ctrl + I"],
  ["Underline", "Ctrl + U"],
  ["Strikethrough", "Ctrl + Shift + X"],
  ["Clear formatting", "Ctrl + Shift + Space"],
  ["Undo", "Ctrl + Z"],
  ["Redo", "Ctrl + Y"],
  ["Dual dialogue", "Ctrl + Shift + D"],
  ["Find and replace", "Ctrl + H"],
];

interface Props {
  onClose: () => void;
}

export default function ApplicationSettings({
  onClose,
}: Props) {
  const [section, setSection] = useState("appearance");

  const [preferences, setPreferences] = useState(
    loadApplicationPreferences
  );

  const [writing, setWriting] = useState(
    loadEditorPreferences
  );

  const [message, setMessage] = useState("");
  const [folder, setFolder] = useState(defaultProjectFolder);
  const [recoveryPath, setRecoveryPath] = useState("Loading…");
  useEffect(() => { void getRecoveryPath().then(setRecoveryPath).catch(error => setRecoveryPath(String(error))); }, []);


  useEffect(() => {
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    }

    window.addEventListener("keydown", handleKey);

    return () => {
      window.removeEventListener("keydown", handleKey);
    };
  }, [onClose]);

  function update<K extends keyof ApplicationPreferences>(
    key: K,
    value: ApplicationPreferences[K]
  ) {
    setPreferences(previous => ({
      ...previous,
      [key]: value,
    }));

    setMessage("");
  }

  function updateWriting<K extends keyof EditorPreferences>(
    key: K,
    value: EditorPreferences[K]
  ) {
    setWriting(previous => ({
      ...previous,
      [key]: value,
    }));

    setMessage("");
  }

  function apply() {
    try {
      saveApplicationPreferences(preferences);
      saveEditorPreferences(writing);

      window.dispatchEvent(
        new Event("take-one-writing-preferences-changed")
      );

      setMessage("Preferences saved successfully.");
    } catch {
      setMessage(
        "Could not save preferences. Check local storage."
      );
    }
  }

  function restore() {
    if (!window.confirm(
      "Restore all application and writing preferences?"
    )) return;

    setPreferences({
      ...defaultApplicationPreferences,
    });

    setWriting({
      ...defaultPreferences,
    });

    setMessage("Defaults restored. Click Apply to save.");
  }

  return (
    <div className="to-app-settings-overlay">

      <section
        className="to-app-settings"
        role="dialog"
        aria-modal="true"
        aria-label="Application settings"
      >
        <header className="to-app-settings-header">
          <div className="to-settings-heading">
            <Settings size={22} />

            <div>
              <h2>Settings</h2>
              <p>Make InkKathe yours.</p>
            </div>
          </div>

          <button
            className="icon-button"
            title="Close settings"
            onClick={onClose}
          >
            <X size={20} />
          </button>
        </header>

        <div className="to-app-settings-layout">

          <aside className="to-settings-navigation">
            <small>PREFERENCES</small>

            {sections.map(item => {
              const Icon = item.icon;

              return (
                <button
                  key={item.id}
                  className={
                    "to-settings-nav " +
                    (section === item.id ? "active" : "")
                  }
                  onClick={() => setSection(item.id)}
                >
                  <Icon size={17} />
                  {item.label}
                </button>
              );
            })}
          </aside>

          <main className="to-settings-content">

            {section === "appearance" && (
              <>
                <h2>Appearance</h2>

                <p className="to-settings-description">
                  Choose the appearance of your writing studio.
                </p>

                <h3>Application theme</h3>

                <div className="to-theme-grid">
                  {(
                    ["dark", "light", "system"] as const
                  ).map(theme => (
                    <button
                      key={theme}
                      className={
                        "to-theme-card " +
                        (preferences.theme === theme
                          ? "selected"
                          : "")
                      }
                      aria-pressed={
                        preferences.theme === theme
                      }
                      onClick={() => update("theme", theme)}
                    >
                      <div className={
                        "to-theme-sample " + theme
                      }>
                        <div className="sample-sidebar" />
                        <div className="sample-page">
                          <i />
                          <i />
                          <i />
                          <i />
                        </div>
                      </div>

                      <span>
                        {theme === "dark"
                          ? "Dark"
                          : theme === "light"
                            ? "Light"
                            : "System"}

                        {preferences.theme === theme && (
                          <Check size={15} />
                        )}
                      </span>
                    </button>
                  ))}
                </div>

                <div className="to-settings-note">
                  Screenplay pages remain white for
                  readable, print-oriented formatting.
                </div>
              </>
            )}

            {section === "writing" && (
              <>
                <h2>Writing preferences</h2>

                <p className="to-settings-description">
                  Shared screenplay formatting preferences.
                </p>

                <h3>Page and typography</h3>

                <label className="to-setting-row">
                  <div>
                    <strong>Paper size</strong>
                    <small>Default screenplay page format</small>
                  </div>

                  <select
                    value={writing.paperSize}
                    onChange={e => updateWriting(
                      "paperSize",
                      e.target.value as EditorPreferences["paperSize"]
                    )}
                  >
                    <option value="A4">A4</option>
                    <option value="Letter">US Letter</option>
                  </select>
                </label>

                <label className="to-setting-row">
                  <div>
                    <strong>Screenplay font</strong>
                    <small>Supports Kannada and English</small>
                  </div>

                  <select
                    value={writing.fontFamily}
                    onChange={e => updateWriting(
                      "fontFamily",
                      e.target.value as EditorPreferences["fontFamily"]
                    )}
                  >
                    <option>Courier Prime</option>
                    <option>Noto Sans Kannada</option>
                  </select>
                </label>

                <label className="to-setting-row">
                  <div>
                    <strong>Font size</strong>
                    <small>Screenplay text size</small>
                  </div>

                  <select
                    value={writing.fontSize}
                    onChange={e => updateWriting(
                      "fontSize",
                      Number(e.target.value)
                    )}
                  >
                    {[10,11,12,13,14,15,16].map(size => (
                      <option key={size} value={size}>
                        {size} pt
                      </option>
                    ))}
                  </select>
                </label>

                <label className="to-setting-row">
                  <div>
                    <strong>Editor zoom</strong>
                    <small>Screen magnification only</small>
                  </div>

                  <select
                    value={writing.zoom}
                    onChange={e => updateWriting(
                      "zoom",
                      Number(e.target.value)
                    )}
                  >
                    {[50,60,70,75,80,90,100,110,120,125,130,140,150].map(zoom => (
                      <option key={zoom} value={zoom}>
                        {zoom}%
                      </option>
                    ))}
                  </select>
                </label>

                <h3>Screenplay formatting</h3>

                {(
                  [
                    ["boldHeadings", "Bold scene headings"],
                    ["underlineHeadings", "Underline scene headings"],
                    ["sceneNumbers", "Show scene numbers"],
                    ["pageNumbers", "Show page numbers"],
                  ] as const
                ).map(([key, label]) => (
                  <label className="to-setting-row" key={key}>
                    <strong>{label}</strong>

                    <input
                      type="checkbox"
                      checked={writing[key]}
                      onChange={e => updateWriting(
                        key,
                        e.target.checked
                      )}
                    />
                  </label>
                ))}
              </>
            )}

            {section === "language" && (
              <>
                <h2>Language</h2>

                <p className="to-settings-description">
                  Write in your preferred language.
                </p>

                <label className="to-setting-row">
                  <div>
                    <strong>Writing language</strong>
                    <small>Primary language assigned to the editor</small>
                  </div>

                  <select
                    value={preferences.writingLanguage}
                    onChange={e => update(
                      "writingLanguage",
                      e.target.value as ApplicationPreferences["writingLanguage"]
                    )}
                  >
                    <option value="en-IN">English (India)</option>
                    <option value="kn-IN">Kannada - ಕನ್ನಡ</option>
                    <option value="hi-IN">Hindi - हिन्दी</option>
                    <option value="ta-IN">Tamil - தமிழ்</option>
                    <option value="te-IN">Telugu - తెలుగు</option>
                    <option value="ml-IN">Malayalam - മലയാളം</option>
                  </select>
                </label>

                <div className="to-language-sample">
                  <small>UNICODE LANGUAGE SUPPORT</small>

                  <p>Every story begins with an idea.</p>

                  <p lang="kn">
                    ಪ್ರತಿಯೊಂದು ಕಥೆಯೂ ಒಂದು ಆಲೋಚನೆಯಿಂದ ಆರಂಭವಾಗುತ್ತದೆ.
                  </p>
                </div>

                <div className="to-settings-note">
                  All six languages can be mixed in one screenplay. Select the phonetic input language in the editor to convert Roman typing. Choose English or turn conversion off for Kanglish, Tanglish, Telugu-English, Manglish or Hinglish.
                </div>
              </>
            )}

            {section === "storage" && (
              <>
                <h2>Storage & recovery</h2>

                <p className="to-settings-description">
                  Keep your screenplay safe.
                </p>

                <div className="to-storage-card">
                  <ShieldCheck size={30} />

                  <div>
                    <strong>Local-first storage</strong>
                    <p>Projects are saved on this device.</p>
                  </div>

                  <span className="to-enabled">ACTIVE</span>
                </div>

                <label className="to-setting-row">
                  <div>
                    <strong>Automatic saving</strong>
                    <small>Changes are saved automatically.</small>
                  </div>

                  <span className="to-enabled">ENABLED</span>
                </label>

                <label className="to-setting-row">
                  <div>
                    <strong>Draft recovery</strong>
                    <small>Existing project recovery system</small>
                  </div>

                  <span>Built in</span>
                </label>

                <div className="to-settings-note">
                  Save chooses a portable .inkkathe file for existing projects. Save As chooses a fresh location. Linked files update automatically; recovery snapshots stay separate. Keep independent backups.
                </div>
                <div className="to-setting-row">
                  <div><strong>Default project folder</strong><small style={{overflowWrap:"anywhere"}}>{folder || "Documents / InkKathe / Projects"}</small></div>
                  <button className="secondary" onClick={() => void chooseDefaultProjectFolder().then(setFolder).catch(error => setMessage(String(error)))}>Browse</button>
                </div>
                <div className="to-setting-row">
                  <div><strong>Recovery folder</strong><small style={{overflowWrap:"anywhere"}}>{recoveryPath}</small></div>
                  <button className="secondary" onClick={() => void showProjectFolder().catch(error => setMessage(String(error)))}>Open folder</button>
                </div>
              </>
            )}

            {section === "export" && (
              <>
                <h2>Export preferences</h2>

                <p className="to-settings-description">
                  Default options for new export sessions.
                </p>

                <label className="to-setting-row">
                  <div>
                    <strong>Include title page</strong>
                    <small>Default export behaviour</small>
                  </div>

                  <select
                    value={preferences.exportTitlePage}
                    onChange={e => update(
                      "exportTitlePage",
                      e.target.value as ApplicationPreferences["exportTitlePage"]
                    )}
                  >
                    <option value="project">
                      Use project settings
                    </option>
                    <option value="yes">Always include</option>
                    <option value="no">Always exclude</option>
                  </select>
                </label>

                <label className="to-setting-row">
                  <div>
                    <strong>Include markers</strong>
                    <small>Include internal screenplay markers</small>
                  </div>

                  <select
                    value={preferences.exportMarkers}
                    onChange={e => update(
                      "exportMarkers",
                      e.target.value as ApplicationPreferences["exportMarkers"]
                    )}
                  >
                    <option value="project">
                      Use project settings
                    </option>
                    <option value="yes">Include</option>
                    <option value="no">Exclude</option>
                  </select>
                </label>

                <label className="to-setting-row">
                  <div>
                    <strong>Default watermark</strong>
                    <small>Optional text for draft exports</small>
                  </div>

                  <input
                    type="text"
                    maxLength={100}
                    value={preferences.watermark}
                    placeholder="CONFIDENTIAL"
                    onChange={e => update(
                      "watermark",
                      e.target.value
                    )}
                  />
                </label>

                <div className="to-settings-note">
                  You can override these defaults in the
                  export dialog before exporting a screenplay.
                </div>
              </>
            )}

            {section === "shortcuts" && (
              <>
                <h2>Keyboard shortcuts</h2>

                <p className="to-settings-description">
                  Write without repeatedly using the toolbar.
                </p>

                <div className="to-shortcut-list">
                  {shortcuts.map(([label, shortcut]) => (
                    <div
                      className="to-setting-row"
                      key={label}
                    >
                      <span>{label}</span>
                      <kbd>{shortcut}</kbd>
                    </div>
                  ))}
                </div>
              </>
            )}

            {section === "about" && (
              <>
                <div className="to-about-brand">
                  <div className="to-about-icon">T1</div>

                  <h1>InkKathe</h1>

                  <p>Writing Studio</p>

                  <span>Version 1.2.1</span>
                </div>

                <div className="to-about-info">
                  <h3>From idea to final screenplay.</h3>

                  <p>
                    A local-first writing studio for
                    filmmakers and screenwriters.
                  </p>

                  <div className="to-setting-row">
                    <span>Application</span>
                    <strong>InkKathe</strong>
                  </div>

                  <div className="to-setting-row">
                    <span>Creator</span>
                    <strong>Sagar Manjunatha</strong>
                  </div>

                  <div className="to-setting-row">
                    <span>Writing system</span>
                    <strong>Unicode</strong>
                  </div>

                  <div className="to-setting-row">
                    <span>Subscription</span>
                    <strong>Not required</strong>
                  </div>
                </div>
              </>
            )}
          </main>
        </div>

        <footer className="to-settings-footer">
          <button
            className="secondary"
            onClick={restore}
          >
            <RotateCcw size={15} />
            Restore defaults
          </button>

          <span
            className="to-settings-message"
            role="status"
          >
            {message}
          </span>

          <button
            className="secondary"
            onClick={onClose}
          >
            Close
          </button>

          <button
            className="primary"
            onClick={apply}
          >
            Apply
          </button>
        </footer>
      </section>
    </div>
  );
}
