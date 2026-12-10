import {
  useState,
  useEffect,
  useMemo,
  useRef,
} from "react";

import { createPortal } from "react-dom";

import {
  Languages,
  X,
  ArrowDown,
  Keyboard,
  BookOpen,
} from "lucide-react";

import type {
  EditorView,
} from "prosemirror-view";

import {
  type WritingLanguage,
  writingLanguages,

  transliterate,
  referenceKeys, rawTransliterate, spellingChoices, rememberSpelling,
} from "../utils/phoneticTyping";

import "../styles/phoneticInput.css";

interface Props {
  getView: () => EditorView | null;
  language: WritingLanguage;
  onLanguageChange: (value: WritingLanguage) => void;
}

export default function PhoneticInput({
  getView, language, onLanguageChange,
}: Props) {
  const [visible, setVisible] = useState(false);

  const [custom, setCustom] = useState("");
  const [revision, setRevision] = useState(0);
  const [roman, setRoman] = useState("");

  const [showMapping, setShowMapping] =
    useState(false);

  const [appendSpace, setAppendSpace] =
    useState(true);

  const [error, setError] = useState("");

  const inputRef =
    useRef<HTMLInputElement>(null);

  const capturedView =
    useRef<EditorView | null>(null);

  const option =
    writingLanguages.find(
      item => item.name === language
    ) || writingLanguages[0];

  const converted = useMemo(
    () => {
      try {
        return transliterate(
          roman,
          language
        );
      } catch {
        return "";
      }
    },
    [roman, language, revision]
  );

  useEffect(() => {
    if (visible) {
      inputRef.current?.focus();
    }
  }, [visible]);

  function changeLanguage(
    value: WritingLanguage
  ) {
    onLanguageChange(value);
  }

  function openComposer() {
    const editor = getView();

    if (!editor || editor.isDestroyed) {
      return;
    }

    capturedView.current = editor;



    setError("");
    setRoman("");
    setVisible(true);
  }

  function close() {
    setVisible(false);

    const editor = capturedView.current;

    if (editor && !editor.isDestroyed) {
      editor.focus();
    }
  }

  function insert() {
    if (!converted.trim()) {
      return;
    }

    const editor = capturedView.current;

    if (
      !editor ||
      editor.isDestroyed ||
      editor !== getView() ||
      !editor.editable
    ) {
      setError(
        "The screenplay editor is no longer available."
      );

      return;
    }

    const { from, to, $from, $to } = editor.state.selection;
    if (!$from.sameParent($to) || !$from.parent.isTextblock) { setError("Select one screenplay paragraph."); return; }

    const value =
      converted + (appendSpace ? " " : "");

    try {
      editor.dispatch(
        editor.state.tr
          .insertText(value, from, to)
          .scrollIntoView()
      );

      setRoman("");
      setVisible(false);
      editor.focus();

    } catch {
      setError(
        "Could not insert text. Select a screenplay paragraph and try again."
      );
    }
  }

  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if (
        event.altKey &&
        !event.ctrlKey &&
        !event.metaKey &&
        event.key.toLowerCase() === "l" &&
        !event.isComposing
      ) {
        const editor = getView();

        if (!editor?.hasFocus()) return;

        event.preventDefault();
        openComposer();
      }
    }

    window.addEventListener(
      "keydown",
      shortcut
    );

    return () => {
      window.removeEventListener(
        "keydown",
        shortcut
      );
    };
  }, [getView]);

  return (
    <>
      <button
        type="button"
        className="to-phonetic-trigger"
        title="Phonetic typing (Alt+L)"
        onMouseDown={event =>
          event.preventDefault()
        }
        onClick={openComposer}
      >
        <Languages size={16} />

        <span>Language</span>
      </button>

      {visible && createPortal(
        <div
          className="to-phonetic-overlay"
          onKeyDown={event => {
            if (event.key === "Escape") {
              event.stopPropagation();
              close();
            }
          }}
        >
          <section
            className="to-phonetic-panel"
            role="dialog"
            aria-modal="true"
            aria-label="Phonetic writing"
          >
            <header>
              <div>
                <Languages size={22} />

                <div>
                  <h2>Multilingual writing</h2>

                  <p>Offline phonetic input</p>
                </div>
              </div>

              <button
                type="button"
                title="Close"
                onClick={close}
              >
                <X size={20} />
              </button>
            </header>

            <div className="to-phonetic-body">

              <div className="to-language-list">
                {writingLanguages.map(item => (
                  <button
                    type="button"
                    key={item.name}
                    className={
                      language === item.name
                        ? "selected"
                        : ""
                    }
                    aria-pressed={
                      language === item.name
                    }
                    onClick={() =>
                      changeLanguage(item.name)
                    }
                  >
                    <strong>{item.native}</strong>

                    <small>{item.name}</small>
                  </button>
                ))}
              </div>

              <label className="to-phonetic-label">
                <Keyboard size={15} />

                English keyboard input
              </label>

              <input
                ref={inputRef}
                className="to-roman-input"
                value={roman}
                spellCheck={false}
                autoComplete="off"
                placeholder={
                  "Try typing " +
                  "namaskaara"
                }
                onChange={event => {
                  setRoman(event.target.value);
                  setError("");
                }}
                onKeyDown={event => {
                  if (event.nativeEvent.isComposing) {
                    return;
                  }

                  if (
                    event.key === "Enter"
                  ) {
                    event.preventDefault();
                    insert();
                  }
                }}
              />

              <div className="to-phonetic-arrow">
                <ArrowDown size={18} />
              </div>

              <label className="to-phonetic-label">
                {option.native} preview
              </label>

              <div
                className="to-transliterated-preview"
                lang={({English:"en", Kannada:"kn", Hindi:"hi", Tamil:"ta", Telugu:"te"})[language]}
                style={{
                  fontFamily:
                    "inherit",
                }}
                aria-live="polite"
              >
                {converted || (
                  <span className="placeholder">
                    {"Converted text appears here."}
                  </span>
                )}
              </div>

              {language !== "English" && /^[A-Za-z]+$/.test(roman) && (
                <div style={{display:"flex",gap:6,flexWrap:"wrap"}}>
                  {spellingChoices(roman, language).map(choice => <button type="button" key={choice} onClick={() => {
                    rememberSpelling(language, roman, choice); setRevision(n => n + 1);
                  }}>{choice}</button>)}
                  <input aria-label="Correct spelling" placeholder="Paste correct spelling" value={custom} onChange={e => setCustom(e.target.value)} />
                  <button type="button" onClick={() => {
                    setError(rememberSpelling(language, roman, custom) ? "" : "Could not save spelling.");
                    setRevision(n => n + 1);
                  }}>Remember spelling</button>
                </div>
              )}
              <div className="to-phonetic-options">
                <label>
                  <input
                    type="checkbox"
                    checked={appendSpace}
                    onChange={event =>
                      setAppendSpace(
                        event.target.checked
                      )
                    }
                  />

                  Add space after inserting
                </label>

                <button
                  type="button"
                  onClick={() =>
                    setShowMapping(value => !value)
                  }
                >
                  <BookOpen size={15} />

                  {showMapping
                    ? "Hide keyboard mapping"
                    : "Keyboard mapping"}
                </button>
              </div>

              {showMapping && (
                <div className="to-phonetic-map">
                  <table>
                    <thead>
                      <tr>
                        <th>Input</th>
                        <th>ಕನ್ನಡ</th>
                        <th>हिन्दी</th>
                        <th>தமிழ்</th>
                        <th>తెలుగు</th>
                      </tr>
                    </thead>

                    <tbody>
                      {referenceKeys.map(key => [key, ...writingLanguages.filter(item => item.name !== "English").map(item => rawTransliterate(key, item.name))]).map(row => (
                        <tr key={row[0]}>
                          {row.map((cell, index) => (
                            <td key={index}>
                              {index === 0 ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setRoman(
                                      previous =>
                                        previous + cell
                                    );

                                    inputRef.current?.focus();
                                  }}
                                >
                                  {cell}
                                </button>
                              ) : cell}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="to-phonetic-tip">
                ITRANS mapping is case-sensitive.
                Use aa for a long vowel and N for
                a retroflex nasal. Select English to
                insert text without transliteration.
              </div>

              {error && (
                <p
                  className="to-phonetic-error"
                  role="alert"
                >
                  {error}
                </p>
              )}
            </div>

            <footer>
              <small>
                Enter to insert · Esc to close
              </small>

              <button
                type="button"
                className="secondary"
                onClick={close}
              >
                Cancel
              </button>

              <button
                type="button"
                className="primary"
                disabled={!converted.trim()}
                onClick={insert}
              >
                Insert into screenplay
              </button>
            </footer>

          </section>
        </div>,
        document.body
      )}
    </>
  );
}
