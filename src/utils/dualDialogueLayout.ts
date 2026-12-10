import {
  Plugin,
} from "prosemirror-state";

import {
  Decoration,
  DecorationSet,
} from "prosemirror-view";

import type {
  Node as PMNode,
} from "prosemirror-model";

import type {
  Block,
  ElementType,
} from "../model";

import {
  groupDialogue,
} from "./dualDialogue";

import {
  cleanSceneHeading,
} from "./screenplay";

interface Entry {
  id: string;
  position: number;
  node: PMNode;
}

function isHeading(entry: Entry) {
  return (
    entry.node.attrs.kind === "Heading"
  );
}

export function dualDialogueLayoutPlugin() {
  return new Plugin({
    props: {
      decorations(state) {
        const entries: Entry[] = [];

        state.doc.forEach(
          (node, position) => {
            entries.push({
              id: String(position),
              position,
              node,
            });
          }
        );

        const decorations: Decoration[] = [];

        const lookup = new Map(
          entries.map(
            (entry) => [
              entry.id,
              entry,
            ]
          )
        );

        let row = 1;
        let hasDualDialogue = false;

        const layout: {
          entry: Entry;
          row: number;
          column?: number;
        }[] = [];

        function addSingle(entry: Entry) {
          layout.push({
            entry,
            row: row++,
          });
        }

        let position = 0;

        while (
          position < entries.length
        ) {
          const entry = entries[position];

          if (isHeading(entry)) {
            addSingle(entry);
            position++;
            continue;
          }

          const sceneEntries: Entry[] = [];

          while (
            position < entries.length &&
            !isHeading(entries[position])
          ) {
            sceneEntries.push(
              entries[position]
            );

            position++;
          }

          const blocks: Block[] =
            sceneEntries.map((item) => ({
              id: item.id,

              type:
                item.node.attrs.kind as ElementType,

              text:
                item.node.textBetween(
                  0,
                  item.node.content.size,
                  "\n",
                  "\n"
                ),
            }));

          for (
            const group of groupDialogue(blocks)
          ) {
            if (
              group.kind === "single"
            ) {
              const original =
                lookup.get(
                  group.block.id
                );

              if (original) {
                addSingle(original);
              }

              continue;
            }

            hasDualDialogue = true;

            const height = Math.max(
              group.left.length,
              group.right.length
            );

            for (
              let index = 0;
              index < height;
              index++
            ) {
              const left =
                group.left[index];

              const right =
                group.right[index];

              if (left) {
                const original =
                  lookup.get(left.id);

                if (original) {
                  layout.push({
                    entry: original,
                    row: row + index,
                    column: 1,
                  });
                }
              }

              if (right) {
                const original =
                  lookup.get(right.id);

                if (original) {
                  layout.push({
                    entry: original,
                    row: row + index,
                    column: 2,
                  });
                }
              }
            }

            row += height;
          }
        }

        // Use a grid only when the document
        // contains at least one valid pair.

        if (hasDualDialogue) {
          for (const item of layout) {
            const {
              entry,
              column,
            } = item;

            const style = column
              ? "grid-column:" +
                column +
                ";grid-row:" +
                item.row +
                ";"

              : "grid-column:1 / -1;" +
                "grid-row:" +
                item.row +
                ";";

            decorations.push(
              Decoration.node(
                entry.position,

                entry.position +
                  entry.node.nodeSize,

                {
                  class: column
                    ? "to-editor-grid-item to-editor-dual"
                    : "to-editor-grid-item",

                  style,
                }
              )
            );
          }
        }

        // Hide the Fountain caret when
        // the user is not editing that cue.

        const activePosition =
          state.selection.$from.depth > 0
            ? state.selection.$from.before(1)
            : -1;

        for (const entry of entries) {
          if (
            entry.node.attrs.kind !== "Character"
          ) {
            continue;
          }

          if (
            entry.position === activePosition
          ) {
            continue;
          }

          const text =
            entry.node.textBetween(
              0,
              entry.node.content.size,
              "\n",
              "\n"
            );

          const marker = text.match(
            /(?:\s*\^)+\s*$/u
          );

          if (
            !marker ||
            marker.index === undefined
          ) {
            continue;
          }

          const from =
            entry.position +
            1 +
            marker.index;

          const to =
            entry.position +
            entry.node.nodeSize -
            1;

          if (from < to) {
            decorations.push(
              Decoration.inline(
                from,
                to,
                {
                  class:
                    "to-hidden-dual-marker",
                }
              )
            );
          }
        }

        return DecorationSet.create(
          state.doc,
          decorations
        );
      },
    },

    appendTransaction(
      transactions,
      _oldState,
      state
    ) {
      if (
        !transactions.some(
          (transaction) =>
            transaction.docChanged
        )
      ) {
        return null;
      }

      const changes: {
        from: number;
        to: number;
      }[] = [];

      state.doc.forEach(
        (node, position) => {
          if (
            node.attrs.kind !== "Heading"
          ) {
            return;
          }

          const original =
            node.textBetween(
              0,
              node.content.size,
              "\n",
              "\n"
            );

          const cleaned =
            cleanSceneHeading(original);

          const removed =
            original.length -
            cleaned.length;

          if (removed > 0) {
            changes.push({
              from: position + 1,

              to:
                position +
                1 +
                removed,
            });
          }
        }
      );

      if (!changes.length) {
        return null;
      }

      const transaction = state.tr;

      for (
        const change of changes.reverse()
      ) {
        transaction.delete(
          change.from,
          change.to
        );
      }

      return transaction;
    },
  });
}
