import { useRef, useState } from "react";

import {
  X,
  Info,
  FileText,
  ShieldCheck,
  Languages,
  Users,
  FileOutput,
  LibraryBig,
  Monitor,
  ChevronDown,
} from "lucide-react";

import "../styles/aboutInkKathe.css";

const VERSION = "0.21.3";

const features = [
  {
    icon: FileText,
    title: "Professional writing",
    description: "From first idea to final screenplay.",
  },
  {
    icon: ShieldCheck,
    title: "Local-first workspace",
    description: "Write and save projects on your device.",
  },
  {
    icon: Languages,
    title: "Multilingual writing",
    description: "Kannada, English, Hindi, Tamil and Telugu.",
  },
  {
    icon: Users,
    title: "Co-writer collaboration",
    description: "Write together through shared sessions.",
  },
  {
    icon: FileOutput,
    title: "Screenplay export",
    description: "PDF, DOCX and Fountain formats.",
  },
  {
    icon: LibraryBig,
    title: "Screenplay library",
    description: "Read original reference screenplays.",
  },
];

const technologies = [
  ["Tauri", "Desktop application framework"],
  ["React", "Application interface"],
  ["TypeScript", "Application development"],
  ["Vite", "Frontend build system"],
  ["ProseMirror", "Screenplay editing engine"],
  ["Yjs", "Collaborative editing"],
  ["PDF.js", "Screenplay reference reader"],
  ["docx", "Word document export"],
  ["Lucide", "Interface icons"],
  ["Courier Prime", "Screenplay typography"],
  ["Noto Fonts", "Multilingual typography"],
];

export default function AboutInkKathe() {
  const dialogRef = useRef<HTMLDialogElement>(null);

  const [creditsOpen, setCreditsOpen] =
    useState(false);

  function openAbout() {
    setCreditsOpen(false);

    const dialog = dialogRef.current;

    if (dialog && !dialog.open) {
      dialog.showModal();
    }
  }

  function closeAbout() {
    dialogRef.current?.close();
  }

  return (
    <>
      <button
        type="button"
        className="nav-item inkkathe-about-trigger"
        onClick={openAbout}
      >
        <Info size={17} />
        About InkKathe
      </button>

      <dialog
        ref={dialogRef}
        className="inkkathe-about-dialog"
        aria-labelledby="inkkathe-about-title"
        onClick={(event) => {
          if (event.target === event.currentTarget) {
            closeAbout();
          }
        }}
      >
        <div className="inkkathe-about-container">

          <button
            type="button"
            className="inkkathe-about-close"
            aria-label="Close About InkKathe"
            onClick={closeAbout}
            autoFocus
          >
            <X size={19} />
          </button>

          <header className="inkkathe-about-header">

            <img
              src="/branding/inkkathe.png"
              alt="InkKathe logo"
              className="inkkathe-about-logo"
            />

            <h1 id="inkkathe-about-title">
              InkKathe
            </h1>

            <div className="inkkathe-about-subtitle">
              WRITING STUDIO
            </div>

            <div className="inkkathe-about-version">
              Version {VERSION}
            </div>

            <p className="inkkathe-about-tagline">
              Where cinema begins.
            </p>

          </header>

          <section className="inkkathe-about-creator">

            <span className="inkkathe-about-eyebrow">
              CONCEIVED AND CREATED BY
            </span>

            <h2>Sagar Manjunatha</h2>

            <p>Independent filmmaker &amp; writer</p>

            <div className="inkkathe-about-description">
              InkKathe is an independent writing studio
              designed to provide filmmakers and
              screenwriters with a dedicated space
              to develop stories, write screenplays
              and collaborate.
            </div>

          </section>

          <section className="inkkathe-about-features">

            {features.map(
              ({ icon: Icon, title, description }) => (
                <div
                  className="inkkathe-about-feature"
                  key={title}
                >
                  <Icon size={20} strokeWidth={1.5} />

                  <div>
                    <strong>{title}</strong>
                    <p>{description}</p>
                  </div>
                </div>
              )
            )}

          </section>

          <section className="inkkathe-about-system">

            <Monitor size={18} strokeWidth={1.5} />

            <div>
              <strong>Desktop writing studio</strong>

              <p>
                Core writing tools work offline.
                Network access is required for remote
                collaboration.
              </p>
            </div>

          </section>

          <section className="inkkathe-about-credits">

            <button
              type="button"
              className="inkkathe-about-credits-toggle"
              aria-expanded={creditsOpen}
              onClick={() => {
                setCreditsOpen((previous) => !previous);
              }}
            >
              <span>Open-source acknowledgements</span>

              <ChevronDown
                size={17}
                style={{
                  transform: creditsOpen
                    ? "rotate(180deg)"
                    : "rotate(0deg)",
                }}
              />
            </button>

            {creditsOpen && (
              <div className="inkkathe-about-credit-list">

                {technologies.map(
                  ([name, description]) => (
                    <div
                      key={name}
                      className="inkkathe-about-credit"
                    >
                      <strong>{name}</strong>
                      <span>{description}</span>
                    </div>
                  )
                )}

                <p>
                  Third-party software and fonts remain
                  subject to their respective licenses.
                </p>

              </div>
            )}

          </section>

          <footer className="inkkathe-about-footer">

            <p>
              Built for writers. Inspired by cinema.
            </p>

            <small>
              © 2026 Sagar Manjunatha
            </small>

            <small>
              InkKathe Studio · Version {VERSION}
            </small>

          </footer>

        </div>
      </dialog>
    </>
  );
}
