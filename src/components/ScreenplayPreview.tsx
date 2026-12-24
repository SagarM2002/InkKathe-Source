
import {
  useEffect,
  useRef,
  useState,
} from "react";

import type { CSSProperties } from "react";
import type {
  Scene,
} from "../model";

import {
  richTextStyle,
} from "../utils/richText";

import type {
  EditorPreferences,
} from "../utils/editorPreferences";

import {
  paperDimensions,
} from "../utils/editorPreferences";





import {
  paginateScreenplay,
  previewRuns,
  dualGridStyle,
  dualLineStyle,

  type PreviewLine,
} from "../utils/paginationEngine";

interface Props {
  scenes: Scene[];
  preferences: EditorPreferences;
  onClose: () => void;

  onNavigate?: (
    sourceId: string,

    offset: number
  ) => void;
}

function PreviewText({
  line,
  preferences,
}: {
  line: PreviewLine;
  preferences: EditorPreferences;
}) {
  if (line.dual) {
    return (
      <span style={dualGridStyle}>
        {[
          line.dual.left,
          line.dual.right,
        ].map((column, index) => (
          <span key={index}>
            {column.map((child) => (
              <span
                key={child.id}
                style={dualLineStyle(child.kind)}
              >
                <PreviewText
                  line={child}
                  preferences={preferences}
                />
              </span>
            ))}
          </span>
        ))}
      </span>
    );
  }

  const runs = previewRuns(
    line,
    preferences
  );

  if (
    !runs.some((run) => run.text.length)
  ) {
    return <span>{"\u00a0"}</span>;
  }

  return (
    <>
      {runs.map((run, index) => (
        <span
          key={index}
          style={richTextStyle(run.styles)}
        >
          {run.text}
        </span>
      ))}
    </>
  );
}

