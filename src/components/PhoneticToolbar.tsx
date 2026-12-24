
import { useState } from "react";

import {
  Languages,
  Keyboard,
  ChevronDown,
  ArrowRight,
  X,
  Check,
} from "lucide-react";

import {
  type WritingLanguage,
  writingLanguages,
  transliterate,
  rawTransliterate, referenceKeys, spellingChoices, rememberSpelling,
} from "../utils/phoneticTyping";

import "../styles/phoneticTyping.css";

interface Props {
  language: WritingLanguage;
  onLanguageChange: (
    language: WritingLanguage
  ) => void;

  automatic: boolean;
  onAutomaticChange: (
    enabled: boolean
  ) => void;

  onInsert: (text: string) => boolean;
  currentWord?: string;
  onChoose?: (roman: string, spelling: string) => boolean;
}

const examples: Record<
  WritingLanguage,
  string
> = {
  English: "Hello",
  Kannada: "namaskaara",
  Hindi: "namaste",
  Tamil: "vaNakkam",
  Telugu: "namaskaaram",
  Malayalam: "namaskaram",
};

export default function PhoneticToolbar({
  language,
  onLanguageChange,
  automatic,
  onAutomaticChange,
  onInsert, currentWord, onChoose,
}: Props) {
  const [custom, setCustom] = useState("");
  const [revision, setRevision] = useState(0);
  const [open, setOpen] =
    useState(false);

  const [reference, setReference] =
    useState(false);

  const [text, setText] =
    useState("");

  const [message, setMessage] =
    useState("");

  const preview = transliterate(
    text,
    language
  );

  function insert() {
    if (!text.trim()) return;

    if (onInsert(text)) {
      setText("");
      setMessage(
        "Inserted into screenplay."
      );
    } else {
      setMessage(
        "Place the cursor inside one screenplay paragraph."
      );
    }
  }

  return (
    <div className="ikt-language-toolbar">

      <div className="ikt-language-select">
        <Languages size={16} />

        <select
          aria-label="Writing language"
          title="Writing language"
          value={language}
          onChange={(event) => {
            onLanguageChange(
              event.target.value as WritingLanguage
            );

            setMessage("");
          }}
        >
          {writingLanguages.map(
            (item) => (
              <option
                key={item.name}
                value={item.name}
              >
                {item.native}
              </option>
            )
          )}
        </select>
      </div>

      {language !== "English" && (
        <button
          type="button"
          className={
            "ikt-auto-button " +
            (automatic ? "active" : "")
          }
          aria-pressed={automatic}
          title="Convert phonetic words when Space is pressed"
          onMouseDown={(event) =>
            event.preventDefault()
          }
          onClick={() =>
            onAutomaticChange(
              !automatic
            )
          }
        >
          {automatic && <Check size={13} />}
          Auto
        </button>
      )}

      <button
        type="button"
        className="ikt-composer-button"
        aria-expanded={open}
        title="Open phonetic composer"
        onMouseDown={(event) =>
          event.preventDefault()
        }
        onClick={() => {
          setOpen(!open);
          setMessage("");
        }}
      >
        <Keyboard size={15} />
        <ChevronDown size={12} />
      </button>

      {language !== "English" && currentWord && onChoose && (
        <div key={currentWord + revision} style={{display:"flex", gap:4, flexWrap:"wrap", alignItems:"center"}}>
          {spellingChoices(currentWord, language).map(choice => (
            <button type="button" key={choice} title={choice === currentWord ? "Keep English" : "Insert and remember spelling"}
              onMouseDown={e => e.preventDefault()} onClick={() => {
                if (onChoose(currentWord, choice)) {
                  rememberSpelling(language, currentWord, choice);
                  setRevision(n => n + 1);
                }
              }}>{choice}</button>
          ))}
        </div>
      )}
      {open && (
        <section className="ikt-composer">

          <header className="ikt-composer-header">
            <div>
              <small>
                INKKATHE WRITING ENGINE
              </small>

              <h2>
                Phonetic typing
              </h2>
            </div>

            <button
              type="button"
              aria-label="Close phonetic composer"
              className="ikt-close"
              onClick={() =>
                setOpen(false)
              }
            >
              <X size={18} />
            </button>
          </header>

          <label className="ikt-label">
            Type using English alphabets
          </label>

          <input
            className="ikt-composer-input"
            value={text}
            spellCheck={false}
            autoComplete="off"
            placeholder={
              examples[language]
            }
            onChange={(event) => {
              setText(event.target.value);
              setMessage("");
            }}
            onKeyDown={(event) => {
              if (
                event.key === "Enter" &&
                !event.nativeEvent.isComposing
              ) {
                event.preventDefault();
                insert();
              }

              if (event.key === "Escape") {
                setOpen(false);
              }
            }}
          />

          <label className="ikt-label">
            {language} preview
          </label>

          <div
            className="ikt-composer-preview"
            aria-live="polite"
          >
            {preview || (
              <span className="ikt-placeholder">
                Converted text appears here.
              </span>
            )}
          </div>

          {language !== "English" && /^[A-Za-z]+$/.test(text) && (
            <div style={{display:"flex",flexWrap:"wrap",gap:6}}>
              {spellingChoices(text, language).map(choice => (
                <button type="button" className="ikt-secondary" key={choice} onClick={() => {
                  rememberSpelling(language, text, choice);
                  setRevision(n => n + 1);
                }}>{choice}</button>
              ))}
              <input aria-label="Correct native spelling" placeholder="Enter or paste correct spelling" value={custom} onChange={e => setCustom(e.target.value)} />
              <button type="button" className="ikt-secondary" onClick={() => {
                setMessage(rememberSpelling(language, text, custom) ? "Spelling saved on this device." : "Enter a single Roman word and its correct spelling.");
                setRevision(n => n + 1);
              }}>Remember spelling</button>
            </div>
          )}
          <div className="ikt-composer-actions">
            <button
              type="button"
              className="ikt-secondary"
              onClick={() => {
                setText("");
                setMessage("");
              }}
            >
              Clear
            </button>

            <button
              type="button"
              className="ikt-primary"
              disabled={!text.trim()}
              onMouseDown={(event) =>
                event.preventDefault()
              }
              onClick={insert}
            >
              Insert into screenplay
              <ArrowRight size={15} />
            </button>
          </div>

          {message && (
            <p
              className="ikt-message"
              role="status"
            >
              {message}
            </p>
          )}

          <div className="ikt-help">
            <strong>
              Writing controls
            </strong>

            <p>
              Auto mode converts completed
              phonetic words when you press Space
              in action, dialogue or parentheticals.
            </p>

            <p>
              Use Ctrl + Shift + Space to convert
              the previous word manually.
            </p>

            <p>
              Use this composer for character
              names and scene headings.
            </p>
          </div>

          {language !== "English" && (
            <>
              <button
                type="button"
                className="ikt-reference-toggle"
                onClick={() =>
                  setReference(!reference)
                }
              >
                <Keyboard size={15} />

                Phonetic keyboard reference

                <ChevronDown
                  size={14}
                  style={{
                    marginLeft: "auto",
                    transform: reference
                      ? "rotate(180deg)"
                      : "none",
                  }}
                />
              </button>

              {reference && (
                <div className="ikt-reference-grid">
                  {referenceKeys.map(
                    (input) => (
                      <button
                        type="button"
                        key={input}
                        className="ikt-key"
                        title={input}
                        onClick={() => {
                          setText(
                            (previous) =>
                              previous +
                              input.split(" / ")[0]
                          );
                        }}
                      >
                        <span>
                          {
                            rawTransliterate(
                              input.split(" / ")[0],
                              language
                            )
                          }
                        </span>

                        <small>{input}</small>
                      </button>
                    )
                  )}
                </div>
              )}
            </>
          )}

          <footer className="ikt-footer">
            Offline · Unicode · No subscription
          </footer>
        </section>
      )}
    </div>
  );
}
