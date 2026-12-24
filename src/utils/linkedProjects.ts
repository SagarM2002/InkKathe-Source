import { invoke, isTauri } from "@tauri-apps/api/core";
import type { Project } from "../model";
import { saveProjectAs } from "../model";

export interface LinkedProject { path: string; token: string; savedAt?: number }
const key = "inkkathe.linked-projects.v1";
const folderKey = "inkkathe.default-project-folder.v1";
let links: Record<string, LinkedProject> = {};
try {
  const raw = JSON.parse(localStorage.getItem(key) || "{}");
  if (raw && typeof raw === "object") {
    for (const [id, item] of Object.entries(raw)) {
      const data = item as LinkedProject;
      if (data && typeof data.path === "string" && typeof data.token === "string") links[id] = data;
    }
  }
} catch { /* recovery copies are independent */ }
const errors = new Map<string, string>();
const savedContent = new Map<string, string>();
let queue: Promise<unknown> = Promise.resolve();
let dialogOpen = false;

function change() { window.dispatchEvent(new Event("inkkathe-file-status")); }
function remember() {
  try { localStorage.setItem(key, JSON.stringify(links)); }
  catch { /* retain in-memory link; the recovery snapshot remains intact */ }
  change();
}
function serialize<T>(action: () => Promise<T>): Promise<T> {
  const task = queue.then(action);
  queue = task.catch(() => {});
  return task;
}
function filename(project: Project) {
  return (project.title.replace(/[<>:"/\\|?*\u0000-\u001F]/g, "_").trim().replace(/[. ]+$/, "") || "Untitled screenplay") + ".inkkathe";
}
export function attachOpenedFile(project: Project, path: string, token: string) {
  if (Object.values(links).some(link => link.path === path)) return false;
  links[project.id] = { path, token, savedAt: Date.now() };
  remember();
  return true;
}
export function projectLink(id: string) { return links[id]; }
export function projectFileError(id: string) { return errors.get(id) || ""; }
export function projectDialogOpen() { return dialogOpen; }
export function defaultProjectFolder() {
  try { return localStorage.getItem(folderKey) || ""; } catch { return ""; }
}
export async function chooseDefaultProjectFolder() {
  if (!isTauri()) return "";
  const folder = await invoke<string | null>("choose_project_folder");
  if (folder) localStorage.setItem(folderKey, folder);
  return folder || defaultProjectFolder();
}
export async function showProjectFolder(projectPath?: string) {
  if (!isTauri()) return;
  await invoke("reveal_project_folder", { projectPath: projectPath ?? null });
}
export async function getRecoveryPath() {
  return isTauri() ? invoke<string>("workspace_recovery_path") : "Browser storage";
}
export async function saveLinkedAs(project: Project): Promise<boolean> {
  if (!isTauri()) return saveProjectAs(project);
  if (dialogOpen) return false;
  dialogOpen = true;
  try {
    return await serialize(async () => {
      const content = JSON.stringify(project, null, 2);
      const linked = await invoke<LinkedProject | null>("save_linked_project_as", {
        filename: filename(project), content, defaultFolder: defaultProjectFolder() || null,
      });
      if (!linked) return false;
      // Never autosave two workspace projects to the same selected file.
      for (const [id, other] of Object.entries(links)) {
        if (id !== project.id && other.path.toLowerCase() === linked.path.toLowerCase()) {
          delete links[id]; savedContent.delete(id);
          errors.set(id, "This path was selected for another project. Use Save As to relink.");
        }
      }
      links[project.id] = { ...linked, savedAt: Date.now() };
      savedContent.set(project.id, content);
      errors.delete(project.id);
      remember();
      return true;
    });
  } catch (error) {
    errors.set(project.id, String(error)); change();
    return false;
  } finally { dialogOpen = false; change(); }
}
export async function flushLinkedProjects(projects: Project[]): Promise<boolean> {
  if (!isTauri()) return true;
  return serialize(async () => {
    let ok = true;
    for (const p of projects) {
      const linked = links[p.id];
      if (!linked) continue;
      const content = JSON.stringify(p, null, 2);
      if (savedContent.get(p.id) === content && !errors.has(p.id)) continue;
      try {
        const token = await invoke<string>("write_linked_project", {
          path: linked.path, expected: linked.token, content,
        });
        links[p.id] = { ...linked, token, savedAt: Date.now() };
        savedContent.set(p.id, content);
        errors.delete(p.id);
      } catch (error) {
        errors.set(p.id, String(error));
        ok = false;
      }
    }
    remember();
    return ok;
  });
}
