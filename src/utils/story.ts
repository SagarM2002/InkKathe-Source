
import { uid } from "../model";

export const STORY_KEY = "storyDevelopment.v1";

export const storySections = [
  {
    id: "logline",
    title: "Logline",
    group: "Foundation",
    description:
      "Describe the protagonist, central conflict and stakes in one or two sentences.",
  },
  {
    id: "premise",
    title: "Premise",
    group: "Foundation",
    description:
      "What is the fundamental concept of your film?",
  },
  {
    id: "theme",
    title: "Theme",
    group: "Foundation",
    description:
      "What is the story really about beneath its plot?",
  },
  {
    id: "dramaticQuestion",
    title: "Central dramatic question",
    group: "Foundation",
    description:
      "What question keeps the audience invested until the ending?",
  },
  {
    id: "synopsis",
    title: "Short synopsis",
    group: "Narrative",
    description:
      "Summarize the story from beginning to end.",
  },
  {
    id: "story",
    title: "Detailed story",
    group: "Narrative",
    description:
      "Develop the complete narrative, including its major events and emotional progression.",
  },
  {
    id: "treatment",
    title: "Treatment",
    group: "Narrative",
    description:
      "Describe how the story unfolds on screen in cinematic prose.",
  },
  {
    id: "tone",
    title: "Tone & atmosphere",
    group: "Creative direction",
    description:
      "Explore the emotional texture, rhythm and atmosphere of the film.",
  },
  {
    id: "world",
    title: "Story world",
    group: "Creative direction",
    description:
      "Define the setting, culture, social environment and rules of the story.",
  },
  {
    id: "notes",
    title: "Development notes",
    group: "Creative direction",
    description:
      "Record unresolved questions, writing problems and possible solutions.",
  },
] as const;

export type StorySectionId =
  (typeof storySections)[number]["id"];

export type StorySections =
  Record<StorySectionId, string>;

export interface StoryEntry {
  id: string;
  title: string;
  content: string;
}

export interface StorySnapshot {
  id: string;
  name: string;
  createdAt: string;
  sections: StorySections;
  subplots: StoryEntry[];
  endings: StoryEntry[];
  linkedIdeaIds: string[];
}

export interface StoryData {
  version: 1;
  sections: StorySections;
  subplots: StoryEntry[];
  endings: StoryEntry[];
  linkedIdeaIds: string[];
  snapshots: StorySnapshot[];
  updatedAt: string;
}

export function emptySections(): StorySections {
  return {
    logline: "",
    premise: "",
    theme: "",
    dramaticQuestion: "",
    synopsis: "",
    story: "",
    treatment: "",
    tone: "",
    world: "",
    notes: "",
  };
}

export function createStory(): StoryData {
  return {
    version: 1,
    sections: emptySections(),
    subplots: [],
    endings: [],
    linkedIdeaIds: [],
    snapshots: [],
    updatedAt: new Date().toISOString(),
  };
}

export function createStoryEntry(): StoryEntry {
  return {
    id: uid(),
    title: "",
    content: "",
  };
}

function normalizeSections(
  raw: unknown
): StorySections {
  const result = emptySections();

  if (!raw || typeof raw !== "object") {
    return result;
  }

  const data = raw as Record<string, unknown>;

  for (const section of storySections) {
    if (typeof data[section.id] === "string") {
      result[section.id] =
        data[section.id] as string;
    }
  }

  return result;
}

function normalizeEntries(
  raw: unknown
): StoryEntry[] {
  if (!Array.isArray(raw)) return [];

  return raw.filter(
    (entry): entry is StoryEntry =>
      entry &&
      typeof entry.id === "string" &&
      typeof entry.title === "string" &&
      typeof entry.content === "string"
  );
}

function normalizeIds(raw: unknown): string[] {
  return Array.isArray(raw)
    ? Array.from(
        new Set(
          raw.filter(
            (id): id is string =>
              typeof id === "string"
          )
        )
      )
    : [];
}

