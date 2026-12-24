// Sanscript is a JavaScript transliteration library.
// @ts-ignore: Some releases do not include TypeScript declarations.
import Sanscript from "@indic-transliteration/sanscript";

export type WritingLanguage =
  | "en"
  | "kn"
  | "hi"
  | "ta"
  | "te"
  | "ml";

export interface LanguageOption {
  id: WritingLanguage;
  name: string;
  nativeName: string;
  scheme: string;
  font: string;
  example: string;
  result: string;
}

export const writingLanguages: LanguageOption[] = [
  {
    id: "en",
    name: "English",
    nativeName: "English",
    scheme: "",
    font: "Courier Prime",
    example: "Hello",
    result: "Hello",
  },
  {
    id: "kn",
    name: "Kannada",
    nativeName: "ಕನ್ನಡ",
    scheme: "kannada",
    font: "Noto Sans Kannada",
    example: "namaskaara",
    result: "ನಮಸ್ಕಾರ",
  },
  {
    id: "hi",
    name: "Hindi",
    nativeName: "हिन्दी",
    scheme: "devanagari",
    font: "Noto Sans Devanagari",
    example: "namaste",
    result: "नमस्ते",
  },
  {
    id: "ta",
    name: "Tamil",
    nativeName: "தமிழ்",
    scheme: "tamil",
    font: "Noto Sans Tamil",
    example: "vaNakkam",
    result: "வணக்கம்",
  },
  {
    id: "te",
    name: "Telugu",
    nativeName: "తెలుగు",
    scheme: "telugu",
    font: "Noto Sans Telugu",
    example: "namaskaaram",
    result: "నమస్కారం",
  },
  { id: "ml", name: "Malayalam", nativeName: "മലയാളം", scheme: "malayalam", font: "Noto Sans Malayalam", example: "namaskaaram", result: "നമസ്കാരം" },
];

const LANGUAGE_KEY =
  "take-one.phonetic-language.v1";

export function loadWritingLanguage():
  WritingLanguage {
  try {
    const saved = localStorage.getItem(
      LANGUAGE_KEY
    );

    if (
      writingLanguages.some(
        language => language.id === saved
      )
    ) {
      return saved as WritingLanguage;
    }
  } catch {
    // Continue using the default language.
  }

  return "kn";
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
    // Storage errors must not prevent writing.
  }
}

export function transliterate(
  text: string,
  language: WritingLanguage
): string {
  if (!text || language === "en") {
    return text;
  }

  const option = writingLanguages.find(
    item => item.id === language
  );

  if (!option || !option.scheme) {
    return text;
  }

  return Sanscript.t(
    text,
    "itrans",
    option.scheme
  ).normalize("NFC");
}

export const phoneticMapping = [
  ["a", "ಅ", "अ", "அ", "అ"],
  ["aa", "ಆ", "आ", "ஆ", "ఆ"],
  ["i", "ಇ", "इ", "இ", "ఇ"],
  ["ii", "ಈ", "ई", "ஈ", "ఈ"],
  ["u", "ಉ", "उ", "உ", "ఉ"],
  ["uu", "ಊ", "ऊ", "ஊ", "ఊ"],
  ["ai", "ಐ", "ऐ", "ஐ", "ఐ"],
  ["au", "ಔ", "औ", "ஔ", "ఔ"],
  ["ka", "ಕ", "क", "க", "క"],
  ["kha", "ಖ", "ख", "க", "ఖ"],
  ["ga", "ಗ", "ग", "க", "గ"],
  ["cha", "ಚ", "च", "ச", "చ"],
  ["ja", "ಜ", "ज", "ஜ", "జ"],
  ["Ta", "ಟ", "ट", "ட", "ట"],
  ["Da", "ಡ", "ड", "ட", "డ"],
  ["Na", "ಣ", "ण", "ண", "ణ"],
  ["ta", "ತ", "त", "த", "త"],
  ["da", "ದ", "द", "த", "ద"],
  ["na", "ನ", "न", "ந", "న"],
  ["pa", "ಪ", "प", "ப", "ప"],
  ["ba", "ಬ", "ब", "ப", "బ"],
  ["ma", "ಮ", "म", "ம", "మ"],
  ["ya", "ಯ", "य", "ய", "య"],
  ["ra", "ರ", "र", "ர", "ర"],
  ["la", "ಲ", "ल", "ல", "ల"],
  ["va", "ವ", "व", "வ", "వ"],
  ["sha", "ಶ", "श", "ஶ", "శ"],
  ["sa", "ಸ", "स", "ஸ", "స"],
  ["ha", "ಹ", "ह", "ஹ", "హ"],
  ["La", "ಳ", "ळ", "ள", "ళ"],
];
