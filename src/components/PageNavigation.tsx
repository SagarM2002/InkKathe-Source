import { createPortal } from "react-dom";

import {
  useEffect,
  useRef,
  useState,
} from "react";

import type {
  CSSProperties,
  RefObject,
} from "react";

import {
  TextSelection,
} from "prosemirror-state";

import type {
  EditorView,
} from "prosemirror-view";

import type {
  Scene,
} from "../model";

import {
  paperDimensions,
} from "../utils/editorPreferences";

import type {
  EditorPreferences,
} from "../utils/editorPreferences";

import {
  paginateScreenplay,
  findPageForBlock,
} from "../utils/paginationEngine";

import type {
  PageLocation,
  PaginationResult,
} from "../utils/paginationEngine";

export interface CursorLocation {
  sourceId: string;

  offset: number;
}

interface Props {
  scenes: Scene[];

  preferences: EditorPreferences;

  editor: RefObject<EditorView | null>;

  canvas: RefObject<HTMLDivElement | null>;

  cursor: CursorLocation | null;

  ready: boolean;
}

interface PageMarker {
  page: number;

  top: number;

  left: number;
}

function findDocumentPosition(
  editor: EditorView,

  location: PageLocation
): number | undefined {
  let result: number | undefined;

  editor.state.doc.forEach(
    (node, position) => {
      if (
        result !== undefined
      ) {
        return;
      }

      if (
        String(node.attrs.id) !==
          location.sourceId
      ) {
        return;
      }

      result =
        position +
        1 +
        Math.max(
          0,

          Math.min(
            location.from,

            node.content.size
          )
        );
    }
  );

  return result;
}

function firstLocationForPage(
  result: PaginationResult,

  page: number
): PageLocation | undefined {
  return result.locations.find(
    (location) =>
      location.page === page
  );
}

