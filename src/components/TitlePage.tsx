
import {
  type Project,
  titlePage,
  uid,
} from "../model";

import {
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
} from "lucide-react";

const creditPresets = [
  "Written by",
  "Writer",
  "Story by",
  "Screenplay by",
  "Dialogue by",
  "Directed by",
  "Story & Screenplay by",
  "Written & Directed by",
  "Character created by",
  "Produced by",
  "Based on",
  "",
];

export function Cover({ p }: { p: Project }) {
  const data = titlePage(p);

  return (
    <div className="cover-page">
      <div className="cover-center">
        <h1>
          {p.title || "Untitled Film"}
        </h1>

        {data.subtitle && (
          <p className="cover-subtitle">
            {data.subtitle}
          </p>
        )}

        {data.credits
          .filter((credit) => credit.names.trim())
          .map((credit) => (
            <div
              className="cover-credit"
              key={credit.id}
            >
              {credit.role && (
                <div className="credit-role">
                  {credit.role}
                </div>
              )}

              <div className="credit-names">
                {credit.names}
              </div>
            </div>
          ))}

        {data.draft && (
          <p className="cover-draft">
            {data.draft}
          </p>
        )}
      </div>

      <div className="cover-contact">
        {data.contact}
      </div>
    </div>
  );
}

interface TitlePageProps {
  p: Project;
  onChange: (project: Project) => void;
}

export default function TitlePage({
  p,
  onChange,
}: TitlePageProps) {
  const data = titlePage(p);

  function set(
    patch: Partial<typeof data>
  ) {
    onChange({
      ...p,
      titlePage: {
        ...data,
        ...patch,
      },
    });
  }

  function updateCredit(
    id: string,
    patch: {
      role?: string;
      names?: string;
    }
  ) {
    set({
      credits: data.credits.map((credit) =>
        credit.id === id
          ? { ...credit, ...patch }
          : credit
      ),
    });
  }

  function moveCredit(
    index: number,
    direction: number
  ) {
    const credits = [...data.credits];

    const target = index + direction;

    if (
      target < 0 ||
      target >= credits.length
    ) {
      return;
    }

    [credits[index], credits[target]] = [
      credits[target],
      credits[index],
    ];

    set({ credits });
  }

  return (
    <div className="title-workspace">
      <div className="title-settings">
        <div className="eyebrow">
          DOCUMENT SETTINGS
        </div>

        <h2>Title page</h2>

        <label>
          Film title

          <input
            value={p.title}
            onChange={(e) =>
              onChange({
                ...p,
                title: e.target.value,
              })
            }
          />
        </label>

        <label>
          Subtitle

          <input
            placeholder="A short film"
            value={data.subtitle}
            onChange={(e) =>
              set({
                subtitle: e.target.value,
              })
            }
          />
        </label>

        <div className="credit-header">
          <strong>Credits</strong>

          <button
            className="secondary"
            onClick={() =>
              set({
                credits: [
                  ...data.credits,
                  {
                    id: uid(),
                    role: "Directed by",
                    names: "",
                  },
                ],
              })
            }
          >
            <Plus size={15} />
            Add credit
          </button>
        </div>

        {data.credits.map(
          (credit, index) => (
            <div
              className="credit-editor"
              key={credit.id}
            >
              <div className="credit-row">
                <select
                  aria-label="Credit preset"
                  value={
                    creditPresets.includes(
                      credit.role
                    )
                      ? credit.role
                      : "Custom"
                  }
                  onChange={(e) =>
                    updateCredit(credit.id, {
                      role:
                        e.target.value === "Custom"
                          ? "Custom credit"
                          : e.target.value,
                    })
                  }
                >
                  {creditPresets.map((role) => (
                    <option
                      key={role}
                      value={role}
                    >
                      {role || "Name only"}
                    </option>
                  ))}

                  <option value="Custom">
                    Custom credit
                  </option>
                </select>

                <button
                  className="icon-button"
                  title="Move credit up"
                  disabled={index === 0}
                  onClick={() =>
                    moveCredit(index, -1)
                  }
                >
                  <ArrowUp size={14} />
                </button>

                <button
                  className="icon-button"
                  title="Move credit down"
                  disabled={
                    index ===
                    data.credits.length - 1
                  }
                  onClick={() =>
                    moveCredit(index, 1)
                  }
                >
                  <ArrowDown size={14} />
                </button>

                <button
                  className="icon-button"
                  title="Remove credit"
                  onClick={() =>
                    set({
                      credits:
                        data.credits.filter(
                          (item) =>
                            item.id !== credit.id
                        ),
                    })
                  }
                >
                  <Trash2 size={15} />
                </button>
              </div>

              <input
                aria-label="Credit label"
                placeholder="Credit label"
                value={credit.role}
                onChange={(e) =>
                  updateCredit(credit.id, {
                    role: e.target.value,
                  })
                }
              />

              <textarea
                aria-label="Credit names"
                placeholder="Enter one name per line"
                rows={3}
                value={credit.names}
                onChange={(e) =>
                  updateCredit(credit.id, {
                    names: e.target.value,
                  })
                }
              />
            </div>
          )
        )}

        <label>
          Draft / date

          <input
            placeholder="First Draft"
            value={data.draft}
            onChange={(e) =>
              set({
                draft: e.target.value,
              })
            }
          />
        </label>

        <label>
          Contact / production

          <textarea
            rows={3}
            value={data.contact}
            onChange={(e) =>
              set({
                contact: e.target.value,
              })
            }
          />
        </label>

        <label className="check-label">
          <input
            type="checkbox"
            checked={data.include}
            onChange={(e) =>
              set({
                include: e.target.checked,
              })
            }
          />

          Include title page in PDF
        </label>

        <label className="check-label">
          <input
            type="checkbox"
            checked={data.printMarkers}
            onChange={(e) =>
              set({
                printMarkers:
                  e.target.checked,
              })
            }
          />

          Include markers in PDF
        </label>
      </div>

      <div className="title-preview">
        <div className="title-preview-label">
          TITLE PAGE PREVIEW
        </div>

        <Cover p={p} />
      </div>
    </div>
  );
}
