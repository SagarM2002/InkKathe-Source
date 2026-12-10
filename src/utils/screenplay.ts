import type { Scene } from "../model";

export type ScreenplayKind =
  | "Heading"
  | "Action"
  | "Character"
  | "Dialogue"
  | "Parenthetical"
  | "Transition"
  | "Marker";

export interface Suggestion {
  label: string;
  value: string;
  category: string;
}

export const screenplayKinds: ScreenplayKind[] = [
  "Heading",
  "Action",
  "Character",
  "Dialogue",
  "Parenthetical",
  "Transition",
  "Marker",
];

export const elementLabels: Record<ScreenplayKind, string> = {
  Heading: "Scene Heading",
  Action: "Action",
  Character: "Character",
  Dialogue: "Dialogue",
  Parenthetical: "Parenthetical",
  Transition: "Transition",
  Marker: "Narrative Marker",
};

export const nextElement: Record<ScreenplayKind, ScreenplayKind> = {
  Heading: "Action",
  Action: "Action",
  Character: "Dialogue",
  Dialogue: "Action",
  Parenthetical: "Dialogue",
  Transition: "Heading",
  Marker: "Action",
};

export const scenePrefixes = [
  "INT.",
  "EXT.",
  "INT./EXT.",
  "EXT./INT.",
  "I/E.",
];

export const timeOfDay = [
  "DAY",
  "NIGHT",
  "MORNING",
  "AFTERNOON",
  "EVENING",
  "DAWN",
  "DUSK",
  "CONTINUOUS",
  "LATER",
  "SAME TIME",
  "MOMENTS LATER",
  "ಬೆಳಗ್ಗೆ",
  "ಮಧ್ಯಾಹ್ನ",
  "ಸಂಜೆ",
  "ರಾತ್ರಿ",
  "ಮುಂಜಾನೆ",
  "ಅದೇ ಸಮಯದಲ್ಲಿ",
];

export const characterExtensions = [
  "V.O.",
  "O.S.",
  "O.C.",
  "CONT'D",
  "FILTERED",
  "PRE-LAP",
  "ON PHONE",
];

export const transitions = [
  "CUT TO:",
  "FADE IN:",
  "FADE OUT.",
  "DISSOLVE TO:",
  "MATCH CUT TO:",
  "SMASH CUT TO:",
  "JUMP CUT TO:",
  "HARD CUT TO:",
  "CUT TO BLACK.",
  "INTERCUT:",
  "THE END",
];

export const narrativeMarkers = [
  "PROLOGUE",
  "ACT I",
  "ACT II",
  "ACT III",
  "CHAPTER",
  "INTERVAL",
  "SONG",
  "MONTAGE",
  "FLASHBACK",
  "FLASHFORWARD",
  "SETUP",
  "PAYOFF",
  "TURNING POINT",
  "MIDPOINT",
  "CLIMAX",
  "EPILOGUE",
  "CUSTOM MARKER",
];

export function cleanSceneHeading(
  text: string
): string {
  return text.replace(
    /^\s*(?:\d+[.)]\s*)+(?=(?:INT\.|EXT\.|I\/E\.))/i,
    ""
  );
}

export function normalizeElement(
  kind: ScreenplayKind,
  text: string
): string {
  if (
    kind === "Heading" ||
    kind === "Character" ||
    kind === "Transition"
  ) {
    return text.toUpperCase();
  }

  return text;
}

export function isSceneHeading(text: string): boolean {
  return /^(INT\.\/EXT\.|EXT\.\/INT\.|INT\.|EXT\.|I\/E\.)\s/i.test(
    text.trim()
  );
}

export function cleanCharacterName(text: string): string {
  return text
    .replace(/(?:\s*\^)+\s*$/u, "")
    .replace(/(?:\s*\([^)]*\)\s*)+$/, "")
    .trim()
    .toUpperCase();
}

export function getLocations(scenes: Scene[]): string[] {
  const locations = new Set<string>();

  for (const scene of scenes) {
    const match = cleanSceneHeading(
      scene.heading
    )
      .trim()
      .toUpperCase()
      .match(
        /^(?:INT\.\/EXT\.|EXT\.\/INT\.|INT\.|EXT\.|I\/E\.)\s+(.*)$/
      );

    if (!match) continue;

    const location = match[1]
      .split(/\s+[-–—]\s+|\s+[-–—]$/)[0]
      .trim();

    if (location) {
      locations.add(location);
    }
  }

  return [...locations].sort();
}

