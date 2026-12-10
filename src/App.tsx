import { isSaveDialogOpen } from "./utils/nativeSave";
import {
  restoreWorkspace,
  queueWorkspaceBackup,
  flushWorkspace,
} from "./utils/workspaceStorage";

import {
  importScreenplayFile,
} from "./utils/screenplayInterchange";

import {
  useState,
  useRef,
  useEffect,
  useCallback,
} from "react";

import {
  invoke,
  isTauri,
} from "@tauri-apps/api/core";

import { Settings } from "lucide-react";

import Dashboard from "./components/Dashboard";
import Workspace from "./components/SeriesWorkspace";
import ApplicationSettings from "./components/ApplicationSettings";

import {
  type Project,
  download,
  saveProjects,
  validProject,
  uid,
} from "./model";

import {
  loadApplicationPreferences,
  applyApplicationPreferences,
} from "./utils/applicationPreferences";

interface OpenedProject {
  name: string;
  content: string;
}

const MAX_FILE_SIZE = 25 * 1024 * 1024;

export default function App() {
  const [projects, setProjects] =
    useState<Project[]>([]);

  const [storageReady, setStorageReady] =
    useState(false);

  const [storageError, setStorageError] =
    useState("");

  const backupVersion = useRef(0);

  const closingRef = useRef(false);

  const projectsRef =
    useRef(projects);

  const [active, setActive] =
    useState<string | null>(null);

  const [saved, setSaved] =
    useState(true);

  const [settingsOpen, setSettingsOpen] =
    useState(false);

  const input =
    useRef<HTMLInputElement>(null);

  const processingFile =
    useRef(false);

  const p = projects.find(
    item => item.id === active
  );

  const closeSettings = useCallback(() => {
    setSettingsOpen(false);
  }, []);

  useEffect(() => {
    const media = window.matchMedia(
      "(prefers-color-scheme: dark)"
    );

    function refreshAppearance() {
      applyApplicationPreferences(
        loadApplicationPreferences()
      );
    }

    refreshAppearance();

    media.addEventListener(
      "change",
      refreshAppearance
    );

    return () => {
      media.removeEventListener(
        "change",
        refreshAppearance
      );
    };
  }, []);

  useEffect(() => {
    applyApplicationPreferences(
      loadApplicationPreferences()
    );
  }, [active]);

  useEffect(() => {
    let cancelled = false;

    restoreWorkspace()
      .then(restored => {
        if (cancelled) return;

        projectsRef.current = restored;
        setProjects(restored);
        setStorageReady(true);
      })
      .catch(error => {
        if (!cancelled) {
          setStorageError(String(error));
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const persist = useCallback(
    (next: Project[]) => {
      projectsRef.current = next;

      setProjects(next);

      let localSaved = false;

      try {
        saveProjects(next);
        localSaved = true;
      } catch (error) {
        console.error("Local cache save failed:", error);
      }

      if (!isTauri()) {
        setSaved(localSaved);
        return localSaved;
      }

      const version = ++backupVersion.current;

      setSaved(false);

      void queueWorkspaceBackup(next).then(success => {
        if (version === backupVersion.current) {
          setSaved(success);
        }
      });

      return localSaved;
    },
    []
  );

  const create = useCallback(
    (project: Project) => {
      const stored = persist([
        ...projectsRef.current,
        project,
      ]);

      setActive(project.id);

      if (!stored) {
        window.alert(
          "The project could not be saved locally. " +
          "Please export a backup before closing InkKathe."
        );
      }
    },
    [persist]
  );


  // Native window closing protection.

  useEffect(() => {
    if (!isTauri() || !storageReady) return;

    let disposed = false;
    let checking = false;

    async function checkClose() {
      if (
        disposed ||
        checking ||
        isSaveDialogOpen() ||
        processingFile.current
      ) {
        return;
      }

      checking = true;

      const root =
        document.getElementById("root");

      try {
        const requested =
          await invoke<boolean>(
            "check_close_request"
          );

        if (!requested || disposed) return;

        closingRef.current = true;

        // Prevent additional editing while saving.
        if (root) root.inert = true;

        let success = false;

        while (!disposed) {
          const observed =
            backupVersion.current;

          success = await flushWorkspace(
            projectsRef.current
          );

          if (
            observed ===
            backupVersion.current
          ) {
            break;
          }
        }

        if (disposed) return;

        if (success) {
          setSaved(true);

          await invoke(
            "complete_close_request",
            { close: true }
          );

          return;
        }

        setSaved(false);

        const leave = window.confirm(
          "InkKathe could not complete its disk backup.\n\n" +
          "OK: Close anyway. Unsaved changes may be lost.\n" +
          "Cancel: Return and save a project copy."
        );

        await invoke(
          "complete_close_request",
          { close: leave }
        );

      } catch (error) {
        console.error(
          "Close request failed:",
          error
        );

        await invoke(
          "complete_close_request",
          { close: false }
        ).catch(console.error);

        window.alert(
          "Could not complete the close operation. " +
          "Please save a project copy."
        );

      } finally {
        closingRef.current = false;
        checking = false;

        if (root) root.inert = false;
      }
    }

    void invoke(
      "enable_close_guard"
    ).catch(console.error);

    const timer = window.setInterval(
      () => void checkClose(),
      250
    );

    return () => {
      disposed = true;

      window.clearInterval(timer);
    };

  }, [storageReady]);

  // Standard writing and saving shortcuts.

  useEffect(() => {
    if (!storageReady) return;

    function handleSave(event: KeyboardEvent) {
      if (
        event.isComposing ||
        closingRef.current ||
        !(event.ctrlKey || event.metaKey) ||
        event.altKey ||
        event.key.toLowerCase() !== "s"
      ) {
        return;
      }

      event.preventDefault();

      if (event.repeat) return;

      if (event.shiftKey) {
        const current =
          projectsRef.current.find(
            item => item.id === active
          );

        if (current) {
          download(current);
        }

        return;
      }

      void flushWorkspace(
        projectsRef.current
      ).then(success => {
        const current =
          projectsRef.current;

        if (success) {
          try {
            saveProjects(current);
          } catch (error) {
            console.error(error);
          }
        }

        setSaved(success);

        if (!success) {
          window.alert(
            "The workspace could not be saved. " +
            "Please use Save As to protect your work."
          );
        }
      });
    }

    window.addEventListener(
      "keydown",
      handleSave
    );

    return () => {
      window.removeEventListener(
        "keydown",
        handleSave
      );
    };
  }, [active, storageReady]);

  function update(project: Project) {
    persist(
      projectsRef.current.map(item =>
        item.id === project.id
          ? {
              ...project,
              updated: Date.now(),
            }
          : item
      )
    );
  }

  const importNativeProject = useCallback(
    (name: string, content: string) => {
      const parsed: unknown = JSON.parse(
        content.replace(/^\uFEFF/, "")
      );

      if (!validProject(parsed)) {
        throw new Error(
          "Invalid InkKathe project file."
        );
      }

      const existing = projectsRef.current.find(
        item => item.id === parsed.id
      );

      const accepted = window.confirm(
        "OPEN INKKATHE PROJECT\n\n" +

        "File: " + name +

        "\nTitle: " + parsed.title +

        "\nAuthor: " +
        (parsed.author || "Not specified") +

        "\nScenes: " +
        parsed.scenes.length +

        "\n\n" +

        (
          existing

            ? "A project with this identity already exists in your workspace.\n\n" +
              "InkKathe will create a separate copy without overwriting it."

            : "Create a new project in your workspace?"
        )
      );

      if (!accepted) {
        return;
      }

      create({
        ...parsed,
        id: uid(),
        updated: Date.now(),
      });

    },
    [create]
  );

  // Receive files opened through Windows Explorer.
  // Works during startup and while InkKathe is running.

  useEffect(() => {
    if (!isTauri() || !storageReady) {
      return;
    }

    let disposed = false;

    async function checkPendingFiles() {
      if (
        disposed ||
        closingRef.current ||
        processingFile.current
      ) {
        return;
      }

      processingFile.current = true;

      try {
        const file =
          await invoke<OpenedProject | null>(
            "take_pending_project"
          );

        if (file && !disposed) {
          importNativeProject(
            file.name,
            file.content
          );
        }

      } catch (error) {
        if (!disposed) {
          window.alert(
            error instanceof Error
              ? error.message
              : String(error)
          );
        }

      } finally {
        processingFile.current = false;
      }
    }

    // Defer the first request until React has mounted.

    const startupTimer = window.setTimeout(
      () => {
        void checkPendingFiles();
      },
      300
    );

    const timer = window.setInterval(
      () => {
        void checkPendingFiles();
      },
      1000
    );

    return () => {
      disposed = true;

      window.clearTimeout(startupTimer);

      window.clearInterval(timer);
    };

  }, [importNativeProject, storageReady]);

  if (!storageReady) {
    return (
      <main style={{
        minHeight: "100vh",
        display: "grid",
        placeItems: "center",
        padding: 40,
      }}>
        <section style={{ maxWidth: 520 }}>
          <h1>InkKathe</h1>

          <p>
            {storageError
              ? "Workspace recovery requires attention."
              : "Preparing your writing workspace..."}
          </p>

          {storageError && (
            <>
              <pre style={{ whiteSpace: "pre-wrap" }}>
                {storageError}
              </pre>

              <button
                onClick={() => window.location.reload()}
              >
                Retry
              </button>
            </>
          )}
        </section>
      </main>
    );
  }

  return (
    <>
      {p ? (
        <Workspace
          key={p.id}
          p={p}
          saved={saved}
          update={update}
          back={() => setActive(null)}
          onOpenSettings={() =>
            setSettingsOpen(true)
          }
        />
      ) : (
        <>
          <Dashboard
            projects={projects}
            onCreate={create}
            onOpen={setActive}
            onImport={() =>
              input.current?.click()
            }
          />

          <button
            className="to-dashboard-settings-button"
            onClick={() =>
              setSettingsOpen(true)
            }
          >
            <Settings size={17} />

            Application settings
          </button>
        </>
      )}

      {settingsOpen && (
        <ApplicationSettings
          onClose={closeSettings}
        />
      )}

      <input
        ref={input}
        type="file"
        accept=".takeone,.json,.fdx,.fountain,.spmd,.xml,.txt,.inkkathe"
        hidden
        onChange={async event => {
          const element =
            event.currentTarget;

          const file =
            element.files?.[0];

          element.value = "";

          if (!file) {
            return;
          }

          if (file.size > MAX_FILE_SIZE) {
            window.alert(
              "Project exceeds the 25 MB import limit."
            );

            return;
          }

          try {
            if (
              /\.(fdx|fountain|spmd|xml|txt)$/i
                .test(file.name)
            ) {
              const result =
                await importScreenplayFile(file);

              const imported =
                result.project;

              const preview =
                imported.scenes
                  .slice(0, 3)
                  .map((scene, index) =>
                    String(index + 1) +
                    ". " +
                    (
                      scene.heading ||
                      "Opening"
                    )
                  )
                  .join("\n");

              const warnings =
                result.warnings
                  .map(item => "• " + item)
                  .join("\n");

              const accepted =
                window.confirm(
                  "IMPORT SCREENPLAY\n\n" +

                  "Title: " +
                  imported.title +

                  "\nAuthor: " +
                  (
                    imported.author ||
                    "Not specified"
                  ) +

                  "\nScenes: " +
                  imported.scenes.length +

                  "\n\nScene preview:\n" +
                  preview +

                  "\n\n" +
                  warnings +

                  "\n\nCreate a new InkKathe project?"
                );

              if (accepted) {
                create(imported);
              }

              return;
            }

            importNativeProject(
              file.name,
              await file.text()
            );

          } catch (error) {
            window.alert(
              error instanceof Error
                ? error.message
                : "Could not open file"
            );
          }
        }}
      />
    </>
  );
}