function normalizeSnapshots(
  raw: unknown
): StorySnapshot[] {
  if (!Array.isArray(raw)) return [];

  return raw
    .filter(
      (item) =>
        item &&
        typeof item.id === "string" &&
        typeof item.name === "string" &&
        typeof item.createdAt === "string"
    )
    .map((item) => ({
      id: item.id,
      name: item.name,
      createdAt: item.createdAt,
      sections: normalizeSections(item.sections),
      subplots: normalizeEntries(item.subplots),
      endings: normalizeEntries(item.endings),
      linkedIdeaIds: normalizeIds(
        item.linkedIdeaIds
      ),
    }));
}

export function readStory(
  raw?: string
): StoryData {
  if (!raw) return createStory();

  try {
    const data = JSON.parse(raw);

    if (!data || data.version !== 1) {
      return createStory();
    }

    return {
      version: 1,
      sections: normalizeSections(data.sections),
      subplots: normalizeEntries(data.subplots),
      endings: normalizeEntries(data.endings),
      linkedIdeaIds: normalizeIds(
        data.linkedIdeaIds
      ),
      snapshots: normalizeSnapshots(
        data.snapshots
      ),
      updatedAt:
        typeof data.updatedAt === "string"
          ? data.updatedAt
          : new Date().toISOString(),
    };
  } catch {
    return createStory();
  }
}

export function serializeStory(
  data: StoryData
): string {
  return JSON.stringify({
    ...data,
    updatedAt: new Date().toISOString(),
  });
}

export function countWords(text: string): number {
  return text.trim()
    ? text.trim().split(/\s+/u).length
    : 0;
}

export function storyWordCount(
  data: StoryData
): number {
  const content = [
    ...Object.values(data.sections),
    ...data.subplots.map(
      (item) => item.content
    ),
    ...data.endings.map(
      (item) => item.content
    ),
  ];

  return content.reduce(
    (total, text) =>
      total + countWords(text),
    0
  );
}

export function createSnapshot(
  data: StoryData,
  name: string
): StorySnapshot {
  return {
    id: uid(),
    name,
    createdAt: new Date().toISOString(),

    sections: {
      ...data.sections,
    },

    subplots: data.subplots.map(
      (item) => ({ ...item })
    ),

    endings: data.endings.map(
      (item) => ({ ...item })
    ),

    linkedIdeaIds: [
      ...data.linkedIdeaIds,
    ],
  };
}

export function restoreSnapshot(
  data: StoryData,
  snapshot: StorySnapshot
): StoryData {
  return {
    ...data,

    sections: {
      ...snapshot.sections,
    },

    subplots: snapshot.subplots.map(
      (item) => ({ ...item })
    ),

    endings: snapshot.endings.map(
      (item) => ({ ...item })
    ),

    linkedIdeaIds: [
      ...snapshot.linkedIdeaIds,
    ],

    updatedAt: new Date().toISOString(),
  };
}

export function exportStoryText(
  title: string,
  data: StoryData
): string {
  const parts = [
    title.toUpperCase(),
    "STORY DEVELOPMENT",
    "",
  ];

  for (const section of storySections) {
    const content =
      data.sections[section.id].trim();

    if (!content) continue;

    parts.push(
      section.title.toUpperCase(),
      "",
      content,
      "",
      ""
    );
  }

  if (data.subplots.length) {
    parts.push("SUBPLOTS", "");

    data.subplots.forEach((item, index) => {
      parts.push(
        `${index + 1}. ${item.title || "Untitled subplot"}`,
        item.content,
        ""
      );
    });
  }

  if (data.endings.length) {
    parts.push("ALTERNATIVE ENDINGS", "");

    data.endings.forEach((item, index) => {
      parts.push(
        `${index + 1}. ${item.title || "Untitled ending"}`,
        item.content,
        ""
      );
    });
  }

  return parts.join("\n");
}
