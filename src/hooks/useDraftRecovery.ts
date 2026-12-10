import {
  useEffect,
  useRef,
  useState,
} from "react";

import type { Project } from "../model";

import {
  createAutomaticDraft,
} from "../utils/draftHistory";

export type RecoveryStatus =
  | "ready"
  | "saving"
  | "saved"
  | "error";

export function useDraftRecovery(
  project: Project
) {
  const projectRef =
    useRef(project);

  const [status, setStatus] =
    useState<RecoveryStatus>("ready");

  const [lastRecovery, setLastRecovery] =
    useState<number | null>(null);

  projectRef.current = project;

  useEffect(() => {
    let disposed = false;
    let saving = false;

    setStatus("ready");
    setLastRecovery(null);

    async function checkpoint() {
      if (
        disposed ||
        saving
      ) {
        return;
      }

      saving = true;

      try {
        setStatus("saving");

        const snapshot =
          await createAutomaticDraft(
            projectRef.current
          );

        if (disposed) return;

        if (snapshot) {
          setLastRecovery(
            snapshot.createdAt
          );

          setStatus("saved");
        } else {
          setStatus("ready");
        }
      } catch {
        if (!disposed) {
          setStatus("error");
        }
      } finally {
        saving = false;
      }
    }

    const initialTimer =
      window.setTimeout(
        checkpoint,
        5000
      );

    const timer =
      window.setInterval(
        checkpoint,
        120000
      );

    function onVisibilityChange() {
      if (
        document.visibilityState ===
        "hidden"
      ) {
        void checkpoint();
      }
    }

    document.addEventListener(
      "visibilitychange",
      onVisibilityChange
    );

    return () => {
      disposed = true;

      window.clearTimeout(
        initialTimer
      );

      window.clearInterval(timer);

      document.removeEventListener(
        "visibilitychange",
        onVisibilityChange
      );
    };
  }, [project.id]);

  return {
    status,
    lastRecovery,
  };
}