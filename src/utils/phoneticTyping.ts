
// Some Sanscript releases do not include TypeScript declarations.
// @ts-ignore
import * as SanscriptModule from "@indic-transliteration/sanscript";

import type { EditorView } from "prosemirror-view";

export type WritingLanguage =
  | "English"
  | "Kannada"
  | "Hindi"
  | "Tamil"
  | "Telugu"
  | "Malayalam";

interface Transliterator {
  t(
    text: string,
    from: string,
    to: string
  ): string;
}

const imported =
  SanscriptModule as unknown as {
    default?: Transliterator;
    t?: Transliterator["t"];
  };

const Sanscript = (
  imported.default || imported
) as Transliterator;

export const writingLanguages: {
  name: WritingLanguage;
  native: string;
  scheme: string;
}[] = [
  {
    name: "English",
    native: "English",
    scheme: "",
  },
  {
    name: "Kannada",
    native: "ಕನ್ನಡ",
    scheme: "kannada",
  },
  {
    name: "Hindi",
    native: "हिन्दी",
    scheme: "devanagari",
  },
  {
    name: "Tamil",
    native: "தமிழ்",
    scheme: "tamil",
  },
  {
    name: "Telugu",
    native: "తెలుగు",
    scheme: "telugu",
  },
  { name: "Malayalam", native: "മലയാളം", scheme: "malayalam" },
];

export const LANGUAGE_KEY =
  "inkkathe.writing-language.v1";

export function loadWritingLanguage(): WritingLanguage {
  try {
    const saved = localStorage.getItem(
      LANGUAGE_KEY
    );

    const language = writingLanguages.find(
      (item) => item.name === saved
    );

    return language?.name || "English";
  } catch {
    return "English";
  }
}

export function saveWritingLanguage(
  language: WritingLanguage
) {
  try {
    localStorage.setItem(
      LANGUAGE_KEY,
      language
    );
  } catch {
    // Continue without saving the preference.
  }
}

/**
 * Convert Roman phonetic text into an Indian script.
 *
 * ITRANS is case-sensitive.
 * Examples:
 * aa = long vowel
 * T = retroflex consonant
 * N = retroflex nasal
 * sh = palatal sh
 */
export function rawTransliterate(
  text: string,
  language: WritingLanguage
): string {
  if (
    !text ||
    language === "English"
  ) {
    return text;
  }

  const config = writingLanguages.find(
    (item) => item.name === language
  );

  if (!config?.scheme) {
    return text;
  }

  try {
    const result = Sanscript.t(
      text,
      "itrans",
      config.scheme
    );

    return result.normalize("NFC");
  } catch {
    return text;
  }
}

const DICTIONARY_KEY = "inkkathe.phonetic-dictionary.v1";

const common: Partial<Record<WritingLanguage, Record<string, string>>> = {
  Kannada: {
    sagar: "ಸಾಗರ್", manjunatha: "ಮಂಜುನಾಥ", naveen: "ನವೀನ್",
    bindhu: "ಬಿಂದು", bindu: "ಬಿಂದು", karthik: "ಕಾರ್ತಿಕ್",
    prajwal: "ಪ್ರಜ್ವಲ್", kannada: "ಕನ್ನಡ", namaskara: "ನಮಸ್ಕಾರ",
    namaskaara: "ನಮಸ್ಕಾರ", hegiddira: "ಹೇಗಿದ್ದೀರಾ",
    nanu: "ನಾನು", naanu: "ನಾನು", neenu: "ನೀನು", ninu: "ನೀನು",
    illa: "ಇಲ್ಲ", ide: "ಇದೆ", mane: "ಮನೆ", kathe: "ಕಥೆ",
    preethi: "ಪ್ರೀತಿ", sneha: "ಸ್ನೇಹ", radhika: "ರಾಧಿಕಾ",
    madhav: "ಮಾಧವ್", ivattu: "ಇವತ್ತು", barthiya: "ಬರ್ತೀಯಾ",
    gothilla: "ಗೊತ್ತಿಲ್ಲ", tumba: "ತುಂಬಾ", kelasa: "ಕೆಲಸ",
  },
  Hindi: { namaste: "नमस्ते", sagar: "सागर", hindi: "हिंदी", shukriya: "शुक्रिया" },
  Tamil: { vanakkam: "வணக்கம்", tamil: "தமிழ்", nandri: "நன்றி", sagar: "சாகர்" },
  Malayalam: { namaskaram: "നമസ്കാരം", malayalam: "മലയാളം", sukhamano: "സുഖമാണോ", nanni: "നന്ദി", sagar: "സാഗർ" },
  Telugu: { namaskaram: "నమస్కారం", telugu: "తెలుగు", sagar: "సాగర్" },
};

