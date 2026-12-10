import { invoke, isTauri } from "@tauri-apps/api/core";
import { validProject, type Project } from "../model";

const KEY = "take-one.projects.v1";

let pending: string | null = null;

let initialization:
  Promise<Project[]> | null = null;
let worker: Promise<boolean> | null = null;

function parseProjects(raw: string): Project[] {
  const data: unknown = JSON.parse(raw);

  if (
    !Array.isArray(data) ||
    !data.every(validProject)
  ) {
    throw new Error("Invalid workspace data");
  }

  const ids = new Set(data.map(project => project.id));

  if (ids.size !== data.length) {
    throw new Error("Duplicate project identities");
  }

  return data;
}

export function queueWorkspaceBackup(
  projects: Project[]
): Promise<boolean> {
  if (!isTauri()) {
    return Promise.resolve(true);
  }

  try {
    pending = JSON.stringify(projects);

    // Never save an invalid workspace snapshot.
    parseProjects(pending);

  } catch (error) {
    console.error(
      "Workspace validation failed:",
      error
    );

    pending = null;

    return Promise.resolve(false);
  }

  if (!worker) {
    worker = (async () => {
      try {
        while (pending !== null) {
          const content = pending;
          pending = null;

          await invoke("save_workspace_snapshot", {
            content,
          });
        }

        return true;

      } catch (error) {
        console.error("Workspace backup failed:", error);
        return false;

      } finally {
        worker = null;
      }
    })();
  }

  return worker;
}

async function restoreWorkspaceInternal(): Promise<Project[]> {
  let local: Project[] | null = null;

  try {
    const raw = localStorage.getItem(KEY);

    if (raw !== null) {
      local = parseProjects(raw);
    }
  } catch (error) {
    console.error("Local workspace needs recovery:", error);
  }

  if (!isTauri()) {
    if (local) return local;

    if (localStorage.getItem(KEY) === null) {
      return [];
    }

    throw new Error("The local workspace is damaged.");
  }

  let foundSnapshot = false;
  let disk: Project[] | null = null;

  for (let index = 0; index < 10; index++) {
    let content: string | null;

    try {
      content = await invoke<string | null>(
        "load_workspace_snapshot",
        { index }
      );
    } catch (error) {
      foundSnapshot = true;
      console.error(error);
      continue;
    }

    if (content === null) break;

    foundSnapshot = true;

    try {
      disk = parseProjects(content);
      break;
    } catch (error) {
      console.error("Invalid recovery snapshot:", error);
    }
  }

  let result: Project[];

  if (local !== null && disk !== null) {
    if (JSON.stringify(local) === JSON.stringify(disk)) {
      result = local;
    } else {
      const useDisk = window.confirm(
        "InkKathe recovery\n\n" +
        "The working copy and disk backup are different.\n\n" +
        "OK: Restore the disk backup.\n" +
        "Cancel: Keep the current working copy."
      );

      result = useDisk ? disk : local;

      // Preserve the other copy before continuing.
      const other = useDisk ? local : disk;

      const protectedCopy = await queueWorkspaceBackup(other);

      if (!protectedCopy) {
        throw new Error(
          "Could not protect the other recovery copy."
        );
      }
    }
  } else if (local !== null) {
    result = local;

  } else if (disk !== null) {
    result = disk;

    window.alert(
      "InkKathe recovered your projects from a disk snapshot."
    );

  } else if (
    foundSnapshot ||
    localStorage.getItem(KEY) !== null
  ) {
    throw new Error(
      "No valid workspace copy could be recovered. " +
      "Existing recovery files have been preserved."
    );

  } else {
    result = [];
  }

  const backedUp = await queueWorkspaceBackup(result);

  if (!backedUp) {
    throw new Error(
      "Unable to initialize desktop workspace storage."
    );
  }

  try {
    localStorage.setItem(KEY, JSON.stringify(result));
  } catch (error) {
    console.error("Local cache could not be written:", error);
  }

  return result;
}


export function restoreWorkspace():
  Promise<Project[]> {
  if (!initialization) {
    initialization =
      restoreWorkspaceInternal().catch(error => {
        initialization = null;
        throw error;
      });
  }

  return initialization;
}

export async function flushWorkspace(
  projects: Project[]
): Promise<boolean> {
  if (!isTauri()) {
    try {
      localStorage.setItem(
        KEY,
        JSON.stringify(projects)
      );

      return true;

    } catch {
      return false;
    }
  }

  return queueWorkspaceBackup(projects);
}
