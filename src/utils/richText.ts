import {
  getFormattedRuns,
  textStyles,
} from "../model";

import type {
  FormattedRun,
  TextStyle,
} from "../model";

import type {
  CSSProperties,
} from "react";

export function mergeRuns(
  runs: FormattedRun[]
): FormattedRun[] {
  const result: FormattedRun[] = [];

  for (const run of runs) {
    if (!run.text) continue;

    const styles = textStyles.filter(
      (style) => run.styles.includes(style)
    );

    const previous =
      result[result.length - 1];

    if (
      previous &&
      previous.styles.join(",") ===
        styles.join(",")
    ) {
      previous.text += run.text;
    } else {
      result.push({
        text: run.text,
        styles,
      });
    }
  }

  return result;
}

export function sliceFormatting(
  text: string,
  formatting: FormattedRun[] | undefined,
  start: number,
  end: number
): FormattedRun[] | undefined {
  const runs = getFormattedRuns(
    text,
    formatting
  );

  let position = 0;

  const result: FormattedRun[] = [];

  for (const run of runs) {
    const runStart = position;

    const runEnd =
      position + run.text.length;

    position = runEnd;

    const from = Math.max(
      start,
      runStart
    );

    const to = Math.min(
      end,
      runEnd
    );

    if (to <= from) continue;

    result.push({
      text: run.text.slice(
        from - runStart,
        to - runStart
      ),

      styles: [...run.styles],
    });
  }

  const merged = mergeRuns(result);

  return merged.some(
    (run) => run.styles.length > 0
  )
    ? merged
    : undefined;
}

function plainOrStyled(
  text: string,
  formatting: FormattedRun[] | undefined,
  start: number,
  end: number
): FormattedRun[] {
  if (end <= start) {
    return [];
  }

  return (
    sliceFormatting(
      text,
      formatting,
      start,
      end
    ) || [
      {
        text: text.slice(start, end),
        styles: [],
      },
    ]
  );
}

export function preserveEditedFormatting(
  oldText: string,
  newText: string,
  formatting?: FormattedRun[]
): FormattedRun[] | undefined {
  if (oldText === newText) {
    return formatting;
  }

  if (!formatting?.length) {
    return undefined;
  }

  // Compare grapheme clusters to avoid cutting
  // Kannada characters or combining sequences.

  const segmenter = new Intl.Segmenter(
    undefined,
    {
      granularity: "grapheme",
    }
  );

  const before = Array.from(
    segmenter.segment(oldText),
    (item) => item.segment
  );

  const after = Array.from(
    segmenter.segment(newText),
    (item) => item.segment
  );

  let prefix = 0;

  while (
    prefix < before.length &&
    prefix < after.length &&
    before[prefix] === after[prefix]
  ) {
    prefix++;
  }

  let suffix = 0;

  while (
    suffix < before.length - prefix &&
    suffix < after.length - prefix &&
    before[before.length - 1 - suffix] ===
      after[after.length - 1 - suffix]
  ) {
    suffix++;
  }

  const prefixLength = before
    .slice(0, prefix)
    .join("").length;

  const suffixLength = suffix
    ? before.slice(-suffix).join("").length
    : 0;

  const middle = after
    .slice(
      prefix,
      after.length - suffix
    )
    .join("");

  const result = mergeRuns([
    ...plainOrStyled(
      oldText,
      formatting,
      0,
      prefixLength
    ),

    {
      text: middle,
      styles: [],
    },

    ...plainOrStyled(
      oldText,
      formatting,
      oldText.length - suffixLength,
      oldText.length
    ),
  ]);

  if (
    result.map((run) => run.text).join("") !==
      newText
  ) {
    return undefined;
  }

  return result.some(
    (run) => run.styles.length
  )
    ? result
    : undefined;
}

export function richTextStyle(
  styles: TextStyle[]
): CSSProperties {
  const decorations: string[] = [];

  if (styles.includes("underline")) {
    decorations.push("underline");
  }

  if (styles.includes("strike")) {
    decorations.push("line-through");
  }

  return {
    fontWeight: styles.includes("bold")
      ? 700
      : undefined,

    fontStyle: styles.includes("italic")
      ? "italic"
      : undefined,

    textDecoration: decorations.length
      ? decorations.join(" ")
      : undefined,
  };
}
