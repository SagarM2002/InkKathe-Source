
import { uid } from "../model";

export const ideaCategories = [
  "Story Concept",
  "Scene Idea",
  "Dialogue",
  "Character",
  "Theme",
  "Conflict",
  "Twist",
  "Ending",
  "Research",
  "Visual Reference",
  "Music & Sound",
  "Miscellaneous",
] as const;

export const ideaStatuses = [
  "Raw Idea",
  "Developing",
  "Ready",
  "Used",
  "Archived",
] as const;

export type IdeaCategory =
  (typeof ideaCategories)[number];

export type IdeaStatus =
  (typeof ideaStatuses)[number];

export interface Idea {
  id: string;
  title: string;
  content: string;
  category: IdeaCategory;
  status: IdeaStatus;
  tags: string[];
  reference: string;
  favorite: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface IdeaBankData {
  version: 1;
  ideas: Idea[];
}

export const IDEA_BANK_KEY = "ideaBank.v1";

export const categoryColors:
  Record<IdeaCategory, string> = {
    "Story Concept": "#c6a779",
    "Scene Idea": "#829bbd",
    Dialogue: "#a5a1d2",
    Character: "#91b8a1",
    Theme: "#cba0ae",
    Conflict: "#c18d80",
    Twist: "#b5a2cf",
    Ending: "#c5b58a",
    Research: "#8caeb6",
    "Visual Reference": "#9f9bc4",
    "Music & Sound": "#b2b98b",
    Miscellaneous: "#aaaaaa",
  };

export function createIdea(
  category: IdeaCategory = "Story Concept"
): Idea {
  const now = new Date().toISOString();

  return {
    id: uid(),
    title: "",
    content: "",
    category,
    status: "Raw Idea",
    tags: [],
    reference: "",
    favorite: false,
    createdAt: now,
    updatedAt: now,
  };
}

export function readIdeaBank(
  raw?: string
): Idea[] {
  if (!raw) return [];

  try {
    const data: IdeaBankData =
      JSON.parse(raw);

    if (
      data.version !== 1 ||
      !Array.isArray(data.ideas)
    ) {
      return [];
    }

    return data.ideas.filter((idea) =>
      idea &&
      typeof idea.id === "string" &&
      typeof idea.title === "string" &&
      typeof idea.content === "string" &&
      ideaCategories.includes(idea.category) &&
      ideaStatuses.includes(idea.status) &&
      Array.isArray(idea.tags) &&
      idea.tags.every(
        (tag) => typeof tag === "string"
      ) &&
      typeof idea.reference === "string" &&
      typeof idea.favorite === "boolean" &&
      typeof idea.createdAt === "string" &&
      typeof idea.updatedAt === "string"
    );
  } catch {
    return [];
  }
}

export function serializeIdeaBank(
  ideas: Idea[]
): string {
  const data: IdeaBankData = {
    version: 1,
    ideas,
  };

  return JSON.stringify(data);
}

export function duplicateIdea(
  idea: Idea
): Idea {
  const now = new Date().toISOString();

  return {
    ...idea,
    id: uid(),
    title: `${idea.title || "Untitled idea"} (Copy)`,
    tags: [...idea.tags],
    createdAt: now,
    updatedAt: now,
  };
}

export function parseTags(
  value: string
): string[] {
  return Array.from(
    new Set(
      value
        .split(",")
        .map((tag) => tag.trim())
        .filter(Boolean)
    )
  );
}

export function wordCount(
  text: string
): number {
  return text.trim()
    ? text.trim().split(/\s+/u).length
    : 0;
}

export function matchesIdea(
  idea: Idea,
  query: string
): boolean {
  const normalized = query
    .trim()
    .normalize("NFC")
    .toLocaleLowerCase();

  if (!normalized) return true;

  const searchable = [
    idea.title,
    idea.content,
    idea.category,
    idea.status,
    idea.reference,
    ...idea.tags,
  ]
    .join(" ")
    .normalize("NFC")
    .toLocaleLowerCase();

  return searchable.includes(normalized);
}

export function formatDate(
  value: string
): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  return date.toLocaleDateString(
    "en-IN",
    {
      day: "numeric",
      month: "short",
      year: "numeric",
    }
  );
}
