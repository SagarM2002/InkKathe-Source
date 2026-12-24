import {
  useEffect,
  useRef,
  useState,
} from "react";

import {
  BookOpen,
  ArrowLeft,
  ArrowRight,
  X,
  Minus,
  Plus,
  Film,
  FileText,
  LibraryBig,
  ShieldCheck,
  ExternalLink,
} from "lucide-react";

import {
  getDocument,
  GlobalWorkerOptions,
} from "pdfjs-dist";

import type {
  PDFDocumentProxy,
} from "pdfjs-dist";

import workerUrl
  from "pdfjs-dist/build/pdf.worker.min.mjs?url";

import { invoke, isTauri } from "@tauri-apps/api/core";
import "../styles/referenceLibrary.css";

GlobalWorkerOptions.workerSrc = workerUrl;

interface FilmReference {
  id: string;
  title: string;
  originalTitle: string;
  genre: string;
  language: string;
  author: string;
  director: string;
  credits?: string;
  cast?: string;
  runtime?: string;
  draft: string;
  pages: number;
  description: string;
  poster: string;
  pdf: string;
  videoUrl: string;
  videoLabel: string;
}

const films: FilmReference[] = [
  {
    "id": "we-were-stupid",
    "title": "We Were Stupid",
    "originalTitle": "",
    "genre": "Coming-of-age drama",
    "language": "Kannada",
    "author": "Sagar Manjunatha",
    "director": "Sagar Manjunatha",
    "credits": "Screenplay assistance: Harsha Rajshekar",
    "draft": "Draft 9B",
    "pages": 40,
    "description": "A reunion between former classmates brings unresolved misunderstandings from their teenage years back into their lives.",
    "poster": "/references/we-were-stupid.webp",
    "pdf": "/references/we-were-stupid.pdf",
    "videoUrl": "https://youtu.be/JTQ7n0LBeFk",
    "videoLabel": "Watch film"
  },
  {
    "id": "bottu",
    "title": "Bottu",
    "originalTitle": "ಬೊಟ್ಟು",
    "genre": "Social drama",
    "language": "Kannada",
    "author": "Sagar Manjunatha",
    "director": "Sagar Manjunatha",
    "credits": "Story: Harshitha Chowdhary & Sagar Manjunatha · Dialogues: Praveen Buchepalli & Sagar Manjunatha",
    "cast": "Harshitha Chowdhary, Prajwal Maski",
    "draft": "Original screenplay",
    "pages": 20,
    "description": "Lakshmi arrives in Bengaluru with her husband Raju and finds herself lost in an unfamiliar city.",
    "poster": "/references/bottu.webp",
    "pdf": "/references/bottu.pdf",
    "videoUrl": "https://youtu.be/1aXHJCyw1XY",
    "videoLabel": "Watch film"
  },
  {
    "id": "ale-moodadhe",
    "title": "Ale Moodadhe Ninthide Saagara",
    "originalTitle": "ಅಲೆ ಮೂಡದೆ ನಿಂತಿದೆ ಸಾಗರ",
    "genre": "Romantic drama",
    "language": "Kannada / English",
    "author": "Sagar Manjunatha",
    "director": "Sagar Manjunatha",
    "cast": "Prajwal Maski, Impana Bharadwaj",
    "draft": "Draft 11",
    "pages": 26,
    "description": "An intimate conversation between Madhav and Radhika unfolds over a late-night video call.",
    "poster": "/references/ale-moodadhe.webp",
    "pdf": "/references/ale-moodadhe.pdf",
    "videoUrl": "https://youtu.be/ClPPRYXPd_I",
    "videoLabel": "Watch teaser"
  },
  {
    "id": "presence",
    "title": "PRESENCE",
    "originalTitle": "",
    "genre": "Psychological horror",
    "language": "Kannada",
    "author": "Prajwal M. Kale & Sagar Manjunatha",
    "director": "Prajwal M. Kale",
    "credits": "Story: Prajwal M. Kale · Screenplay & dialogues: Prajwal M. Kale & Sagar Manjunatha",
    "cast": "Harsha Rajshekar",
    "runtime": "17:05",
    "draft": "Original screenplay",
    "pages": 18,
    "description": "A late-night radio host invites listeners to share their paranormal experiences. The night's unsettling stories bring horror closer to the studio.",
    "poster": "/references/presence.webp",
    "pdf": "/references/presence.pdf",
    "videoUrl": "https://youtu.be/lSfA0BirWaE",
    "videoLabel": "Watch film"
  }
];