function dictionary(): Record<string, string> {
  try {
    const data = JSON.parse(localStorage.getItem(DICTIONARY_KEY) || "{}");
    return data && typeof data === "object" && !Array.isArray(data) ? data : {};
  } catch { return {}; }
}
function dictionaryKey(language: WritingLanguage, roman: string) {
  return language + ":" + roman;
}
export function rememberSpelling(language: WritingLanguage, roman: string, spelling: string): boolean {
  if (language === "English" || !/^[A-Za-z]+$/.test(roman) || !spelling.trim() || /\s/.test(spelling.trim())) return false;
  try {
    localStorage.setItem(DICTIONARY_KEY, JSON.stringify({
      ...dictionary(), [dictionaryKey(language, roman)]: spelling.trim().normalize("NFC")
    }));
    return true;
  } catch { return false; }
}
export function spellingChoices(roman: string, language: WritingLanguage): string[] {
  if (!roman || language === "English") return roman ? [roman] : [];
  const lower = roman.toLowerCase();
  const learned = dictionary()[dictionaryKey(language, roman)];
  const known = common[language]?.[lower];
  const variants = [roman, lower, lower.replace(/ee/g,"ii").replace(/oo/g,"uu"),
    lower.replace(/a/g,"aa"), lower.replace(/n/g,"N"), lower + "a"];
  return [...new Set([learned, known, ...variants.map(word => rawTransliterate(word, language)), roman]
    .filter((value): value is string => typeof value === "string" && !!value))];
}
export function transliterate(text: string, language: WritingLanguage): string {
  if (language === "English") return text;
  return text.replace(/[A-Za-z~]+/g, word => spellingChoices(word, language)[0] || word);
}
export const referenceKeys = [
  "a","aa","i","ii","u","uu","RRi","e","ai","o","au",
  "ka","kha","ga","gha","~Na","cha","Cha","ja","jha","~na",
  "Ta","Tha","Da","Dha","Na","ta","tha","da","dha","na",
  "pa","pha","ba","bha","ma","ya","ra","la","va","sha","Sha","sa","ha","La",
  "k","kka","tra","kSha","j~na","aM","aH"
];
export function previousRoman(editor: EditorView) {
  const { selection } = editor.state;
  if (!selection.empty || !selection.$from.parent.isTextblock) return null;
  const { $from } = selection;
  const preceding = $from.parent.textBetween(0, $from.parentOffset, "\n", "\uFFFC");
  const match = /(?:^|[^A-Za-z~])([A-Za-z~]+)([,.!?;:]?)$/.exec(preceding);
  return match ? { word: match[1], punctuation: match[2], from: $from.pos - match[1].length - match[2].length, to: $from.pos } : null;
}
export function choosePreviousWord(editor: EditorView, roman: string, spelling: string): boolean {
  const token = previousRoman(editor);
  if (!editor.editable || editor.composing || !token || token.word !== roman) return false;
  editor.dispatch(editor.state.tr.insertText(spelling + token.punctuation + " ", token.from, token.to).scrollIntoView());
  editor.focus();
  return true;
}

/**
 * Converts the word immediately before the cursor.
 * Only operates within the current paragraph.
 */
export function convertPreviousWord(
  editor: EditorView,
  language: WritingLanguage,
  appendSpace = false
): boolean {
  if (
    language === "English" ||
    editor.composing ||
    editor.isDestroyed
  ) {
    return false;
  }

  const { state } = editor;
  const { selection } = state;

  if (!selection.empty) {
    return false;
  }

  const { $from } = selection;

  if (!$from.parent.isTextblock) {
    return false;
  }

  const precedingText =
    $from.parent.textBetween(
      0,
      $from.parentOffset,
      "\n",
      "\uFFFC"
    );

  const match =
    /(?:^|[\s(])([A-Za-z~]+)([,.!?;:]?)$/.exec(
      precedingText
    );

  if (!match) {
    return false;
  }

  const word = match[1];
  const punctuation = match[2] || "";

  const converted = transliterate(
    word,
    language
  );

  if (converted === word) {
    return false;
  }

  const from =
    $from.pos -
    word.length -
    punctuation.length;

  const to = $from.pos;

  editor.dispatch(
    state.tr
      .insertText(
        converted +
          punctuation +
          (appendSpace ? " " : ""),
        from,
        to
      )
      .scrollIntoView()
  );

  return true;
}

/**
 * Explicitly inserts composed text into any
 * screenplay element, including scene headings.
 */
export function insertPhoneticText(
  editor: EditorView,
  text: string,
  language: WritingLanguage
): boolean {
  if (
    editor.isDestroyed ||
    !editor.editable ||
    editor.composing ||
    !text.trim()
  ) {
    return false;
  }

  const { state } = editor;
  const { from, to, $from, $to } =
    state.selection;

  // Avoid replacing multiple screenplay elements.
  if (
    !$from.sameParent($to) ||
    !$from.parent.isTextblock
  ) {
    return false;
  }

  const converted = transliterate(
    text,
    language
  );

  if (!converted) {
    return false;
  }

  editor.dispatch(
    state.tr
      .insertText(converted, from, to)
      .scrollIntoView()
  );

  editor.focus();

  return true;
}
