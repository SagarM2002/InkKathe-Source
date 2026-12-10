use std::{
    fs,
    io::Write,
    path::{Path, PathBuf},
    sync::Mutex,
    time::{SystemTime, UNIX_EPOCH},
};

use tauri::{AppHandle, Manager, State};
use tauri_plugin_dialog::DialogExt;

const MAX_BYTES: usize = 64 * 1024 * 1024;
const KEEP_SNAPSHOTS: usize = 10;

#[derive(Default)]
pub struct StorageLock(pub Mutex<()>);

fn storage_dir(app: &AppHandle) -> Result<PathBuf, String> {
    let base = app
        .path()
        .app_local_data_dir()
        .map_err(|e| e.to_string())?;

    let folder = if cfg!(debug_assertions) {
        "workspace-recovery-dev"
    } else {
        "workspace-recovery"
    };

    let dir = base.join(folder);

    fs::create_dir_all(&dir)
        .map_err(|e| e.to_string())?;

    Ok(dir)
}

fn timestamp() -> Result<u128, String> {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|time| time.as_nanos())
        .map_err(|e| e.to_string())
}

fn snapshots(dir: &Path) -> Result<Vec<PathBuf>, String> {
    let mut result = Vec::new();

    for entry in fs::read_dir(dir)
        .map_err(|e| e.to_string())?
    {
        let entry = entry.map_err(|e| e.to_string())?;
        let file = entry.path();

        let valid_name = file
            .file_stem()
            .and_then(|s| s.to_str())
            .and_then(|s| s.strip_prefix("snapshot-"))
            .map(|s| {
                s.len() == 39 &&
                s.bytes().all(|b| b.is_ascii_digit())
            })
            .unwrap_or(false);

        if valid_name &&
            file.extension().and_then(|s| s.to_str())
                == Some("json")
        {
            result.push(file);
        }
    }

    result.sort();
    result.reverse();

    Ok(result)
}

fn atomic_write(
    destination: &Path,
    bytes: &[u8],
) -> Result<(), String> {
    let parent = destination.parent()
        .ok_or("Invalid destination folder")?;

    let temporary = parent.join(format!(
        ".inkkathe-{}-{}.tmp",
        std::process::id(),
        timestamp()?
    ));

    let result = (|| -> Result<(), String> {
        let mut file = fs::OpenOptions::new()
            .write(true)
            .create_new(true)
            .open(&temporary)
            .map_err(|e| e.to_string())?;

        file.write_all(bytes)
            .map_err(|e| e.to_string())?;

        file.sync_all()
            .map_err(|e| e.to_string())?;

        drop(file);

        fs::rename(&temporary, destination)
            .map_err(|e| e.to_string())?;

        Ok(())
    })();

    if result.is_err() {
        let _ = fs::remove_file(&temporary);
    }

    result
}

#[tauri::command]
pub async fn save_workspace_snapshot(
    app: AppHandle,
    state: State<'_, StorageLock>,
    content: String,
) -> Result<String, String> {
    if content.len() > MAX_BYTES {
        return Err("Workspace exceeds 64 MB".into());
    }

    let _guard = state.0.lock()
        .map_err(|_| "Storage is unavailable".to_string())?;

    let dir = storage_dir(&app)?;

    // Avoid creating identical snapshots.

    let previous = snapshots(&dir)?;

    if let Some(latest) = previous.first() {
        if let Ok(existing) = fs::read_to_string(latest) {
            if existing == content {
                return Ok(latest.to_string_lossy().into_owned());
            }
        }
    }

    let destination = dir.join(format!(
        "snapshot-{:039}.json",
        timestamp()?
    ));

    atomic_write(&destination, content.as_bytes())?;

    // Remove older automatic snapshots only after
    // the new snapshot is successfully written.

    for old in snapshots(&dir)?
        .into_iter()
        .skip(KEEP_SNAPSHOTS)
    {
        let _ = fs::remove_file(old);
    }

    Ok(destination.to_string_lossy().into_owned())
}

#[tauri::command]
pub async fn load_workspace_snapshot(
    app: AppHandle,
    state: State<'_, StorageLock>,
    index: usize,
) -> Result<Option<String>, String> {
    let _guard = state.0.lock()
        .map_err(|_| "Storage is unavailable".to_string())?;

    let dir = storage_dir(&app)?;
    let files = snapshots(&dir)?;

    let Some(file) = files.get(index) else {
        return Ok(None);
    };

    let metadata = fs::metadata(file)
        .map_err(|e| e.to_string())?;

    if metadata.len() > MAX_BYTES as u64 {
        return Err("Recovery snapshot is too large".into());
    }

    fs::read_to_string(file)
        .map(Some)
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn save_export_file(
    app: AppHandle,
    filename: String,
    bytes: Vec<u8>,
) -> Result<Option<String>, String> {
    if bytes.len() > MAX_BYTES {
        return Err("Export exceeds 64 MB".into());
    }

    let clean_name = Path::new(&filename)
        .file_name()
        .and_then(|s| s.to_str())
        .ok_or("Invalid filename")?
        .to_owned();

    let extension = Path::new(&clean_name)
        .extension()
        .and_then(|s| s.to_str())
        .unwrap_or("")
        .to_lowercase();

    let supported = [
        "inkkathe", "takeone", "json",
        "fdx", "fountain", "txt", "docx",
        "rtf", "xml", "spmd", "html",
        "csv", "pdf", "zip"
    ];

    if !supported.contains(&extension.as_str()) {
        return Err("Unsupported export extension".into());
    }

    let chosen = app.dialog()
        .file()
        .set_title("InkKathe - Save As")
        .set_file_name(clean_name)
        .add_filter(
            "InkKathe export",
            &[extension.as_str()]
        )
        .blocking_save_file();

    let Some(chosen) = chosen else {
        return Ok(None);
    };

    let destination = chosen.into_path()
        .map_err(|e| e.to_string())?;

    if !destination.extension()
        .and_then(|s| s.to_str())
        .map(|s| s.eq_ignore_ascii_case(&extension))
        .unwrap_or(false)
    {
        return Err(format!(
            "Please use the .{} file extension",
            extension
        ));
    }

    atomic_write(&destination, &bytes)?;

    Ok(Some(
        destination.to_string_lossy().into_owned()
    ))
}