function WatchLink({ film }: { film: FilmReference }) {
  const [error, setError] = useState("");
  const [opening, setOpening] = useState(false);

  return (
    <div className="ik-video-action">
      <a
        className="ik-watch-button"
        href={film.videoUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={film.videoLabel + ": " + film.title + " on YouTube (opens browser)"}
        aria-busy={opening}
        onClick={async (event) => {
          if (!isTauri()) return;
          event.preventDefault();
          if (opening) return;
          setOpening(true);
          setError("");
          try {
            await invoke("open_reference_video", { filmId: film.id });
          } catch {
            setError("Could not open the browser. Copy this link to watch on YouTube:");
          } finally {
            setOpening(false);
          }
        }}
      >
        <ExternalLink size={15} />
        {opening ? "Opening…" : film.videoLabel}
        <span>YouTube</span>
      </a>
      {error && (
        <div className="ik-video-error" role="alert">
          <p>{error}</p>
          <input
            aria-label="YouTube link"
            readOnly
            value={film.videoUrl}
            onFocus={(event) => event.currentTarget.select()}
          />
        </div>
      )}
    </div>
  );
}

function PDFReader({
  film,
  onBack,
}: {
  film: FilmReference;
  onBack: () => void;
}) {
  const [document, setDocument] =
    useState<PDFDocumentProxy | null>(null);

  const [page, setPage] = useState(1);
  const [zoom, setZoom] = useState(100);

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const canvasRef =
    useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let active = true;

    const task = getDocument({
      url: film.pdf,
      isEvalSupported: false,
      useSystemFonts: true,
    });

    setLoading(true);
    setError("");
    setDocument(null);
    setPage(1);

    task.promise.then((pdf) => {
      if (!active) return;

      setDocument(pdf);
      setLoading(false);
    }).catch((err: unknown) => {
      if (!active) return;

      setError(
        err instanceof Error
          ? err.message
          : "Unable to open screenplay."
      );

      setLoading(false);
    });

    return () => {
      active = false;
      void task.destroy().catch(() => {});
    };
  }, [film.pdf]);

  useEffect(() => {
    if (!document || !canvasRef.current) return;

    let cancelled = false;

    let renderTask:
      ReturnType<
        Awaited<
          ReturnType<PDFDocumentProxy["getPage"]>
        >["render"]
      > | undefined;

    const render = async () => {
      try {
        const pdfPage = await document.getPage(page);

        const canvas = canvasRef.current;

        if (cancelled || !canvas) return;

        const viewport = pdfPage.getViewport({
          scale: zoom / 100,
        });

        const ratio = Math.min(
          window.devicePixelRatio || 1,
          2
        );

        const context = canvas.getContext("2d");

        if (!context) return;

        canvas.width = Math.ceil(
          viewport.width * ratio
        );

        canvas.height = Math.ceil(
          viewport.height * ratio
        );

        canvas.style.width =
          viewport.width + "px";

        canvas.style.height =
          viewport.height + "px";

        renderTask = pdfPage.render({
          canvasContext: context,
          viewport,
          transform: [
            ratio, 0, 0, ratio, 0, 0
          ],
        });

        await renderTask.promise;

      } catch (err) {
        if (cancelled) return;

        setError(
          err instanceof Error
            ? err.message
            : "Unable to render page."
        );
      }
    };

    void render();

    return () => {
      cancelled = true;
      renderTask?.cancel();
    };
  }, [document, page, zoom]);

  const total = document?.numPages ?? 0;

  function nextPage() {
    if (page < total) {
      setPage(page + 1);
    }
  }

  function previousPage() {
    if (page > 1) {
      setPage(page - 1);
    }
  }

  return (
    <section className="ik-reader">
      <div className="ik-reader-title">
        <button
          className="ik-tool"
          onClick={onBack}
        >
          <ArrowLeft size={17} />
          Library
        </button>

        <div className="ik-reader-heading">
          <strong>{film.title}</strong>
          <small>
            {film.draft} · Read-only reference
          </small>
        </div>
        <WatchLink film={film} />
      </div>

      <div className="ik-reader-toolbar">
        <button
          className="ik-tool"
          disabled={page <= 1}
          onClick={previousPage}
          title="Previous page"
        >
          <ArrowLeft size={16} />
        </button>

        <span>
          Page {page} of {total || "…"}
        </span>

        <button
          className="ik-tool"
          disabled={!total || page >= total}
          onClick={nextPage}
          title="Next page"
        >
          <ArrowRight size={16} />
        </button>

        <div className="ik-reader-separator" />

        <button
          className="ik-tool"
          disabled={zoom <= 60}
          onClick={() =>
            setZoom((z) => Math.max(60, z - 10))
          }
          title="Zoom out"
        >
          <Minus size={16} />
        </button>

        <button
          className="ik-tool"
          onClick={() => setZoom(100)}
          title="Reset zoom"
        >
          {zoom}%
        </button>

        <button
          className="ik-tool"
          disabled={zoom >= 200}
          onClick={() =>
            setZoom((z) => Math.min(200, z + 10))
          }
          title="Zoom in"
        >
          <Plus size={16} />
        </button>

        <select
          aria-label="Go to page"
          value={page}
          disabled={!total}
          onChange={(e) =>
            setPage(Number(e.target.value))
          }
        >
          {Array.from(
            { length: total || 1 },
            (_, i) => (
              <option key={i} value={i + 1}>
                Page {i + 1}
              </option>
            )
          )}
        </select>
      </div>

      <div className="ik-pdf-scroll">
        {loading && (
          <p>Opening screenplay...</p>
        )}

        {error && (
          <div role="alert" className="ik-error">
            {error}
          </div>
        )}

        <canvas
          ref={canvasRef}
          aria-label={"Screenplay page " + page}
          style={{
            display: loading || error
              ? "none"
              : "block",
          }}
        />
      </div>
    </section>
  );
}

