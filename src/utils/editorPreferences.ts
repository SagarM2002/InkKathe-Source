export type PaperSize = "A4" | "Letter";

export type ScriptFont =
  | "Courier Prime"
  | "Noto Sans Kannada";

export interface EditorPreferences {
  paperSize: PaperSize;
  zoom: number;
  fontSize: number;
  fontFamily: ScriptFont;
  boldHeadings: boolean;
  underlineHeadings: boolean;
  sceneNumbers: boolean;
  pageNumbers: boolean;
}

export const defaultPreferences: EditorPreferences = {
  paperSize: "A4",
  zoom: 100,
  fontSize: 12,
  fontFamily: "Courier Prime",
  boldHeadings: true,
  underlineHeadings: true,
  sceneNumbers: true,
  pageNumbers: true,
};

const STORAGE_KEY = "take-one.editor-preferences.v1";

export function loadEditorPreferences(): EditorPreferences {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);

    if (!raw) return { ...defaultPreferences };

    return {
      ...defaultPreferences,
      ...JSON.parse(raw),
    };
  } catch {
    return { ...defaultPreferences };
  }
}

export function saveEditorPreferences(
  preferences: EditorPreferences
) {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify(preferences)
  );
}

export const paperDimensions = {
  A4: {
    width: "210mm",
    height: "297mm",
  },
  Letter: {
    width: "8.5in",
    height: "11in",
  },
};