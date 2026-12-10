import type { EditorView } from "prosemirror-view";
import { TextSelection } from "prosemirror-state";

interface SearchMatch {
  from: number;
  to: number;
}

export function findMatches(
  view: EditorView,
  query: string,
  matchCase = false
): SearchMatch[] {
  if (!query) return [];

  const matches: SearchMatch[] = [];

  const escaped = query.replace(
    /[.*+?^${}()|[\]\\]/g,
    "\\$&"
  );

  const pattern = new RegExp(
    escaped,
    matchCase ? "gu" : "giu"
  );

  view.state.doc.descendants((node, position) => {
    if (!node.isText) return;

    const text = node.text || "";

    pattern.lastIndex = 0;

    let match: RegExpExecArray | null;

    while ((match = pattern.exec(text))) {
      matches.push({
        from: position + match.index,
        to: position + match.index + match[0].length,
      });
    }
  });

  return matches;
}

export function selectMatch(
  view: EditorView,
  match: SearchMatch
) {
  const transaction = view.state.tr.setSelection(
    TextSelection.create(
      view.state.doc,
      match.from,
      match.to
    )
  );

  view.dispatch(transaction.scrollIntoView());
}

export function replaceMatch(
  view: EditorView,
  match: SearchMatch,
  replacement: string
) {
  view.dispatch(
    view.state.tr
      .insertText(
        replacement,
        match.from,
        match.to
      )
      .scrollIntoView()
  );
}

export function replaceAllMatches(
  view: EditorView,
  query: string,
  replacement: string,
  matchCase = false
): number {
  const matches = findMatches(
    view,
    query,
    matchCase
  );

  if (!matches.length) return 0;

  const transaction = view.state.tr;

  for (const match of [...matches].reverse()) {
    transaction.insertText(
      replacement,
      match.from,
      match.to
    );
  }

  view.dispatch(transaction);

  return matches.length;
}