export default function PageNavigation({
  scenes,

  preferences,

  editor,

  canvas,

  cursor,

  ready,
}: Props) {
  const measurement =
    useRef<HTMLDivElement>(null);

  const [result, setResult] =
    useState<PaginationResult | null>(
      null
    );

  const [calculating, setCalculating] =
    useState(true);

  const [markers, setMarkers] =
    useState<PageMarker[]>([]);

  const [showMarkers, setShowMarkers] =
    useState(false);

  const [pageInput, setPageInput] =
    useState("");

  const [error, setError] =
    useState("");

  const dimensions =
    paperDimensions[
      preferences.paperSize
    ];

  const pageCount =
    result?.pageCount || 1;

  const currentPage =
    result && cursor
      ? (
          findPageForBlock(
            result,

            cursor.sourceId,

            cursor.offset
          ) || 1
        )

      : 1;

  const paperStyle = {
    "--to-paper-width":
      dimensions.width,

    "--to-paper-height":
      dimensions.height,

    "--to-preview-font":
      '"' +
      preferences.fontFamily +
      '", "Noto Sans Kannada", monospace',

    "--to-preview-font-size":
      preferences.fontSize + "pt",

    "--to-heading-weight":
      preferences.boldHeadings
        ? "700"
        : "400",

    "--to-heading-decoration":
      preferences.underlineHeadings
        ? "underline"
        : "none",
  } as CSSProperties;

  // ==========================================
  // RECOMPUTE PHYSICAL PAGE MAP
  // ==========================================

  useEffect(() => {
    if (!ready) return;

    const controller =
      new AbortController();

    setCalculating(true);
    setError("");

    async function calculate() {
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

        const pagination =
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

        setResult(pagination);

        if (
          pagination.warnings.length
        ) {
          console.warn(
            "Live pagination:",

            pagination.warnings
          );
        }
      } catch (error) {
        if (
          controller.signal.aborted
        ) {
          return;
        }

        console.error(
          "Live pagination failed:",

          error
        );

        setResult(null);

        setError(
          "Page calculation unavailable."
        );
      } finally {
        if (
          !controller.signal.aborted
        ) {
          setCalculating(false);
        }
      }
    }

    // Avoid recalculating on
    // every immediate keystroke.

    const timer =
      window.setTimeout(
        () => {
          void calculate();
        },
        350
      );

    function updateAfterFontLoad() {
      void calculate();
    }

    document.fonts.addEventListener(
      "loadingdone",

      updateAfterFontLoad
    );

    return () => {
      window.clearTimeout(timer);

      controller.abort();

      document.fonts.removeEventListener(
        "loadingdone",

        updateAfterFontLoad
      );
    };
  }, [
    ready,

    scenes,

    preferences.paperSize,

    preferences.fontSize,

    preferences.fontFamily,

    preferences.boldHeadings,

    preferences.underlineHeadings,

    preferences.sceneNumbers,

    preferences.pageNumbers,
  ]);

  // ==========================================
  // VISIBLE PAGE START MARKERS
  // ==========================================

  useEffect(() => {
    const view =
      editor.current;

    const container =
      canvas.current;

    if (
      !view ||
      !container ||
      !result ||
      !ready ||
      !showMarkers ||
      calculating
    ) {
      setMarkers([]);

      return;
    }

    let frame = 0;

    function updateMarkers() {
      const activeEditor =
        editor.current;

      const activeCanvas =
        canvas.current;

      if (
        !activeEditor ||
        !activeCanvas
      ) {
        return;
      }

      const containerRect =
        activeCanvas.getBoundingClientRect();

      const editorRect =
        activeEditor.dom.getBoundingClientRect();

      if (
        containerRect.width === 0 ||
        containerRect.height === 0
      ) {
        setMarkers([]);

        return;
      }

      const nextMarkers: PageMarker[] = [];

      for (
        let page = 1;
        page <= result!.pageCount;
        page++
      ) {
        const location =
          firstLocationForPage(
            result!,

            page
          );

        if (!location) {
          continue;
        }

        const position =
          findDocumentPosition(
            activeEditor,

            location
          );

        if (
          position === undefined
        ) {
          continue;
        }

        try {
          const coords =
            activeEditor.coordsAtPos(
              position
            );

          const top =
            coords.top -
            containerRect.top +
            activeCanvas.scrollTop -
            activeCanvas.clientTop;

          const left = Math.max(
            8,

            editorRect.left -
              containerRect.left +
              activeCanvas.scrollLeft -
              activeCanvas.clientLeft +
              10
          );

          nextMarkers.push({
            page,

            top,

            left,
          });
        } catch {
          // The document may have changed
          // before the next calculation.
        }
      }

      setMarkers(nextMarkers);
    }

    function scheduleUpdate() {
      window.cancelAnimationFrame(
        frame
      );

      frame =
        window.requestAnimationFrame(
          updateMarkers
        );
    }

    scheduleUpdate();

    const observer =
      new ResizeObserver(
        scheduleUpdate
      );

    observer.observe(container);

    observer.observe(view.dom);

    container.addEventListener(
      "scroll",

      scheduleUpdate,

      {
        passive: true,
      }
    );

    window.addEventListener(
      "resize",

      scheduleUpdate
    );

    return () => {
      window.cancelAnimationFrame(
        frame
      );

      observer.disconnect();

      container.removeEventListener(
        "scroll",

        scheduleUpdate
      );

      window.removeEventListener(
        "resize",

        scheduleUpdate
      );
    };
  }, [
    result,

    ready,

    showMarkers,

    calculating,

    preferences.zoom,

    editor,

    canvas,
  ]);

  // ==========================================
  // PAGE NAVIGATION
  // ==========================================

  function goToPage(
    requestedPage: number
  ) {
    if (
      !result ||
      calculating ||
      !Number.isInteger(
        requestedPage
      )
    ) {
      return;
    }

    const view =
      editor.current;

    if (!view) return;

    const target = Math.max(
      1,

      Math.min(
        requestedPage,

        result.pageCount
      )
    );

    const location =
      firstLocationForPage(
        result,

        target
      );

    if (!location) {
      return;
    }

    const position =
      findDocumentPosition(
        view,

        location
      );

    if (
      position === undefined
    ) {
      return;
    }

    const transaction =
      view.state.tr
        .setSelection(
          TextSelection.create(
            view.state.doc,

            position
          )
        )

        // Navigation must not become
        // an undoable text edit.

        .setMeta(
          "addToHistory",

          false
        )

        .scrollIntoView();

    view.dispatch(transaction);

    view.focus();

    setPageInput("");
  }

  function submitPage() {
    const requestedPage =
      Number(pageInput);

    if (
      !Number.isInteger(
        requestedPage
      ) ||
      requestedPage < 1 ||
      requestedPage > pageCount
    ) {
      setPageInput("");

      return;
    }

    goToPage(requestedPage);
  }

  const navigationHost =
    document.getElementById(
      "to-page-navigation-host"
    );

  return (
    <>
      {/* OFFSCREEN PAGE MEASUREMENT */}

      <div
        className="to-measurement to-live-page-measurement"
        style={paperStyle}
        aria-hidden="true"
      >
        <div className="to-preview-paper">
          <div
            className="to-preview-body"
            ref={measurement}
          />
        </div>
      </div>

      {/* PAGE START INDICATORS */}

      {showMarkers &&
        markers.map(
          (marker) => (
            <div
              key={marker.page}
              className={
                "to-live-page-marker" +
                (
                  marker.page === currentPage
                    ? " current"
                    : ""
                )
              }
              style={{
                top: marker.top,

                left: Math.max(8, marker.left - 88),
              }}
              aria-hidden="true"
            >
              <span>
                P. {marker.page}
              </span>
            </div>
          )
        )}

      {/* PAGE NAVIGATION BAR */}

      {navigationHost && createPortal(
      <div className="to-page-navigation">
        <div
          className="to-page-navigation-label"
          aria-live="polite"
        >
          <span className="to-page-indicator-dot" />

          {error
            ? error

            : calculating
              ? "Calculating pages..."

              : "Page " +
                currentPage +
                " of " +
                pageCount}
        </div>

        <div className="to-page-navigation-actions">
          <button
            title="Previous page"
            aria-label="Previous page"
            disabled={
              calculating ||
              !result ||
              currentPage <= 1
            }
            onClick={() =>
              goToPage(
                currentPage - 1
              )
            }
          >
            ‹
          </button>

          <form
            className="to-page-jump-form"
            onSubmit={(event) => {
              event.preventDefault();

              submitPage();
            }}
          >
            <input
              type="number"
              min={1}
              max={pageCount}
              step={1}
              aria-label="Jump to page"
              title="Enter page number"
              placeholder={
                String(currentPage)
              }
              value={pageInput}
              disabled={
                calculating ||
                !result
              }
              onChange={(event) =>
                setPageInput(
                  event.target.value
                )
              }
            />

            <button
              type="submit"
              disabled={
                calculating ||
                !result ||
                !pageInput
              }
            >
              Go
            </button>
          </form>

          <button
            title="Next page"
            aria-label="Next page"
            disabled={
              calculating ||
              !result ||
              currentPage >= pageCount
            }
            onClick={() =>
              goToPage(
                currentPage + 1
              )
            }
          >
            ›
          </button>

          <span className="to-page-navigation-divider" />

          <button
            aria-pressed={showMarkers}
            title="Show or hide page indicators"
            className={
              "to-page-marker-toggle" +
              (
                showMarkers
                  ? " active"
                  : ""
              )
            }
            onClick={() =>
              setShowMarkers(
                (previous) =>
                  !previous
              )
            }
          >
            Guides
          </button>
        </div>
      </div>,
      navigationHost
      )}
    </>
  );
}
