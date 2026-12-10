import type {
  Block,
} from "../model";

export const PAGE_BREAK_MARKER =
  "PAGE BREAK";

export function isPageBreak(
  block: Pick<Block, "type" | "text">
): boolean {
  return (
    block.type === "Marker" &&
    block.text.trim().toUpperCase() ===
      PAGE_BREAK_MARKER
  );
}

export function continuationCue(
  text: string
): string {
  const cleaned = text
    .replace(/(?:\s*\^)+\s*$/u, "")
    .trim();

  if (
    /\(CONT['’]?D\)\s*$/iu.test(cleaned)
  ) {
    return cleaned;
  }

  return cleaned + " (CONT'D)";
}
