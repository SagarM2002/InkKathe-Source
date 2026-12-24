
import { useRef, useState, useEffect } from "react";
import {
  validCoverImage,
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
        {validCoverImage(data.coverImage) && <img className={"cover-photo cover-photo-" + (data.coverImageSize || "medium")} src={data.coverImage} alt="Film cover" />}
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

  const latest = useRef(p);
  latest.current = p;
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const [coverStatus, setCoverStatus] = useState("");
  async function uploadCover(file?: File) {
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 15 * 1024 * 1024) {
      setCoverStatus("Choose a JPG, PNG or WebP under 15 MB."); return;
    }
    const id = p.id;
    const url = URL.createObjectURL(file);
    try {
      setCoverStatus("Preparing cover…");
      const img = new Image();
      img.src = url;
      await img.decode();
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Image conversion unavailable.");
      let scale = Math.min(1, 1000 / Math.max(img.naturalWidth, img.naturalHeight));
      let encoded = "";
      for (let attempt = 0; attempt < 7; attempt++) {
        canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
        ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        encoded = canvas.toDataURL("image/jpeg", 0.78);
        if (validCoverImage(encoded)) break;
        scale *= 0.75;
      }
      if (!validCoverImage(encoded)) throw new Error("Image could not be compressed.");
      if (!mounted.current || latest.current.id !== id) return;
      onChange({ ...latest.current, titlePage: { ...titlePage(latest.current), coverImage: encoded } });
      setCoverStatus("Cover added. Saved with your project.");
    } catch (error) { if (mounted.current) setCoverStatus(String(error)); }
    finally { URL.revokeObjectURL(url); }
  }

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

        <div className="cover-upload">
          <strong>Cover photo (optional)</strong>
          <input type="file" accept="image/jpeg,image/png,image/webp" onChange={e => { void uploadCover(e.target.files?.[0]); e.target.value = ""; }} />
          {validCoverImage(data.coverImage) && <>
            <label>Image size <select value={data.coverImageSize || "medium"} onChange={e => set({ coverImageSize: e.target.value as "small" | "medium" | "large" })}><option value="small">Small</option><option value="medium">Medium</option><option value="large">Large</option></select></label>
            <button className="secondary" onClick={() => { set({ coverImage: undefined }); setCoverStatus(""); }}>Remove cover</button>
          </>}
          <small>Included in PDF, HTML and Word. Standard text screenplay formats omit photos.</small>
          {coverStatus && <small role="status">{coverStatus}</small>}
        </div>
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
