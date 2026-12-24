import { useMemo, useState } from "react";

import {
  BookOpen,
  Search,
  PenLine,
  Lightbulb,
  Users,
  Languages,
  Download,
  ShieldCheck,
  Keyboard,
  Film,
  Clapperboard,
  HelpCircle,
  ChevronRight,
  ArrowLeft,
  ArrowRight,
  X,
} from "lucide-react";

import "../styles/userManual.css";

interface Section {
  title: string;
  text?: string;
  steps?: string[];
  table?: string[][];
  note?: string;
}

interface Article {
  id: string;
  category: string;
  title: string;
  description: string;
  icon: typeof BookOpen;
  sections: Section[];
}

const articles: Article[] = [
  {
    id: "update121", category: "Getting started", title: "What's new in 1.2.1", description: "Direct, searchable PDF export", icon: BookOpen,
    sections: [
      { title: "Export PDF directly", text: "Choose Export, PDF, review the options, then select a destination. InkKathe writes a PDF file directly without an operating system print dialog. English, Kannada, Hindi, Tamil, Telugu and Malayalam fonts are embedded. Text is selectable, and title-page cover images remain images. Check the exported layout and mixed-language text in your PDF viewer." }
    ]
  },
  {
    id: "update12", category: "Getting started", title: "What's new in 1.2.0", description: "Project files, covers, language input and story templates", icon: BookOpen,
    sections: [
      { title: "Project files", text: "Save chooses a file on first use and updates it afterward. Save As changes the active file, preserving the old copy. Folder opens its location. Recovery remains separate. If a linked file is edited externally or removed, use Save As." },
      { title: "Cover photo", text: "In Title page, choose a JPG, PNG or WebP under 15 MB. Choose Small, Medium or Large. The photo stays with your project and is included in PDF, HTML and DOCX title pages. Text interchange formats omit it." },
      { title: "Paste screenplay text", text: "Paste plain text using uppercase or known character names on separate lines. Use @NAME: dialogue or @NAME on its own line to mark a speaker explicitly in any script. A blank line separates dialogue from action. Correct ambiguous paragraphs with the direct format buttons." },
      { title: "Beat templates", text: "Choose a structure in Beat Sheet and select Add template. Existing beats are preserved. Story Architecture offers additional film, season, episode and vertical story templates. Treat them as optional prompts." },
      { title: "Reference films", text: "Read four film screenplays and watch the supplied films or teaser via the reference library. Watch requires an internet connection." }
    ]
  },
  {
    id: "welcome",
    category: "Getting started",
    title: "Welcome to InkKathe",
    description:
      "Everything you need to begin your first screenplay.",
    icon: BookOpen,
    sections: [
      {
        title: "Your writing studio",
        text:
          "InkKathe is an offline-first writing studio designed for filmmakers. Develop an idea, build characters, structure a story, write a screenplay and prepare it for production within one application.",
      },
      {
        title: "Create your first project",
        steps: [
          "Open InkKathe Studio.",
          "Select New project.",
          "Enter the project title and writer name.",
          "Choose your film or series format.",
          "Create and open the project.",
          "Select Screenplay from the development sidebar.",
        ],
      },
      {
        title: "Your project formats",
        table: [
          ["Format", "Purpose"],
          ["Short film", "Individual short films"],
          ["Feature film", "Full-length theatrical films"],
          ["Web series", "Season and episode-based writing"],
          ["Instagram series", "Short-form episodic storytelling"],
        ],
      },
      {
        title: "Saving your work",
        text:
          "The first Save (Ctrl+S) lets you select a portable .inkkathe file. Further edits autosave to this file and separately to recovery storage. The workspace header displays the file location; Folder opens its directory. Save As makes a new active copy. Existing projects keep their recovery copy until you choose Save.",
        note:
          "Application Settings shows the actual recovery directory and lets you set a default project folder. Keep independent backups of your .inkkathe files. Browser mode uses local storage and downloads instead of native file linking.",
      },
    ],
  },

  {
    id: "development",
    category: "Story development",
    title: "From idea to screenplay",
    description:
      "Develop your story before writing the first scene.",
    icon: Lightbulb,
    sections: [
      {
        title: "Idea bank",
        text:
          "Collect story concepts, observations, dialogue fragments, situations, images and potential scenes. Ideas do not need to be fully developed before you save them.",
      },
      {
        title: "Story and treatment",
        steps: [
          "Write a clear premise.",
          "Identify your protagonist and central conflict.",
          "Develop a beginning, middle and ending.",
          "Write an expanded treatment.",
          "Review the emotional and dramatic progression.",
        ],
      },
      {
        title: "Characters",
        text:
          "Create character profiles before drafting dialogue. Consider their desires, fears, contradictions, relationships and emotional changes throughout the story.",
      },
      {
        title: "Beat sheet",
        text:
          "Use the beat sheet to organise important dramatic events. Connect beats to screenplay scenes where appropriate.",
      },
      {
        title: "Story architecture",
        text:
          "Choose a structural framework or develop your own. Use the architecture board to plan turning points, character progression and dramatic movement.",
        note:
          "Structural templates are optional writing aids. They are not compulsory rules for storytelling.",
      },
    ],
  },

  {
    id: "editor",
    category: "Screenplay writing",
    title: "Using the screenplay editor",
    description:
      "Learn screenplay elements, scene management and formatting.",
    icon: PenLine,
    sections: [
      {
        title: "Screenplay elements",
        table: [
          ["Element", "Purpose"],
          ["Scene heading", "Location, interior or exterior, and time"],
          ["Action", "Visible or audible events"],
          ["Character", "Name of the speaking character"],
          ["Dialogue", "Words spoken by the character"],
          ["Parenthetical", "Brief delivery or performance instruction"],
          ["Transition", "Editorial transitions such as CUT TO:"],
          ["Marker", "Internal writing or planning annotations"],
        ],
      },
      {
        title: "Writing a scene",
        steps: [
          "Select Screenplay.",
          "Create or select a scene heading.",
          "Enter the location and time of day.",
          "Press Enter to continue writing.",
          "Use Tab or the element selector to change screenplay elements.",
          "Use the scene outline to move between scenes.",
        ],
      },
      {
        title: "Example",
        text:
          "INT. NAVEEN'S HOUSE - NIGHT\n\nNaveen sits at the dining table. The food has gone cold.\n\nNAVEEN\nAre you coming home tonight?",
      },
      {
        title: "Character extensions",
        table: [
          ["Extension", "Meaning"],
          ["V.O.", "Voice-over"],
          ["O.S.", "Off-screen"],
          ["CONT'D", "Continued dialogue"],
        ],
      },
      {
        title: "Dual dialogue",
        text:
          "Use Dual dialogue for two characters speaking simultaneously. Select the relevant dialogue block and use the editor control.",
        note:
          "Review the final PDF and editable exports. The representation of dual dialogue may differ between file formats.",
      },
      {
        title: "Markers and scene outline",
        text:
          "Use markers for reminders, act breaks, revision notes and important story moments. The scene outline provides navigation between screenplay scenes.",
      },
      {
        title: "Preview and pagination",
        text:
          "Use Preview to review the screenplay before exporting. Page guides are editing aids. They should not appear as screenplay text in your exported document.",
      },
    ],
  },

  {
    id: "shortcuts",
    category: "Screenplay writing",
    title: "Keyboard shortcuts",
    description:
      "Write faster using built-in screenplay commands.",
    icon: Keyboard,
    sections: [
      {
        title: "Screenplay elements",
        table: [
          ["Shortcut", "Action"],
          ["Ctrl + 1", "Scene heading"],
          ["Ctrl + 2", "Action"],
          ["Ctrl + 3", "Character"],
          ["Ctrl + 4", "Dialogue"],
          ["Ctrl + 5", "Parenthetical"],
          ["Ctrl + 6", "Transition"],
          ["Ctrl + 7", "Marker"],
          ["Tab", "Next screenplay element"],
          ["Shift + Tab", "Previous screenplay element"],
          ["Enter", "Continue writing"],
          ["Shift + Enter", "Line break"],
        ],
      },
      {
        title: "Text formatting",
        table: [
          ["Shortcut", "Action"],
          ["Ctrl + B", "Bold"],
          ["Ctrl + I", "Italic"],
          ["Ctrl + U", "Underline"],
          ["Ctrl + Shift + X", "Strikethrough"],
          ["Ctrl + Z", "Undo"],
          ["Ctrl + Y", "Redo"],
          ["Ctrl + Shift + Z", "Redo"],
          ["Ctrl + C", "Copy"],
          ["Ctrl + X", "Cut"],
          ["Ctrl + V", "Paste"],
        ],
      },
      {
        title: "Screenplay tools",
        table: [
          ["Shortcut", "Action"],
          ["Ctrl + Shift + D", "Dual dialogue"],
          ["Ctrl + Shift + V", "Voice-over extension"],
          ["Ctrl + Shift + O", "Off-screen extension"],
          ["Ctrl + Shift + C", "Continued dialogue extension"],
        ],
      },
      {
        title: "Multilingual keyboard",
        table: [
          ["Shortcut", "Action"],
          ["Space", "Automatic phonetic conversion when enabled"],
          ["Ctrl + Shift + Space", "Manual conversion in supported paragraphs"],
        ],
        note:
          "Ctrl + Shift + Space is also the original clear-formatting shortcut. In supported paragraphs with an Indian writing language selected, phonetic conversion takes priority. Use the Clear toolbar button to remove formatting.",
      },
    ],
  },

  {
    id: "languages",
    category: "Screenplay writing",
    title: "Multilingual phonetic typing",
    description:
      "Write Kannada, English, Hindi, Tamil, Telugu and Malayalam offline.",
    icon: Languages,
    sections: [
      {
        title: "Select a writing language",
        steps: [
          "Open the screenplay editor.",
          "Locate the language selector in the toolbar.",
          "Choose your writing language.",
          "Enable Auto for automatic word conversion.",
          "Enter phonetic Roman text in an Action or Dialogue paragraph.",
          "Press Space to convert the completed word.",
        ],
      },
      {
        title: "Supported languages",
        table: [
          ["Language", "Writing script"],
          ["English", "English"],
          ["Kannada", "ಕನ್ನಡ"],
          ["Hindi", "हिन्दी"],
          ["Tamil", "தமிழ்"],
          ["Telugu", "తెలుగు"],
          ["Malayalam", "മലയാളം"],
        ],
      },
      {
        title: "Phonetic examples",
        table: [
          ["Language", "Roman input", "Intended output"],
          ["Kannada", "namaskaara", "ನಮಸ್ಕಾರ"],
          ["Kannada", "naanu", "ನಾನು"],
          ["Kannada", "neenu", "ನೀನು"],
          ["Hindi", "namaste", "नमस्ते"],
          ["Tamil", "vaNakkam", "வணக்கம்"],
          ["Telugu", "namaskaaram", "నమస్కారం"],
          ["Malayalam", "namaskaram", "നമസ്കാരം"],
        ],
      },
      {
        title: "Phonetic composer",
        steps: [
          "Place the cursor where you want to insert text.",
          "Open the keyboard icon in the screenplay toolbar.",
          "Enter Roman phonetic text.",
          "Review the converted text.",
          "Select Insert into screenplay.",
        ],
      },
      {
        title: "Changing languages",
        text:
          "Switch to English or disable Auto for Kanglish, Tanglish, Telugu-English, Manglish and Hinglish. This preserves Roman letters. Switch back to your preferred Indian language for conversion. Transliteration is not translation; check names and ambiguous spellings.",
      },
      {
        title: "Important limitations",
        text:
          "The writing engine uses rule-based, case-sensitive transliteration. It does not translate sentences or provide dictionary-based spelling suggestions. Review spelling manually, especially for names and regional vocabulary.",
        note:
          "Use the composer for scene headings and character names. Automatic conversion is limited to supported paragraphs in the main screenplay editor.",
      },
    ],
  },

  {
    id: "formats",
    category: "Film and series",
    title: "Writing short and feature films",
    description:
      "Choose a format and organise your film.",
    icon: Film,
    sections: [
      {
        title: "Short films",
        text:
          "Start with a focused premise. Develop the central character, dramatic situation and ending. Use the beat sheet to determine how much story the intended running time can accommodate.",
      },
      {
        title: "Feature films",
        text:
          "Develop longer character arcs, turning points, subplots and thematic progression. The Story architecture module offers structural planning frameworks, including an interval-oriented approach for Indian films.",
      },
      {
        title: "Estimated duration",
        text:
          "A screenplay page is sometimes used as an approximate minute of screen time. This is only a rough convention. Dialogue-heavy, visual, silent and song-driven sequences can vary considerably.",
      },
      {
        title: "Title page",
        steps: [
          "Open the Title page module.",
          "Enter the film title.",
          "Add writer and other relevant credits.",
          "Enter draft or revision information.",
          "Choose whether to include the title page in export.",
          "Review the exported title page.",
        ],
      },
    ],
  },

  {
    id: "series",
    category: "Film and series",
    title: "Web series and Instagram series",
    description:
      "Manage seasons, episodes and vertical storytelling.",
    icon: Clapperboard,
    sections: [
      {
        title: "Series workspace",
        steps: [
          "Create a Web series or Instagram series project.",
          "Create a season.",
          "Add episodes.",
          "Enter each episode title, synopsis and target duration.",
          "Open an episode to write its independent screenplay.",
        ],
      },
      {
        title: "Series development",
        text:
          "Use the main series project for overall development. Plan the central premise, recurring characters, season arcs and episode progression.",
      },
      {
        title: "Vertical Series Studio",
        text:
          "Plan short-form episodes using aspect ratios such as 9:16. Record scene durations, opening hooks, ending hooks, compositions, sound and continuity notes.",
      },
      {
        title: "Duration planning",
        steps: [
          "Open the episode screenplay.",
          "Create the required scenes.",
          "Open Vertical series studio.",
          "Set the target duration.",
          "Assign a duration to each scene.",
          "Review the total estimated running time.",
        ],
        note:
          "Planning aspect ratios and target durations do not change screenplay document page sizes or automatically control the final film's running time.",
      },
      {
        title: "Backups and episode exports",
        text:
          "Use the parent series project backup to preserve overall development and episode data. Individual episode exports are useful for production and sharing, but should not replace a complete series backup.",
      },
    ],
  },

  {
    id: "collaboration",
    category: "Collaboration",
    title: "Writing with a co-writer",
    description:
      "Understand shared writing and live screenplay sessions.",
    icon: Users,
    sections: [
      {
        title: "Two ways of collaborating",
        table: [
          ["Mode", "Purpose"],
          ["Live collaboration", "Connected shared screenplay editing"],
          ["Co-writer review", "Exchange and review drafts offline"],
        ],
      },
      {
        title: "Live collaboration",
        text:
          "The collaboration module connects to a compatible InkKathe collaboration server. A host and participating writers must connect to the same server and room.",
      },
      {
        title: "Development environment",
        steps: [
          "Open a terminal in the InkKathe source project.",
          "Run npm run collab:live.",
          "Open the collaboration module.",
          "Use ws://localhost:1431 for a local test.",
          "Create a room and test joining it from another local client.",
        ],
        note:
          "This requires the development project and its server dependencies. The standalone desktop installer should not be assumed to include a hosted collaboration service.",
      },
      {
        title: "Returning work to your project",
        text:
          "Review the shared screenplay, download a backup and use the collaboration session's apply or import control to save shared writing into the local project.",
        note:
          "Only share room credentials with intended collaborators. Do not expose the development collaboration server publicly. Offline review is available without running a server.",
      },
    ],
  },

  {
    id: "review",
    category: "Collaboration",
    title: "Reviewing co-writer revisions",
    description:
      "Safely compare original, current and revised screenplays.",
    icon: Users,
    sections: [
      {
        title: "Share a draft",
        steps: [
          "Open Co-writer review.",
          "Download your current native project backup.",
          "Keep a separate copy as the original shared draft.",
          "Send a copy to your co-writer.",
          "Ask your co-writer to import it, edit it and return a native project backup.",
        ],
      },
      {
        title: "Review returned writing",
        steps: [
          "Return to your working project.",
          "Open Co-writer review.",
          "Load the exact original shared draft.",
          "Load the revised draft returned by your co-writer.",
          "Review the screenplay scenes shown.",
          "Accept revisions or retain your local versions.",
        ],
      },
      {
        title: "Revision statuses",
        table: [
          ["Status", "Meaning"],
          ["Ready", "Only the incoming scene changed"],
          ["Conflict", "Both writers changed the same scene"],
          ["New scene", "Incoming draft contains a new scene"],
          ["Deleted scene", "Incoming draft removed a scene"],
          ["Applied", "Current scene matches the proposed revision"],
        ],
      },
      {
        title: "Conflict protection",
        text:
          "When both writers change a scene, review both versions carefully. Accepting the incoming version replaces that scene. A recovery snapshot is created before the revision is applied.",
        note:
          "The review system does not automatically merge individual sentences, character profiles, story documents or scene reordering. The temporary review queue may reset when you leave the module, so keep both backup files.",
      },
    ],
  },

  {
    id: "production",
    category: "Production",
    title: "Director's notes and breakdown",
    description:
      "Prepare your screenplay for the filmmaking process.",
    icon: Clapperboard,
    sections: [
      {
        title: "Director's notes",
        text:
          "Record visual treatment, performance ideas, sound design, staging, emotional intention and filmmaking references for your screenplay.",
      },
      {
        title: "Production breakdown",
        text:
          "Use the production breakdown module to organise practical screenplay requirements, such as locations, characters and scene-related production information.",
      },
      {
        title: "Scene preparation",
        steps: [
          "Review the completed screenplay.",
          "Check scene headings and location consistency.",
          "Identify required cast and production elements.",
          "Record special scene requirements.",
          "Review production notes before sharing with the crew.",
        ],
      },
      {
        title: "Reference screenplay library",
        text:
          "Explore the four included reference screenplays, including PRESENCE, co-written by Prajwal M. Kale and Sagar Manjunatha. Read and study them offline, then use Watch film or Watch teaser to open YouTube in your browser (internet required).",
        note:
          "Reference screenplays remain the work of their respective creators. Inclusion in the library does not grant permission to reproduce or distribute them separately.",
      },
    ],
  },

  {
    id: "exports",
    category: "Files and export",
    title: "Importing and exporting screenplays",
    description:
      "Understand native files and screenplay interchange formats.",
    icon: Download,
    sections: [
      {
        title: "File formats",
        table: [
          ["Extension", "Purpose"],
          [".inkkathe", "Native InkKathe project backup"],
          [".takeone", "Legacy native project file"],
          [".json", "Compatible native project data"],
          [".pdf", "Reading, printing and sharing"],
          [".docx", "Editable word-processing document"],
          [".fdx", "Final Draft-compatible screenplay interchange"],
          [".fountain", "Plain-text screenplay interchange"],
          [".spmd", "Fountain-style Markdown interchange"],
          [".osf", "Open Screenplay Format interchange"],
          [".rtf", "Rich-text document interchange"],
          [".html", "Browser-readable screenplay document"],
        ],
      },
      {
        title: "Export your screenplay",
        steps: [
          "Open the screenplay workspace.",
          "Select Export.",
          "Choose an available file format.",
          "Review export options.",
          "Save the exported file.",
          "Open the file to verify its contents.",
        ],
      },
      {
        title: "Import from another writing application",
        text:
          "Use a supported interchange format such as FDX, Fountain or OSF when moving a screenplay between applications. Import it as a separate project and review screenplay elements before further editing.",
      },
      {
        title: "Which format should I use?",
        table: [
          ["Requirement", "Recommended format"],
          ["Continue in InkKathe", ".inkkathe"],
          ["Send to actors or crew", "PDF"],
          ["Continue in Final Draft", "FDX"],
          ["Plain-text interchange", "Fountain"],
          ["Continue in a word processor", "DOCX"],
        ],
      },
      {
        title: "Compatibility",
        text:
          "File interchange is not guaranteed to preserve every application-specific feature. Check title pages, dual dialogue, formatting, page breaks, revision information and multilingual text after opening an exported file.",
        note:
          "PDF and DOCX are export formats in the current workflow, not guaranteed editable screenplay import formats.",
      },
    ],
  },

  {
    id: "backup",
    category: "Files and export",
    title: "Backups and version history",
    description:
      "Protect your screenplays and recover previous drafts.",
    icon: ShieldCheck,
    sections: [
      {
        title: "Create a backup",
        steps: [
          "Open your project.",
          "Select Backup in the header.",
          "Save the native project file.",
          "Store another copy outside the application.",
        ],
      },
      {
        title: "Restore a backup",
        steps: [
          "Return to the project dashboard.",
          "Use Import project or Open file.",
          "Select the native InkKathe file.",
          "Open the imported project.",
          "Verify the screenplay and development information.",
        ],
      },
      {
        title: "Version history",
        text:
          "Use version history to review available recovery snapshots and previous revisions. Make an external backup before restoring an older draft.",
      },
      {
        title: "Recommended backup routine",
        steps: [
          "Create a native backup at the end of each important writing session.",
          "Keep milestone drafts such as Draft 01 and Draft 02.",
          "Maintain at least one backup on another drive or storage location.",
          "Periodically test that backups open correctly.",
        ],
        note:
          "Automatic recovery and local storage cannot protect against every device failure, accidental data deletion or storage limit.",
      },
    ],
  },

  {
    id: "troubleshooting",
    category: "Help and support",
    title: "Troubleshooting",
    description:
      "Find solutions to common writing and application problems.",
    icon: HelpCircle,
    sections: [
      {
        title: "My project is not saving",
        text:
          "Check the saving indicator. If saving fails, preserve the current project using an external backup before closing the application. Avoid clearing application data.",
      },
      {
        title: "Indian script text appears incorrect",
        steps: [
          "Confirm the selected writing language.",
          "Check your phonetic spelling.",
          "Use the composer to preview converted text.",
          "Check the screenplay preview.",
          "Verify the exported PDF separately.",
        ],
      },
      {
        title: "My screenplay formatting looks different",
        text:
          "Check the assigned screenplay element, paragraph formatting, paper size and preview settings. External writing applications may use different fonts and screenplay layouts.",
      },
      {
        title: "Collaboration will not connect",
        steps: [
          "Verify the collaboration server is running.",
          "Check that the server address is correct.",
          "Verify the room code and required credentials.",
          "Confirm the participating writers can reach the same server.",
          "Use offline co-writer review if the connection is unavailable.",
        ],
      },
      {
        title: "A screenplay file will not open",
        text:
          "Check the actual filename extension. Renaming an unsupported document to .inkkathe does not convert its contents into a native InkKathe project.",
      },
      {
        title: "Report an issue",
        steps: [
          "Record the InkKathe version.",
          "Describe what you were trying to do.",
          "List the steps that reproduce the problem.",
          "Capture the error message.",
          "Use a non-confidential sample project when reporting the issue.",
        ],
      },
    ],
  },

  {
    id: "about",
    category: "Help and support",
    title: "About InkKathe Studio",
    description:
      "The philosophy behind a writing studio for filmmakers.",
    icon: BookOpen,
    sections: [
      {
        title: "InkKathe",
        text:
          "Where cinema begins.",
      },
      {
        title: "Created by Sagar Manjunatha",
        text:
          "InkKathe began with the desire to create an accessible writing environment for filmmakers, particularly those working in Indian languages. Its purpose is to bring story development, screenplay writing and production planning together.",
      },
      {
        title: "Offline-first writing",
        text:
          "The core writing environment is designed to work locally without compulsory cloud accounts. Connected collaboration requires a separate reachable server.",
      },
      {
        title: "User manual edition",
        text:
          "Version 1.2.1. This manual describes the available writing workflow at the time of this update.",
      },
    ],
  },
];