export default function ScreenplayPreview({
  scenes,
  preferences,
  onClose,

  onNavigate,
}: Props) {
  const measurement =
    useRef<HTMLDivElement>(null);

  const [pages, setPages] =
    useState<PreviewLine[][]>([]);

  const [calculating, setCalculating] =
    useState(true);

  const [zoom, setZoom] = useState(80);

  const [pageIndex, setPageIndex] =
    useState(0);

  const pageRefs = useRef<
    (HTMLDivElement | null)[]
  >([]);

  const dimensions =
    paperDimensions[preferences.paperSize];

  const paperStyle = {
    "--to-paper-width": dimensions.width,
    "--to-paper-height": dimensions.height,

    "--to-preview-font":
      `"${preferences.fontFamily}", "Noto Sans Kannada", "Noto Sans Devanagari", "Noto Sans Tamil", "Noto Sans Telugu", "Noto Sans Malayalam", "Nirmala UI", monospace`,

    "--to-preview-font-size":
      `${preferences.fontSize}pt`,

    "--to-heading-weight":
      preferences.boldHeadings ? "700" : "400",

    "--to-heading-decoration":
      preferences.underlineHeadings
        ? "underline"
        : "none",
  } as CSSProperties;

  useEffect(() => {
    const controller =
      new AbortController();

    async function updatePages() {
      setCalculating(true);

      try {
        await document.fonts.ready;

        if (
          controller.signal.aborted
        ) {
          return;
        }

        const area =
          measurement.current;

        if (!area) {
          return;
        }

        const result =
          paginateScreenplay(
            scenes,

            preferences,

            area,

            {
              signal:
                controller.signal,
            }
          );

        if (
          controller.signal.aborted
        ) {
          return;
        }

        setPages(result.pages);

        setPageIndex(
          (previous) =>
            Math.min(
              previous,

              result.pageCount - 1
            )
        );

        if (
          result.warnings.length
        ) {
          console.warn(
            "InkKathe pagination:",
            result.warnings
          );
        }
      } catch (error) {
        if (
          controller.signal.aborted
        ) {
          return;
        }

        console.error(
          "Screenplay pagination failed:",
          error
        );

        setPages([]);
        setPageIndex(0);
      } finally {
        if (
          !controller.signal.aborted
        ) {
          setCalculating(false);
        }
      }
    }

    const timer =
      window.setTimeout(
        () => {
          void updatePages();
        },
        80
      );

    return () => {
      window.clearTimeout(timer);

      controller.abort();
    };
  }, [scenes, preferences]);

  function goToPage(index: number) {
    const target = Math.max(
      0,
      Math.min(index, pages.length - 1)
    );

    setPageIndex(target);

    pageRefs.current[target]?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }

  async function printScreenplay() {
    await document.fonts.ready;

    document.body.classList.add(
      "to-preview-printing"
    );

    const pageRule =
      document.createElement("style");

    pageRule.textContent = `
      @page {
        size: ${
          preferences.paperSize === "A4"
            ? "A4"
            : "letter"
        };
        margin: 0;
      }
    `;

    document.head.appendChild(pageRule);

    function cleanup() {
      document.body.classList.remove(
        "to-preview-printing"
      );

      pageRule.remove();

      window.removeEventListener(
        "afterprint",
        cleanup
      );
    }

    window.addEventListener(
      "afterprint",
      cleanup
    );

    try {
      window.print();
    } finally {
      cleanup();
    }
  }

  return (
    <div
      className="to-preview-overlay"
      style={paperStyle}
    >
      <header className="to-preview-toolbar">
        <div>
          <strong>Screenplay Page View</strong>

          <span>
            {calculating
              ? "Calculating pages..."
              : `${pages.length} pages`}
            {" · "}
            {preferences.paperSize}
          </span>
        </div>

        <div className="to-preview-controls">
          <button
            disabled={
              calculating ||
              pageIndex <= 0
            }
            onClick={() =>
              goToPage(pageIndex - 1)
            }
          >
            ←
          </button>

          <span>
            {pages.length
              ? pageIndex + 1
              : 0}
            {" / "}
            {pages.length}
          </span>

          <button
            disabled={
              calculating ||
              pageIndex >= pages.length - 1
            }
            onClick={() =>
              goToPage(pageIndex + 1)
            }
          >
            →
          </button>

          <select
            value={zoom}
            onChange={(event) =>
              setZoom(
                Number(event.target.value)
              )
            }
          >
            {[50, 60, 70, 80, 90, 100, 110, 120].map(
              (value) => (
                <option
                  key={value}
                  value={value}
                >
                  {value}%
                </option>
              )
            )}
          </select>

          <button
            disabled={calculating}
            onClick={printScreenplay}
          >
            Print / PDF
          </button>

          <button onClick={onClose}>
            Close
          </button>
        </div>
      </header>

      <div
        className="to-measurement"
        aria-hidden="true"
      >
        <div className="to-preview-paper">
          <div
            ref={measurement}
            className="to-preview-body"
          />
        </div>
      </div>

      <main className="to-preview-scroll">
        <div
          className="to-preview-pages"
          style={{ zoom: zoom / 100 }}
        >
          {pages.map((page, index) => (
            <div
              key={index}
              className="to-preview-paper"
              ref={(element) => {
                pageRefs.current[index] =
                  element;
              }}
            >
              {preferences.pageNumbers && (
                <span className="to-page-number">
                  {index + 1}.
                </span>
              )}

              <div className="to-preview-body">
                {page.map((line) => (
                  <p
                    className={
                      `to-print-line to-print-${line.kind.toLowerCase()}`
                    }
                    key={line.id}

                    data-source-id={
                      line.generated
                        ? undefined
                        : line.sourceId
                    }

                    title={
                      onNavigate &&
                      !line.generated &&
                      line.sourceId

                        ? "Double-click to edit this paragraph"

                        : undefined
                    }

                    onDoubleClick={() => {
                      if (
                        line.generated ||
                        !line.sourceId ||
                        !onNavigate
                      ) {
                        return;
                      }

                      onNavigate(
                        line.sourceId,

                        line.sourceStart ?? 0
                      );
                    }}
                  >
                    <PreviewText
                      line={line}
                      preferences={preferences}
                    />
                  </p>
                ))}
              </div>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}