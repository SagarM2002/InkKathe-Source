import {
  useEffect,
  useState,
  useRef,
} from "react";

import { createPortal } from "react-dom";

import {
  ArrowLeft,
  BookOpen,
  X,
} from "lucide-react";

import UserManual from "./UserManual";

import "../styles/globalHelpCentre.css";

export default function GlobalHelpCentre() {
  const [open, setOpen] =
    useState(false);

  const triggerRef =
    useRef<HTMLButtonElement>(null);

  const backRef =
    useRef<HTMLButtonElement>(null);

  function close() {
    setOpen(false);

    requestAnimationFrame(() => {
      triggerRef.current?.focus();
    });
  }

  useEffect(() => {
    if (!open) return;

    const previousOverflow =
      document.body.style.overflow;

    document.body.style.overflow = "hidden";

    backRef.current?.focus();

    function handleKeyDown(
      event: KeyboardEvent
    ) {
      if (event.key === "Escape") {
        event.preventDefault();
        close();
      }
    }

    window.addEventListener(
      "keydown",
      handleKeyDown
    );

    return () => {
      document.body.style.overflow =
        previousOverflow;

      window.removeEventListener(
        "keydown",
        handleKeyDown
      );
    };
  }, [open]);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className="nav-item ik-global-help-trigger"
        onClick={() => setOpen(true)}
      >
        <BookOpen size={17} />
        Help centre
      </button>

      {open && createPortal(
        <div
          className="ik-global-help"
          role="dialog"
          aria-modal="true"
          aria-label="InkKathe Help Centre"
          onKeyDown={(event) => {
            if (event.key !== "Tab") return;

            const controls = Array.from(
              event.currentTarget.querySelectorAll<HTMLElement>(
                'button:not([disabled]), input:not([disabled]), select:not([disabled]), [href], [tabindex="0"]'
              )
            ).filter(
              (item) => item.getClientRects().length > 0
            );

            if (!controls.length) return;

            const first = controls[0];

            const last =
              controls[controls.length - 1];

            if (
              event.shiftKey &&
              document.activeElement === first
            ) {
              event.preventDefault();
              last.focus();
            } else if (
              !event.shiftKey &&
              document.activeElement === last
            ) {
              event.preventDefault();
              first.focus();
            }
          }}
        >
          <header className="ik-global-help-header">

            <div className="ik-global-help-brand">
              <div className="ik-global-help-logo">
                Ik
              </div>

              <div>
                <strong>INKKATHE</strong>

                <small>
                  WRITING STUDIO
                </small>
              </div>
            </div>

            <div className="ik-global-help-breadcrumb">
              Workspace
              <span> / </span>
              Help Centre
            </div>

            <div className="ik-global-help-actions">
              <button
                ref={backRef}
                type="button"
                className="ik-global-help-back"
                onClick={close}
              >
                <ArrowLeft size={16} />
                Back to workspace
              </button>

              <button
                type="button"
                className="ik-global-help-close"
                aria-label="Close Help Centre"
                title="Close Help Centre"
                onClick={close}
              >
                <X size={20} />
              </button>
            </div>

          </header>

          <main className="ik-global-help-content">
            <UserManual />
          </main>

        </div>,

        document.body
      )}
    </>
  );
}