const categories = [
  ...new Set(
    articles.map((article) => article.category)
  ),
];

function ArticleSection({
  section,
}: {
  section: Section;
}) {
  return (
    <section className="ikm-section">

      <h2>{section.title}</h2>

      {section.text && (
        <p className="ikm-paragraph">
          {section.text}
        </p>
      )}

      {section.steps && (
        <ol className="ikm-steps">
          {section.steps.map((step, index) => (
            <li key={index}>
              <span>{index + 1}</span>
              <p>{step}</p>
            </li>
          ))}
        </ol>
      )}

      {section.table && (
        <div className="ikm-table-wrap">
          <table className="ikm-table">

            <thead>
              <tr>
                {section.table[0].map((cell, i) => (
                  <th key={i}>
                    {cell}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {section.table.slice(1).map((row, i) => (
                <tr key={i}>
                  {row.map((cell, j) => (
                    <td key={j}>
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>

          </table>
        </div>
      )}

      {section.note && (
        <div className="ikm-note">
          <ShieldCheck size={18} />
          <p>{section.note}</p>
        </div>
      )}

    </section>
  );
}

export default function UserManual() {
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] =
    useState("welcome");

  const contentRef = useState<HTMLElement | null>(
    null
  );

  const setContent = contentRef[1];

  const results = useMemo(() => {
    const words = query
      .trim()
      .toLocaleLowerCase()
      .split(/\s+/)
      .filter(Boolean);

    if (!words.length) {
      return articles;
    }

    return articles.filter((article) => {
      const searchable = [
        article.title,
        article.category,
        article.description,
        ...article.sections.map(
          (section) => JSON.stringify(section)
        ),
      ]
        .join(" ")
        .toLocaleLowerCase();

      return words.every(
        (word) => searchable.includes(word)
      );
    });
  }, [query]);

  const selected = articles.find(
    (article) => article.id === selectedId
  ) || articles[0];

  const visibleArticle =
    results.find(
      (article) => article.id === selected.id
    ) || results[0];

  const index = visibleArticle
    ? articles.findIndex(
        (article) =>
          article.id === visibleArticle.id
      )
    : -1;

  function navigate(id: string) {
    setSelectedId(id);

    contentRef[0]?.scrollTo({
      top: 0,
      behavior: "auto",
    });
  }

  function navigateFullIndex(id: string) {
    setQuery("");
    navigate(id);
  }

  return (
    <div className="ikm-root">

      <header className="ikm-header">
        <div>
          <span className="ikm-eyebrow">
            INKKATHE STUDIO
          </span>

          <h1>
            <BookOpen size={28} />
            Help Centre
          </h1>

          <p>
            The complete guide to your writing workspace.
          </p>
        </div>

        <span className="ikm-offline">
          <ShieldCheck size={15} />
          Available offline
        </span>
      </header>

      <div className="ikm-search">
        <Search size={20} />

        <input
          autoComplete="off"
          aria-label="Search user manual"
          placeholder="Search features, shortcuts, languages..."
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            contentRef[0]?.scrollTo({
              top: 0,
            });
          }}
        />

        {query && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => setQuery("")}
          >
            <X size={17} />
          </button>
        )}

        <span className="ikm-result-count">
          {results.length} topics
        </span>
      </div>

      <div className="ikm-layout">

        <aside className="ikm-sidebar">
          <span className="ikm-eyebrow">
            USER MANUAL
          </span>

          {categories.map((category) => {
            const items = results.filter(
              (article) =>
                article.category === category
            );

            if (!items.length) {
              return null;
            }

            return (
              <div
                key={category}
                className="ikm-nav-group"
              >
                <h3>{category}</h3>

                {items.map((article) => {
                  const Icon = article.icon;

                  return (
                    <button
                      type="button"
                      key={article.id}
                      className={
                        "ikm-nav-item " +
                        (
                          visibleArticle?.id ===
                          article.id
                            ? "active"
                            : ""
                        )
                      }
                      onClick={() =>
                        navigate(article.id)
                      }
                    >
                      <Icon size={16} />

                      <span>
                        {article.title}
                      </span>

                      <ChevronRight
                        size={13}
                        className="ikm-chevron"
                      />
                    </button>
                  );
                })}

              </div>
            );
          })}

          {results.length === 0 && (
            <p className="ikm-empty-side">
              No matching topics.
            </p>
          )}
        </aside>

        <article
          className="ikm-content"
          ref={setContent}
        >
          {visibleArticle ? (
            <>
              <div className="ikm-breadcrumb">
                User manual
                <ChevronRight size={13} />
                {visibleArticle.category}
              </div>

              <div className="ikm-article-header">
                <div className="ikm-article-icon">
                  <visibleArticle.icon
                    size={30}
                    strokeWidth={1.5}
                  />
                </div>

                <span className="ikm-eyebrow">
                  GUIDE {String(index + 1).padStart(2, "0")}
                </span>

                <h1>{visibleArticle.title}</h1>

                <p>
                  {visibleArticle.description}
                </p>
              </div>

              {visibleArticle.sections.map(
                (section, i) => (
                  <ArticleSection
                    key={visibleArticle.id + "-" + i}
                    section={section}
                  />
                )
              )}

              <div className="ikm-pagination">

                {index > 0 ? (
                  <button
                    type="button"
                    onClick={() =>
                      navigateFullIndex(
                        articles[index - 1].id
                      )
                    }
                  >
                    <ArrowLeft size={18} />

                    <div>
                      <small>PREVIOUS GUIDE</small>
                      <strong>
                        {articles[index - 1].title}
                      </strong>
                    </div>
                  </button>
                ) : <span />}

                {index < articles.length - 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      navigateFullIndex(
                        articles[index + 1].id
                      )
                    }
                  >
                    <div>
                      <small>NEXT GUIDE</small>
                      <strong>
                        {articles[index + 1].title}
                      </strong>
                    </div>

                    <ArrowRight size={18} />
                  </button>
                )}

              </div>
            </>
          ) : (
            <div className="ikm-no-results">
              <Search size={44} />

              <h2>No results found</h2>

              <p>
                Try another word such as Kannada,
                export, dialogue or backup.
              </p>

              <button
                type="button"
                onClick={() => setQuery("")}
              >
                Clear search
              </button>
            </div>
          )}
        </article>
      </div>

      <footer className="ikm-footer">
        <span>
          InkKathe Studio · User Manual 0.27.0
        </span>

        <span>
          Where cinema begins.
        </span>
      </footer>

    </div>
  );
}
