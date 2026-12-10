import {
  invoke,
  isTauri,
} from "@tauri-apps/api/core";

const MAX_EXPORT_SIZE = 64 * 1024 * 1024;

let saving = false;

export async function saveNativeBlob(
  blob: Blob,
  filename: string
): Promise<boolean> {
  if (saving) {
    throw new Error(
      "Another Save As dialog is already open."
    );
  }

  if (blob.size > MAX_EXPORT_SIZE) {
    throw new Error(
      "The export exceeds the 64 MB file limit."
    );
  }

  saving = true;

  try {
    if (isTauri()) {
      const bytes = Array.from(
        new Uint8Array(
          await blob.arrayBuffer()
        )
      );

      const destination =
        await invoke<string | null>(
          "save_export_file",
          {
            filename,
            bytes,
          }
        );

      return destination !== null;
    }

    const url = URL.createObjectURL(blob);

    const anchor =
      document.createElement("a");

    anchor.href = url;
    anchor.download = filename;

    document.body.appendChild(anchor);

    anchor.click();
    anchor.remove();

    window.setTimeout(
      () => URL.revokeObjectURL(url),
      2000
    );

    return true;

  } finally {
    saving = false;
  }
}

export function isSaveDialogOpen(): boolean {
  return saving;
}
