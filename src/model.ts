import { saveNativeBlob } from "./utils/nativeSave";


export type Kind =
  | "Short film"
  | "Feature film"
  | "Series"
  | "Web series"
  | "Instagram series";

export type ElementType =
  | "Action"
  | "Character"
  | "Dialogue"
  | "Parenthetical"
  | "Transition"
  | "Marker";

export type TextStyle =
  | "bold"
  | "italic"
  | "underline"
  | "strike";

export type FormattedRun = {
  text: string;
  styles: TextStyle[];
};

export type Block = {
  id: string;
  type: ElementType;
  text: string;
  formatting?: FormattedRun[];
};

export type Scene = {
  id: string;
  heading: string;
  blocks: Block[];
};

export type Credit = {
  id: string;
  role: string;
  names: string;
};

export type TitlePage = {
  subtitle: string;
  credits: Credit[];
  draft: string;
  contact: string;
  include: boolean;
  printMarkers: boolean;
  coverImage?: string;
  coverImageSize?: "small" | "medium" | "large";
};

export function validCoverImage(value: unknown): value is string {
  return typeof value === "string" && value.length <= 450000 && /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(value);
}

export type Project = {
  id: string;
  title: string;
  author: string;
  kind: Kind;
  updated: number;
  notes: Record<string, string>;
  scenes: Scene[];
  titlePage?: TitlePage;
};

export const uid = (): string => crypto.randomUUID();

export const block = (
  type: ElementType = "Action"
): Block => ({
  id: uid(),
  type,
  text: "",
});

export const scene = (): Scene => ({
  id: uid(),
  heading: "INT. LOCATION - DAY",
  blocks: [block()],
});

export const project = (
  title: string,
  author: string,
  kind: Kind
): Project => ({
  id: uid(),
  title,
  author,
  kind,
  updated: Date.now(),
  notes: {},
  scenes: [scene()],
  titlePage: {
    subtitle: "",
    credits: [
      {
        id: uid(),
        role: "Written by",
        names: author,
      },
    ],
    draft: "",
    contact: "",
    include: true,
    printMarkers: false,
  },
});

export const titlePage = (p: Project): TitlePage =>
  p.titlePage ?? {
    subtitle: "",
    credits: [
      {
        id: "initial-credit",
        role: "Written by",
        names: p.author,
      },
    ],
    draft: "",
    contact: "",
    include: true,
    printMarkers: false,
  };

export const readProjects = (): Project[] => {
  try {
    const data = JSON.parse(
      localStorage.getItem("take-one.projects.v1") || "[]"
    );

    return Array.isArray(data)
      ? data.filter(validProject)
      : [];
  } catch {
    return [];
  }
};

export const saveProjects = (data: Project[]) => {
  localStorage.setItem(
    "take-one.projects.v1",
    JSON.stringify(data)
  );
};

export const elementTypes: ElementType[] = [
  "Action",
  "Character",
  "Dialogue",
  "Parenthetical",
  "Transition",
  "Marker",
];


export async function saveProjectAs(
  p: Project
): Promise<boolean> {
  const filename =
    (
      p.title
        .replace(/[<>:"/\\|?*\u0000-\u001F]/g, "_")
        .trim()
        .replace(/[. ]+$/, "") ||
      "Untitled screenplay"
    ) + ".inkkathe";

  return saveNativeBlob(
    new Blob(
      [JSON.stringify(p, null, 2)],
      {
        type:
          "application/json;charset=utf-8",
      }
    ),
    filename
  );
}

export function download(p: Project): void {
  void saveProjectAs(p).catch(error => {
    window.alert(
      "Could not save the project:\n" +
      String(error)
    );
  });
}


export function validProject(x: unknown): x is Project {
  if (!x || typeof x !== "object") return false;

  const p = x as Project;

  const validTitlePage =
    !p.titlePage ||
    (
      typeof p.titlePage.subtitle === "string" &&
      typeof p.titlePage.draft === "string" &&
      typeof p.titlePage.contact === "string" &&
      typeof p.titlePage.include === "boolean" &&
      typeof p.titlePage.printMarkers === "boolean" &&
      (p.titlePage.coverImage === undefined || validCoverImage(p.titlePage.coverImage)) &&
      (p.titlePage.coverImageSize === undefined || ["small", "medium", "large"].includes(p.titlePage.coverImageSize)) &&
      Array.isArray(p.titlePage.credits) &&
      p.titlePage.credits.every(
        (c) =>
          c &&
          typeof c.id === "string" &&
          typeof c.role === "string" &&
          typeof c.names === "string"
      )
    );

  return (
    typeof p.id === "string" &&
    typeof p.title === "string" &&
    typeof p.author === "string" &&
    [
      "Short film",
      "Feature film",
      "Series",
      "Web series",
      "Instagram series",
    ].includes(p.kind) &&
    typeof p.updated === "number" &&
    !!p.notes &&
    typeof p.notes === "object" &&
    Object.values(p.notes).every(
      (v) => typeof v === "string"
    ) &&
    Array.isArray(p.scenes) &&
    p.scenes.every(
      (s) =>
        s &&
        typeof s.id === "string" &&
        typeof s.heading === "string" &&
        Array.isArray(s.blocks) &&
        s.blocks.every(
          (b) =>
            b &&
            typeof b.id === "string" &&
            elementTypes.includes(b.type) &&
            typeof b.text === "string"
        )
    ) &&
    validTitlePage
  );
}


export const textStyles: TextStyle[] = [
  "bold",
  "italic",
  "underline",
  "strike",
];

export function getFormattedRuns(
  text: string,
  formatting?: FormattedRun[]
): FormattedRun[] {
  const fallback: FormattedRun[] = [
    {
      text,
      styles: [],
    },
  ];

  if (
    !Array.isArray(formatting) ||
    !formatting.length
  ) {
    return fallback;
  }

  if (
    !formatting.every(
      (run) =>
        run &&
        typeof run.text === "string" &&
        Array.isArray(run.styles) &&
        run.styles.every(
          (style) => textStyles.includes(style)
        )
    )
  ) {
    return fallback;
  }

  if (
    formatting
      .map((run) => run.text)
      .join("") !== text
  ) {
    return fallback;
  }

  return formatting.map((run) => ({
    text: run.text,

    styles: [...new Set(run.styles)],
  }));
}
