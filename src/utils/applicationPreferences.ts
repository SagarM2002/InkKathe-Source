export interface ApplicationPreferences {
  theme: "dark" | "light" | "system";
  writingLanguage: "en-IN" | "kn-IN" | "hi-IN" | "ta-IN" | "te-IN" | "ml-IN";
  exportTitlePage: "project" | "yes" | "no";
  exportMarkers: "project" | "yes" | "no";
  watermark: string;
}

const KEY = "take-one.application-preferences.v1";

export const defaultApplicationPreferences:
  ApplicationPreferences = {
    theme: "dark",
    writingLanguage: "en-IN",
    exportTitlePage: "project",
    exportMarkers: "project",
    watermark: "",
  };

export function loadApplicationPreferences():
  ApplicationPreferences {
  try {
    const raw = localStorage.getItem(KEY);

    if (!raw) {
      return { ...defaultApplicationPreferences };
    }

    return {
      ...defaultApplicationPreferences,
      ...JSON.parse(raw),
    };
  } catch {
    return { ...defaultApplicationPreferences };
  }
}

export function applyApplicationPreferences(
  preferences: ApplicationPreferences
) {
  const dark = window.matchMedia(
    "(prefers-color-scheme: dark)"
  ).matches;

  document.documentElement.dataset.takeOneTheme =
    preferences.theme === "system"
      ? dark ? "dark" : "light"
      : preferences.theme;

  document.querySelectorAll(
    ".take-one-screenplay"
  ).forEach(element => {
    element.setAttribute(
      "lang",
      preferences.writingLanguage
    );
  });
}

export function saveApplicationPreferences(
  preferences: ApplicationPreferences
) {
  localStorage.setItem(
    KEY,
    JSON.stringify(preferences)
  );

  applyApplicationPreferences(preferences);
}
