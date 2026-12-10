import {
  uid,
  validProject,
  download,
} from "../model";

import type { Project } from "../model";

export type DraftType =
  | "manual"
  | "automatic"
  | "before-restore";

export interface DraftSnapshot {
  id: string;
  projectId: string;
  name: string;
  description: string;
  type: DraftType;
  createdAt: number;
  sceneCount: number;
  wordCount: number;
  project: Project;
}

const DB_NAME = "take-one-history";
const DB_VERSION = 1;
const STORE_NAME = "snapshots";

const AUTO_LIMIT = 30;
const AUTO_INTERVAL = 120000;

let databasePromise:
  | Promise<IDBDatabase>
  | null = null;

function openDatabase(): Promise<IDBDatabase> {
  if (databasePromise) {
    return databasePromise;
  }

  databasePromise = new Promise(
    (resolve, reject) => {
      const request = indexedDB.open(
        DB_NAME,
        DB_VERSION
      );

      request.onupgradeneeded = () => {
        const db = request.result;

        if (
          !db.objectStoreNames.contains(
            STORE_NAME
          )
        ) {
          const store = db.createObjectStore(
            STORE_NAME,
            {
              keyPath: "id",
            }
          );

          store.createIndex(
            "projectId",
            "projectId",
            {
              unique: false,
            }
          );
        }
      };

      request.onsuccess = () => {
        const db = request.result;

        db.onversionchange = () => {
          db.close();
          databasePromise = null;
        };

        resolve(db);
      };

      request.onerror = () => {
        reject(
          request.error ||
          new Error(
            "Could not open draft history."
          )
        );
      };

      request.onblocked = () => {
        reject(
          new Error(
            "Close other InkKathe windows and try again."
          )
        );
      };
    }
  );

  databasePromise.catch(() => {
    databasePromise = null;
  });

  return databasePromise;
}

export function countWords(
  project: Project
): number {
  return project.scenes
    .flatMap((scene) => [
      scene.heading,

      ...scene.blocks
        .filter(
          (block) =>
            block.type !== "Marker"
        )
        .map(
          (block) => block.text
        ),
    ])
    .join(" ")
    .trim()
    .split(/\s+/u)
    .filter(Boolean).length;
}

function cloneProject(
  project: Project
): Project {
  return JSON.parse(
    JSON.stringify(project)
  ) as Project;
}

export function projectSignature(
  project: Project
): string {
  const {
    updated: _updated,
    ...content
  } = project;

  return JSON.stringify(content);
}

function waitForTransaction(
  transaction: IDBTransaction
): Promise<void> {
  return new Promise(
    (resolve, reject) => {
      transaction.oncomplete = () =>
        resolve();

      transaction.onerror = () =>
        reject(
          transaction.error ||
          new Error(
            "Draft storage failed."
          )
        );

      transaction.onabort = () =>
        reject(
          transaction.error ||
          new Error(
            "Draft storage was interrupted."
          )
        );
    }
  );
}

export async function listDrafts(
  projectId: string
): Promise<DraftSnapshot[]> {
  const db = await openDatabase();

  return new Promise(
    (resolve, reject) => {
      const transaction =
        db.transaction(
          STORE_NAME,
          "readonly"
        );

      const index = transaction
        .objectStore(STORE_NAME)
        .index("projectId");

      const request =
        index.getAll(projectId);

      request.onsuccess = () => {
        const drafts =
          request.result as DraftSnapshot[];

        resolve(
          drafts
            .filter(
              (draft) =>
                validProject(
                  draft.project
                )
            )
            .sort(
              (a, b) =>
                b.createdAt -
                a.createdAt
            )
        );
      };

      request.onerror = () =>
        reject(request.error);
    }
  );
}

export async function saveDraft(
  project: Project,
  name: string,
  description = "",
  type: DraftType = "manual"
): Promise<DraftSnapshot> {
  const snapshot: DraftSnapshot = {
    id: uid(),

    projectId: project.id,

    name:
      name.trim() ||
      "Untitled draft",

    description:
      description.trim(),

    type,

    createdAt: Date.now(),

    sceneCount:
      project.scenes.length,

    wordCount:
      countWords(project),

    project:
      cloneProject(project),
  };

  if (!validProject(snapshot.project)) {
    throw new Error(
      "The current project is invalid."
    );
  }

  const db = await openDatabase();

  const transaction =
    db.transaction(
      STORE_NAME,
      "readwrite"
    );

  const completed =
    waitForTransaction(transaction);

  transaction
    .objectStore(STORE_NAME)
    .put(snapshot);

  await completed;

  return snapshot;
}

export async function deleteDraft(
  projectId: string,
  draftId: string
): Promise<void> {
  const drafts =
    await listDrafts(projectId);

  const target = drafts.find(
    (draft) =>
      draft.id === draftId
  );

  if (!target) return;

  const db = await openDatabase();

  const transaction =
    db.transaction(
      STORE_NAME,
      "readwrite"
    );

  const completed =
    waitForTransaction(transaction);

  transaction
    .objectStore(STORE_NAME)
    .delete(draftId);

  await completed;
}

export async function createAutomaticDraft(
  project: Project
): Promise<DraftSnapshot | null> {
  const drafts =
    await listDrafts(project.id);

  const latest = drafts[0];

  if (
    latest &&
    projectSignature(latest.project) ===
      projectSignature(project)
  ) {
    return null;
  }

  const latestAutomatic =
    drafts.find(
      (draft) =>
        draft.type === "automatic"
    );

  if (
    latestAutomatic &&
    Date.now() -
      latestAutomatic.createdAt <
      AUTO_INTERVAL
  ) {
    return null;
  }

  const snapshot =
    await saveDraft(
      project,
      "Automatic checkpoint",
      "Periodic recovery copy",
      "automatic"
    );

  const automaticDrafts = [
    snapshot,

    ...drafts.filter(
      (draft) =>
        draft.type === "automatic"
    ),
  ];

  const expired =
    automaticDrafts.slice(AUTO_LIMIT);

  if (expired.length) {
    const db =
      await openDatabase();

    const transaction =
      db.transaction(
        STORE_NAME,
        "readwrite"
      );

    const completed =
      waitForTransaction(transaction);

    const store =
      transaction.objectStore(
        STORE_NAME
      );

    for (const draft of expired) {
      store.delete(draft.id);
    }

    await completed;
  }

  return snapshot;
}

export async function restoreDraft(
  currentProject: Project,
  snapshot: DraftSnapshot
): Promise<Project> {
  if (
    snapshot.projectId !==
      currentProject.id ||
    snapshot.project.id !==
      currentProject.id ||
    !validProject(snapshot.project)
  ) {
    throw new Error(
      "This draft does not belong to the current project."
    );
  }

  // Preserve the current project before restoration.
  await saveDraft(
    currentProject,

    "Before restoring " + snapshot.name,

    "Safety checkpoint created before restoring an earlier draft.",

    "before-restore"
  );

  const restored =
    cloneProject(snapshot.project);

  return {
    ...restored,

    id: currentProject.id,

    updated: Date.now(),
  };
}

export function exportDraft(
  snapshot: DraftSnapshot
) {
  download({
    ...cloneProject(
      snapshot.project
    ),

    title:
      `${snapshot.project.title} - ${snapshot.name}`,
  });
}