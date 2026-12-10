import { useState, useEffect } from "react";
import type { EditorView } from "prosemirror-view";

import {
  findMatches,
  selectMatch,
  replaceMatch,
  replaceAllMatches,
} from "../utils/findReplace";

interface Props {
  view: EditorView;
  onClose: () => void;
}

export default function FindReplace({
  view,
  onClose,
}: Props) {
  const [query, setQuery] = useState("");
  const [replacement, setReplacement] = useState("");
  const [matchCase, setMatchCase] = useState(false);
  const [index, setIndex] = useState(0);
  const [revision, setRevision] = useState(0);
  const [message, setMessage] = useState("");

  const matches = findMatches(
    view,
    query,
    matchCase
  );

  const activeIndex = Math.min(
    index,
    Math.max(0, matches.length - 1)
  );

  useEffect(() => {
    const listener = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };

    window.addEventListener("keydown", listener);

    return () =>
      window.removeEventListener(
        "keydown",
        listener
      );
  }, [onClose]);

  useEffect(() => {
    const results = findMatches(
      view,
      query,
      matchCase
    );

    const result = results[
      Math.min(index, results.length - 1)
    ];

    if (result) selectMatch(view, result);
  }, [view, query, matchCase, index, revision]);

  function navigate(direction: number) {
    if (!matches.length) return;

    setIndex(
      (activeIndex + direction + matches.length) %
        matches.length
    );
  }

  function replaceCurrent() {
    const match = matches[activeIndex];

    if (!match) return;

    replaceMatch(view, match, replacement);

    setRevision((value) => value + 1);
    setMessage("Replaced one occurrence.");
  }

  function replaceAll() {
    const count = replaceAllMatches(
      view,
      query,
      replacement,
      matchCase
    );

    setIndex(0);
    setRevision((value) => value + 1);
    setMessage(`Replaced ${count} occurrence(s).`);
  }

  return (
    <div className="find-replace-panel">
      <div className="find-replace-heading">
        <strong>Find &amp; Replace</strong>
        <button onClick={onClose}>✕</button>
      </div>

      <div className="find-replace-input-row">
        <input
          autoFocus
          placeholder="Find in screenplay..."
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setIndex(0);
            setMessage("");
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              navigate(e.shiftKey ? -1 : 1);
            }
          }}
        />

        <button onClick={() => navigate(-1)}>↑</button>
        <button onClick={() => navigate(1)}>↓</button>
      </div>

      <div className="find-replace-input-row">
        <input
          placeholder="Replace with..."
          value={replacement}
          onChange={(e) =>
            setReplacement(e.target.value)
          }
        />
      </div>

      <label className="find-case-option">
        <input
          type="checkbox"
          checked={matchCase}
          onChange={(e) => {
            setMatchCase(e.target.checked);
            setIndex(0);
          }}
        />
        Match case
      </label>

      <div className="find-replace-count">
        {matches.length
          ? `${activeIndex + 1} of ${matches.length} matches`
          : "No matches"}

        {message && <span>{message}</span>}
      </div>

      <div className="find-replace-actions">
        <button
          disabled={!matches.length}
          onClick={replaceCurrent}
        >
          Replace
        </button>

        <button
          disabled={!matches.length}
          onClick={replaceAll}
        >
          Replace all
        </button>
      </div>
    </div>
  );
}