export function getCharacters(
  scenes: Scene[]
): string[] {
  const names = new Set<string>();

  for (const scene of scenes) {
    for (const block of scene.blocks) {
      if (block.type !== "Character") continue;

      const name = cleanCharacterName(block.text);

      if (name) {
        names.add(name);
      }
    }
  }

  return [...names].sort();
}

function filterSuggestions(
  items: string[],
  query: string,
  category: string,
  makeValue: (item: string) => string
): Suggestion[] {
  const search = query.trim().toUpperCase();

  return [...new Set(items)]
    .filter((item) =>
      item.toUpperCase().includes(search)
    )
    .sort((a, b) => {
      const aStarts = a.toUpperCase().startsWith(search);
      const bStarts = b.toUpperCase().startsWith(search);

      return Number(bStarts) - Number(aStarts)
        || a.localeCompare(b);
    })
    .map((item) => ({
      label: item,
      value: makeValue(item),
      category,
    }))
    .slice(0, 8);
}

export function readCharacterNames(
  raw?: string
): string[] {
  if (!raw) return [];

  try {
    const data: unknown = JSON.parse(raw);

    if (!Array.isArray(data)) return [];

    const names = data
      .filter(
        (item) =>
          item &&
          typeof item.name === "string"
      )
      .map((item) =>
        cleanCharacterName(item.name)
      )
      .filter(Boolean);

    return [...new Set<string>(names)];
  } catch {
    return [];
  }
}

export function getSuggestions(
  kind: ScreenplayKind,
  text: string,
  scenes: Scene[],
  bibleCharacters: string[] = []
): Suggestion[] {
  const query = text.toUpperCase();

  if (kind === "Character") {
    const extensionMatch = query.match(
      /^(.*?)\s*\(([^()]*)$/
    );

    if (
      extensionMatch &&
      extensionMatch[1].trim()
    ) {
      const character = extensionMatch[1].trim();

      return filterSuggestions(
        characterExtensions,
        extensionMatch[2],
        "Character extension",
        (extension) =>
          `${character} (${extension})`
      );
    }

    const scriptCharacters =
      getCharacters(scenes);

    const allCharacters = [
      ...new Set([
        ...bibleCharacters,
        ...scriptCharacters,
      ]),
    ];

    return filterSuggestions(
      allCharacters,
      query,
      "Character",
      (name) => name
    )
      .filter((item) => item.value !== query)
      .map((item) => ({
        ...item,
        category: bibleCharacters.includes(item.value)
          ? "Character Bible"
          : "Screenplay",
      }));
  }

  if (kind === "Transition") {
    return filterSuggestions(
      transitions,
      query,
      "Transition",
      (item) => item
    ).filter((item) => item.value !== query);
  }

  if (kind === "Marker") {
    return filterSuggestions(
      narrativeMarkers,
      query,
      "Narrative marker",
      (item) => item
    ).filter((item) => item.value !== query);
  }

  if (kind !== "Heading") return [];

  const prefixMatch = query.match(
    /^(INT\.\/EXT\.|EXT\.\/INT\.|INT\.|EXT\.|I\/E\.)(?:\s+(.*))?\s*$/
  );

  if (!prefixMatch) {
    const prefixes = filterSuggestions(
      scenePrefixes,
      query,
      "Scene type",
      (item) => `${item} `
    );

    const headings = filterSuggestions(
      scenes
        .map((scene) =>
          scene.heading.trim().toUpperCase()
        )
        .filter(Boolean),
      query,
      "Previous scene heading",
      (item) => item
    );

    return [...prefixes, ...headings]
      .filter((item) => item.value !== query)
      .slice(0, 8);
  }

  const prefix = prefixMatch[1];
  const remaining = prefixMatch[2] || "";

  const separator = remaining.lastIndexOf(" -");

  if (separator !== -1) {
    const location = remaining
      .slice(0, separator)
      .trim();

    const timeQuery = remaining
      .slice(separator + 2)
      .trim();

    return filterSuggestions(
      timeOfDay,
      timeQuery,
      "Time of day",
      (item) =>
        `${prefix} ${location} - ${item}`
    ).filter((item) => item.value !== query);
  }

  return filterSuggestions(
    getLocations(scenes),
    remaining,
    "Previously used location",
    (item) => `${prefix} ${item} - `
  );
}