export default function ReferenceLibrary() {
  const dialogRef =
    useRef<HTMLDialogElement>(null);

  const [selected, setSelected] =
    useState<FilmReference | null>(null);

  const [search, setSearch] = useState("");

  const filtered = films.filter((film) =>
    [
      film.title,
      film.originalTitle,
      film.genre,
      film.language,
      film.author,
      film.director,
      film.credits,
      film.cast,
    ].join(" ").toLowerCase()
      .includes(search.toLowerCase())
  );

  function openLibrary() {
    setSelected(null);
    setSearch("");
    dialogRef.current?.showModal();
  }

  function closeLibrary() {
    dialogRef.current?.close();
    setSelected(null);
  }

  return (
    <>
      <button
        className="nav-item"
        onClick={openLibrary}
      >
        <LibraryBig size={17} />
        Screenplay Library
      </button>

      <dialog
        ref={dialogRef}
        className="ik-library-dialog"
        onClose={() => setSelected(null)}
      >
        <header className="ik-library-header">
          <div className="ik-library-brand">
            <img
              src="/branding/inkkathe.png"
              alt="InkKathe"
            />

            <div>
              <strong>InkKathe</strong>
              <small>SCREENPLAY LIBRARY</small>
            </div>
          </div>

          <button
            className="ik-tool"
            onClick={closeLibrary}
            aria-label="Close library"
          >
            <X size={20} />
          </button>
        </header>

        {selected ? (
          <PDFReader
            key={selected.id}
            film={selected}
            onBack={() => setSelected(null)}
          />
        ) : (
          <main className="ik-library-content">
            <div className="ik-library-eyebrow">
              THE REFERENCE COLLECTION
            </div>

            <h1>From page to screen.</h1>

            <p className="ik-library-intro">
              Explore original screenplays behind
              independent short films. Study dialogue,
              structure, character and cinematic
              storytelling. Read offline, then watch the films or teaser on YouTube when connected.
            </p>

            <div className="ik-library-collection-head">
              <div>
                <h2>Original screenplays</h2>
                <small>
                  {films.length} films · Screenplays available offline
                </small>
              </div>

              <input
                aria-label="Find a screenplay"
                placeholder="Find a screenplay..."
                value={search}
                onChange={(e) =>
                  setSearch(e.target.value)
                }
              />
            </div>

            <div className="ik-film-grid">
              {filtered.map((film) => (
                <article
                  className="ik-film-card"
                  key={film.id}
                >
                  <button
                    className="ik-poster"
                    onClick={() => setSelected(film)}
                    aria-label={"Read " + film.title}
                  >
                    <img
                      src={film.poster}
                      alt={film.title + " film poster"}
                      loading="lazy"
                    />
                  </button>

                  <div className="ik-film-info">
                    <div className="ik-film-genre">
                      <Film size={13} />
                      {film.genre}
                    </div>

                    <h2>{film.title}</h2>

                    {film.originalTitle && (
                      <div className="ik-original-title">
                        {film.originalTitle}
                      </div>
                    )}

                    <small>
                      Written by {film.author}
                    </small>
                    <small>Directed by {film.director}</small>
                    {film.credits && <small className="ik-film-credits">{film.credits}</small>}
                    {film.cast && <small>Cast: {film.cast}</small>}

                    <p>{film.description}</p>

                    <div className="ik-film-meta">
                      <span>{film.language}</span>

                      <span>
                        <FileText size={13} />
                        {film.pages} pages
                      </span>
                      {film.runtime && <span>Runtime {film.runtime}</span>}
                    </div>

                    <button
                      className="ik-read-button"
                      onClick={() => setSelected(film)}
                    >
                      <BookOpen size={16} />
                      Read screenplay
                      <ArrowRight size={15} />
                    </button>

                    <WatchLink film={film} />

                    <small className="ik-film-draft">
                      {film.draft}
                    </small>
                  </div>
                </article>
              ))}
            </div>

            {!filtered.length && (
              <p>No matching screenplays.</p>
            )}

            <footer className="ik-library-footer">
              <ShieldCheck size={18} />

              <div>
                <strong>
                  A collection for learning
                </strong>

                <p>
                  Original screenplays and accompanying
                  artwork are provided for reference.
                  Rights remain with their respective
                  creators.
                </p>
              </div>
            </footer>
          </main>
        )}
      </dialog>
    </>
  );
}
