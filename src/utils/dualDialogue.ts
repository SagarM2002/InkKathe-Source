import type { Block } from "../model";
import type { Command } from "prosemirror-state";

import { sliceFormatting } from "./richText";

export interface SingleDialogueBlock {
  kind: "single";
  block: Block;
}

export interface DualDialogueBlock {
  kind: "dual";
  left: Block[];
  right: Block[];
}

export type DialogueGroup =
  | SingleDialogueBlock
  | DualDialogueBlock;

const dualMarkerPattern = /(?:\s*\^)+\s*$/u;

export function hasDualMarker(
  text: string
): boolean {
  return dualMarkerPattern.test(text);
}

export function cleanDualCue(
  block: Block
): Block {
  if (
    block.type !== "Character" ||
    !hasDualMarker(block.text)
  ) {
    return block;
  }

  const text = block.text.replace(
    dualMarkerPattern,
    ""
  );

  return {
    ...block,
    text,

    formatting: sliceFormatting(
      block.text,
      block.formatting,
      0,
      text.length
    ),
  };
}

function speechEnd(
  blocks: Block[],
  start: number
): number {
  if (
    blocks[start]?.type !== "Character"
  ) {
    return start;
  }

  let end = start + 1;

  while (
    end < blocks.length &&
    (
      blocks[end].type === "Parenthetical" ||
      blocks[end].type === "Dialogue"
    )
  ) {
    end++;
  }

  return end;
}

function validSpeech(
  blocks: Block[]
): boolean {
  return (
    blocks[0]?.type === "Character" &&
    cleanDualCue(
      blocks[0]
    ).text.trim().length > 0 &&
    blocks.some(
      (block) =>
        block.type === "Dialogue" &&
        block.text.trim().length > 0
    )
  );
}

export function groupDialogue(
  blocks: Block[]
): DialogueGroup[] {
  const result: DialogueGroup[] = [];

  let index = 0;

  while (index < blocks.length) {
    const current = blocks[index];

    if (
      current.type !== "Character" ||
      hasDualMarker(current.text)
    ) {
      result.push({
        kind: "single",

        block: cleanDualCue(current),
      });

      index++;

      continue;
    }

    const secondStart = speechEnd(
      blocks,
      index
    );

    const secondCue =
      blocks[secondStart];

    if (
      secondCue?.type === "Character" &&
      hasDualMarker(secondCue.text)
    ) {
      const secondEnd = speechEnd(
        blocks,
        secondStart
      );

      const left = blocks.slice(
        index,
        secondStart
      );

      const right = blocks.slice(
        secondStart,
        secondEnd
      );

      if (
        validSpeech(left) &&
        validSpeech(right)
      ) {
        result.push({
          kind: "dual",

          left: left.map(cleanDualCue),

          right: right.map(cleanDualCue),
        });

        index = secondEnd;

        continue;
      }
    }

    result.push({
      kind: "single",

      block: cleanDualCue(current),
    });

    index++;
  }

  return result;
}

export const toggleDualDialogue: Command = (
  state,
  dispatch
) => {
  const entries: {
    position: number;
    size: number;
    kind: string;
    text: string;
  }[] = [];

  state.doc.forEach(
    (node, position) => {
      entries.push({
        position,

        size: node.nodeSize,

        kind: String(
          node.attrs.kind || ""
        ),

        text: node.textBetween(
          0,
          node.content.size,
          "\n",
          "\n"
        ),
      });
    }
  );

  const cursor =
    state.selection.$from;

  if (cursor.depth < 1) {
    return false;
  }

  const currentPosition =
    cursor.before(1);

  let index = entries.findIndex(
    (entry) =>
      entry.position === currentPosition
  );

  if (index < 0) {
    return false;
  }

  while (
    index > 0 &&
    (
      entries[index].kind === "Dialogue" ||
      entries[index].kind === "Parenthetical"
    )
  ) {
    index--;
  }

  const cue = entries[index];

  if (
    cue.kind !== "Character"
  ) {
    return false;
  }

  // Remove existing dual dialogue.
  // Also removes duplicate caret markers.

  if (hasDualMarker(cue.text)) {
    const match = cue.text.match(
      dualMarkerPattern
    );

    if (
      !match ||
      match.index === undefined
    ) {
      return false;
    }

    if (dispatch) {
      dispatch(
        state.tr
          .delete(
            cue.position + 1 + match.index,

            cue.position + cue.size - 1
          )
          .scrollIntoView()
      );
    }

    return true;
  }

  if (!cue.text.trim()) {
    return false;
  }

  // Locate the preceding speech.

  let previous = index - 1;

  let previousHasDialogue = false;

  while (
    previous >= 0 &&
    (
      entries[previous].kind === "Dialogue" ||
      entries[previous].kind === "Parenthetical"
    )
  ) {
    if (
      entries[previous].kind === "Dialogue" &&
      entries[previous].text.trim()
    ) {
      previousHasDialogue = true;
    }

    previous--;
  }

  if (
    previous < 0 ||
    entries[previous].kind !== "Character" ||
    hasDualMarker(
      entries[previous].text
    ) ||
    !entries[previous].text.trim() ||
    !previousHasDialogue
  ) {
    return false;
  }

  // Confirm that the current character
  // also has dialogue.

  let next = index + 1;

  let currentHasDialogue = false;

  while (
    next < entries.length &&
    (
      entries[next].kind === "Dialogue" ||
      entries[next].kind === "Parenthetical"
    )
  ) {
    if (
      entries[next].kind === "Dialogue" &&
      entries[next].text.trim()
    ) {
      currentHasDialogue = true;
    }

    next++;
  }

  if (!currentHasDialogue) {
    return false;
  }

  // Prevent overlapping dialogue pairs.

  if (
    entries[next]?.kind === "Character" &&
    hasDualMarker(
      entries[next].text
    )
  ) {
    return false;
  }

  if (dispatch) {
    dispatch(
      state.tr
        .insertText(
          " ^",

          cue.position + cue.size - 1
        )
        .scrollIntoView()
    );
  }

  return true;
};