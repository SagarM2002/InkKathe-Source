import {
  useState,
  useEffect,
} from "react";

import {
  X,
  FileText,
  FileCode,
  FileOutput,
  Download,
  Printer,
  Archive,
  Languages,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";

import type { Project } from "../model";

import {
  defaultExportOptions,
  exportScreenplay,
} from "../utils/exportScreenplay";

import type {
  ExportOptions,
  ExportFormat,
} from "../utils/exportScreenplay";

import "../styles/exportDialog.css";

interface Props {
  project: Project;
  onClose: () => void;
}

const formats = [
  {
    id: "pdf",
    label: "PDF",
    description: "Final screenplay",
    Icon: Printer,
  },
  {
    id: "docx",
    label: "Word",
    description: "Editable DOCX",
    Icon: FileText,
  },
  {
    id: "fountain",
    label: "Fountain",
    description: "Screenplay interchange",
    Icon: FileCode,
  },
  {
    id: "txt",
    label: "Plain text",
    description: "Unicode text file",
    Icon: FileOutput,
  },
  {
    id: "fdx",
    label: "Final Draft",
    description: "Editable .fdx",
    Icon: FileCode,
  },
  {
    id: "osf",
    label: "Open Screenplay",
    description: "Open XML format",
    Icon: FileCode,
  },
  {
    id: "spmd",
    label: "Screenplay Markdown",
    description: "Fountain-compatible .spmd",
    Icon: FileCode,
  },
  {
    id: "rtf",
    label: "Rich Text",
    description: "Editable .rtf",
    Icon: FileText,
  },
  {
    id: "html",
    label: "HTML",
    description: "Offline web document",
    Icon: FileCode,
  },
  {
    id: "takeone",
    label: "InkKathe (.inkkathe)",
    description: "Complete editable InkKathe project",
    Icon: Archive,
  },
] as const;

const fontOptions = [
  "Courier New",
  "Courier Prime",
  "Consolas",
  "Noto Sans Kannada",
  "Noto Serif Kannada",
  "Tunga",
];

const kannadaFonts = [
  "Noto Sans Kannada",
  "Noto Serif Kannada",
  "Tunga",
  "Nirmala UI",
];

export default function ExportDialog({
  project,
  onClose,
}: Props) {
  const [format, setFormat] =
    useState<ExportFormat>("pdf");

  const [options, setOptions] =
    useState<ExportOptions>(
      () => defaultExportOptions(project)
    );

  const [busy, setBusy] =
    useState(false);

  const [error, setError] =
    useState("");

  const [success, setSuccess] =
    useState("");

  useEffect(() => {
    function handleEscape(
      event: KeyboardEvent
    ) {
      if (
        event.key === "Escape" &&
        !busy
      ) {
        onClose();
      }
    }

    window.addEventListener(
      "keydown",
      handleEscape
    );

    return () =>
      window.removeEventListener(
        "keydown",
        handleEscape
      );
  }, [busy, onClose]);

  function update<K extends keyof ExportOptions>(
    key: K,
    value: ExportOptions[K]
  ) {
    setOptions((previous) => ({
      ...previous,
      [key]: value,
    }));

    setSuccess("");
    setError("");
  }


  async function handleExport() {
    if (busy) return;

    setBusy(true);
    setError("");
    setSuccess("");

    try {
      const completed =
        await exportScreenplay(
          project,
          format,
          options
        );

      if (!completed) {
        return;
      }

      if (format === "pdf") {
        setSuccess(
          "Print interface requested. " +
          "Select Save as PDF or Microsoft Print to PDF, " +
          "then choose your destination."
        );

      } else {
        setSuccess(
          "Export completed successfully."
        );
      }

    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : String(error)
      );

    } finally {
      setBusy(false);
    }
  }

  const isDocument =
    format === "pdf" ||
    format === "docx" ||
    format === "html" ||
    format === "rtf";

  const isBackup =
    format === "takeone";

  const kannadaDetected =
    /[\u0C80-\u0CFF]/u.test(
      [
        project.title,

        ...project.scenes.flatMap(
          (scene) => [
            scene.heading,

            ...scene.blocks.map(
              (block) => block.text
            ),
          ]
        ),
      ].join(" ")
    );

  const words = project.scenes
    .flatMap((scene) => [
      scene.heading,

      ...scene.blocks
        .filter(
          (block) =>
            options.includeMarkers ||
            block.type !== "Marker"
        )
        .map((block) => block.text),
    ])
    .join(" ")
    .trim()
    .split(/\s+/u)
    .filter(Boolean).length;

  return (
    <div
      className="export-overlay"
      onMouseDown={(event) => {
        if (
          event.target === event.currentTarget &&
          !busy
        ) {
          onClose();
        }
      }}
    >
      <section
        className="export-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="export-title"
      >
        <header className="export-header">
          <div className="export-header-icon">
            <FileOutput size={24} />
          </div>

          <div className="export-heading">
            <span className="export-eyebrow">
              INKKATHE / DELIVERY
            </span>

            <h2 id="export-title">
              Export screenplay
            </h2>
          </div>

          <button
            className="export-close"
            disabled={busy}
            onClick={onClose}
            title="Close export window"
          >
            <X size={20} />
          </button>
        </header>

        <div className="export-project">
          <div>
            <strong>
              {project.title || "Untitled"}
            </strong>

            <small>
              {project.kind}
              {" · "}
              {project.scenes.length} scenes
              {" · "}
              {words} words
            </small>
          </div>

          <span className="export-local-badge">
            Local export
          </span>
        </div>

        <div className="export-body">
          <div className="export-section">
            <div className="export-section-title">
              FILE FORMAT
            </div>

            <div className="export-formats">
              {formats.map(
                ({
                  id,
                  label,
                  description,
                  Icon,
                }) => (
                  <button
                    key={id}
                    disabled={busy}

                    className={
                      "export-format " +
                      (
                        format === id
                          ? "active"
                          : ""
                      )
                    }

                    aria-pressed={
                      format === id
                    }

                    onClick={() => {
                      setFormat(id);
                      setSuccess("");
                      setError("");
                    }}
                  >
                    <Icon size={23} />

                    <strong>{label}</strong>

                    <small>
                      {description}
                    </small>
                  </button>
                )
              )}
            </div>
          </div>

          {isDocument && (
            <div className="export-section">
              <div className="export-section-title">
                DOCUMENT SETTINGS
              </div>

              <div className="export-fields">
                <label>
                  Paper size

                  <select
                    disabled={busy}
                    value={options.paperSize}

                    onChange={(event) =>
                      update(
                        "paperSize",
                        event.target.value as
                          | "A4"
                          | "Letter"
                      )
                    }
                  >
                    <option value="A4">
                      A4
                    </option>

                    <option value="Letter">
                      US Letter
                    </option>
                  </select>
                </label>

                <label>
                  Font size

                  <select
                    disabled={busy}
                    value={options.fontSize}

                    onChange={(event) =>
                      update(
                        "fontSize",
                        Number(event.target.value)
                      )
                    }
                  >
                    {[10, 11, 12, 13, 14, 16, 18]
                      .map((size) => (
                        <option
                          key={size}
                          value={size}
                        >
                          {size} pt
                        </option>
                      ))}
                  </select>
                </label>

                <label>
                  Screenplay font

                  <select
                    disabled={busy}
                    value={options.fontFamily}

                    onChange={(event) =>
                      update(
                        "fontFamily",
                        event.target.value
                      )
                    }
                  >
                    {fontOptions.map(
                      (font) => (
                        <option key={font}>
                          {font}
                        </option>
                      )
                    )}
                  </select>
                </label>

                <label>
                  Kannada font

                  <select
                    disabled={busy}
                    value={options.kannadaFont}

                    onChange={(event) =>
                      update(
                        "kannadaFont",
                        event.target.value
                      )
                    }
                  >
                    {kannadaFonts.map(
                      (font) => (
                        <option key={font}>
                          {font}
                        </option>
                      )
                    )}
                  </select>
                </label>
              </div>
            </div>
          )}

          {!isBackup && (
            <div className="export-section">
              <div className="export-section-title">
                INCLUDE IN EXPORT
              </div>

              <div className="export-checkboxes">
                <label>
                  <input
                    type="checkbox"
                    disabled={busy}

                    checked={
                      options.includeTitlePage
                    }

                    onChange={(event) =>
                      update(
                        "includeTitlePage",
                        event.target.checked
                      )
                    }
                  />

                  Include title page
                </label>

                <label>
                  <input
                    type="checkbox"
                    disabled={busy}

                    checked={
                      options.sceneNumbers
                    }

                    onChange={(event) =>
                      update(
                        "sceneNumbers",
                        event.target.checked
                      )
                    }
                  />

                  Scene numbers
                </label>

                <label>
                  <input
                    type="checkbox"
                    disabled={busy}

                    checked={
                      options.includeMarkers
                    }

                    onChange={(event) =>
                      update(
                        "includeMarkers",
                        event.target.checked
                      )
                    }
                  />

                  Narrative markers
                </label>

                {isDocument && (
                  <>
                    <label>
                      <input
                        type="checkbox"
                        disabled={busy}

                        checked={
                          options.pageNumbers
                        }

                        onChange={(event) =>
                          update(
                            "pageNumbers",
                            event.target.checked
                          )
                        }
                      />

                      Page numbers
                    </label>

                    <label>
                      <input
                        type="checkbox"
                        disabled={busy}

                        checked={
                          options.boldHeadings
                        }

                        onChange={(event) =>
                          update(
                            "boldHeadings",
                            event.target.checked
                          )
                        }
                      />

                      Bold scene headings
                    </label>

                    <label>
                      <input
                        type="checkbox"
                        disabled={busy}

                        checked={
                          options.underlineHeadings
                        }

                        onChange={(event) =>
                          update(
                            "underlineHeadings",
                            event.target.checked
                          )
                        }
                      />

                      Underline headings
                    </label>
                  </>
                )}
              </div>
            </div>
          )}

          {format === "pdf" && (
            <div className="export-section">
              <div className="export-section-title">
                SCRIPT PROTECTION
              </div>

              <label className="export-watermark">
                Optional watermark

                <input
                  disabled={busy}

                  value={
                    options.watermark
                  }

                  maxLength={80}

                  placeholder="CONFIDENTIAL / REVIEW COPY"

                  onChange={(event) =>
                    update(
                      "watermark",
                      event.target.value
                    )
                  }
                />
              </label>

              <small className="export-help">
                A visible watermark identifies the copy.
                It does not prevent copying or sharing.
              </small>
            </div>
          )}

          {isDocument && (
            <div className="export-language-note">
              <Languages size={22} />

              <div>
                <strong>
                  {kannadaDetected
                    ? "Kannada text detected"
                    : "Unicode export enabled"}
                </strong>

                <p>
                  {kannadaDetected
                    ? "Use an installed Kannada font for correct rendering."
                    : "Supports multilingual screenplay content."}
                </p>

                {format === "docx" && (
                  <small>
                    The receiving computer should also
                    have the selected font installed.
                  </small>
                )}
              </div>
            </div>
          )}

          {(
            format === "fdx" ||
            format === "osf" ||
            format === "fountain" ||
            format === "spmd" ||
            format === "rtf" ||
            format === "txt"
          ) && (
            <div className="export-language-note">
              <AlertCircle size={22} />

              <div>
                <strong>
                  Screenplay compatibility
                </strong>

                <p>
                  This export is intended for use in
                  other writing applications.
                  Review the imported formatting
                  in the destination software.
                </p>

                <small>
                  Advanced project metadata,
                  exact pagination, revision history
                  and dual-dialogue layout may not
                  transfer completely. Keep an
                  InkKathe backup of your project.
                </small>
              </div>
            </div>
          )}

          {isBackup && (
            <div className="export-language-note">
              <Archive size={22} />

              <div>
                <strong>
                  Complete project backup
                </strong>

                <p>
                  Includes your screenplay, ideas,
                  characters, beats, title page,
                  director's notes and project metadata.
                </p>
              </div>
            </div>
          )}

          {error && (
            <div className="export-feedback error">
              <AlertCircle size={18} />

              {error}
            </div>
          )}

          {success && (
            <div className="export-feedback success">
              <CheckCircle2 size={18} />

              {success}
            </div>
          )}
        </div>

        <footer className="export-footer">
          <small>
            No internet connection required.
          </small>

          <button
            className="export-cancel"
            disabled={busy}
            onClick={onClose}
          >
            Cancel
          </button>

          <button
            className="export-confirm"
            disabled={busy}
            onClick={handleExport}
          >
            <Download size={17} />

            {busy
              ? "Preparing..."
              : `Export ${
                  format === "takeone"
                    ? "Project"
                    : format === "osf"
                      ? "XML"
                      : format.toUpperCase()
                }`}
          </button>
        </footer>
      </section>
    </div>
  );
}