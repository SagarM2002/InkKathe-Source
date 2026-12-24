#![cfg_attr(
    not(debug_assertions),
    windows_subsystem = "windows"
)]

use std::{
    collections::VecDeque,
    fs::File,
    io::Read,
    path::{Path, PathBuf},
    sync::Mutex,
};

mod workspace_storage;

use workspace_storage::{
    StorageLock,
    save_workspace_snapshot,
    load_workspace_snapshot,
    save_export_file,
    save_linked_project_as,
    write_linked_project,
    workspace_recovery_path,
    choose_project_folder,
    reveal_project_folder,
};

use std::sync::atomic::{
    AtomicBool,
    Ordering,
};

use serde::Serialize;

// Only bundled film IDs are accepted; never launch a caller-supplied URL.
#[tauri::command]
fn open_reference_video(film_id: String) -> Result<(), String> {
    let url = match film_id.as_str() {
        "we-were-stupid" => "https://youtu.be/JTQ7n0LBeFk",
        "bottu" => "https://youtu.be/1aXHJCyw1XY",
        "ale-moodadhe" => "https://youtu.be/ClPPRYXPd_I",
        "presence" => "https://youtu.be/lSfA0BirWaE",
        _ => return Err("Unknown reference film".into()),
    };

    #[cfg(target_os = "windows")]
    let result = {
        use std::os::windows::process::CommandExt;
        std::process::Command::new("rundll32.exe")
            .args(["url.dll,FileProtocolHandler", url])
            .creation_flags(0x08000000)
            .spawn()
    };
    #[cfg(target_os = "macos")]
    let result = std::process::Command::new("open").arg(url).spawn();
    #[cfg(target_os = "linux")]
    let result = std::process::Command::new("xdg-open").arg(url).spawn();

    #[cfg(not(any(target_os = "windows", target_os = "macos", target_os = "linux")))]
    return Err("Opening external videos is not supported on this platform".into());

    #[cfg(any(target_os = "windows", target_os = "macos", target_os = "linux"))]
    result
        .map(|_| ())
        .map_err(|e| format!("Could not launch the default browser: {}", e))
}



#[derive(Default)]
struct CloseGuard {
    enabled: AtomicBool,
    requested: AtomicBool,
}

#[tauri::command]
fn enable_close_guard(
    state: State<'_, CloseGuard>,
) {
    state.enabled.store(
        true,
        Ordering::SeqCst
    );
}

#[tauri::command]
fn check_close_request(
    state: State<'_, CloseGuard>,
) -> bool {
    state.requested.load(
        Ordering::SeqCst
    )
}

#[tauri::command]
fn complete_close_request(
    app: tauri::AppHandle,
    state: State<'_, CloseGuard>,
    close: bool,
) {
    state.requested.store(
        false,
        Ordering::SeqCst
    );

    if close {
        state.enabled.store(
            false,
            Ordering::SeqCst
        );

        app.exit(0);
    }
}

use tauri::{Manager, State};

const MAX_FILE_SIZE: u64 = 64 * 1024 * 1024;

#[derive(Default)]
struct PendingFiles {
    files: Mutex<VecDeque<PathBuf>>,
}

#[derive(Serialize)]
struct OpenedProject {
    name: String,
    content: String,
    path: String,
    token: String,
}

fn supported_project(path: &Path) -> bool {
    path.extension()
        .and_then(|value| value.to_str())
        .map(|value| {
            value.eq_ignore_ascii_case("inkkathe")
                || value.eq_ignore_ascii_case("takeone")
        })
        .unwrap_or(false)
}

fn collect_files(
    args: impl IntoIterator<Item = PathBuf>,
    cwd: &Path,
) -> VecDeque<PathBuf> {
    args.into_iter()
        .filter(|path| supported_project(path))
        .map(|path| {
            if path.is_absolute() {
                path
            } else {
                cwd.join(path)
            }
        })
        .collect()
}

#[tauri::command]
async fn take_pending_project(
    state: State<'_, PendingFiles>,
) -> Result<Option<OpenedProject>, String> {
    let path = {
        let mut queue = state
            .files
            .lock()
            .map_err(|_| {
                "Could not access project queue".to_string()
            })?;

        queue.pop_front()
    };

    let Some(path) = path else {
        return Ok(None);
    };

    if !supported_project(&path) {
        return Err("Unsupported project format".into());
    }

    let name = path
        .file_name()
        .map(|name| name.to_string_lossy().into_owned())
        .unwrap_or_else(|| "InkKathe project".into());

    let file = File::open(&path)
        .map_err(|error| {
            format!("Could not open {}: {}", name, error)
        })?;

    let metadata = file
        .metadata()
        .map_err(|error| error.to_string())?;

    if !metadata.is_file() {
        return Err("Invalid project file".into());
    }

    if metadata.len() > MAX_FILE_SIZE {
        return Err(
            "Project exceeds the 64 MB import limit".into()
        );
    }

    let mut bytes = Vec::new();

    file.take(MAX_FILE_SIZE + 1)
        .read_to_end(&mut bytes)
        .map_err(|error| error.to_string())?;

    if bytes.len() as u64 > MAX_FILE_SIZE {
        return Err(
            "Project exceeds the 64 MB import limit".into()
        );
    }

    let token = workspace_storage::file_token(&bytes);
    let content = String::from_utf8(bytes)
        .map_err(|_| {
            "Project is not a valid UTF-8 file".to_string()
        })?;

    Ok(Some(OpenedProject {
        name,
        content,
        path: path.to_string_lossy().into_owned(),
        token,
    }))
}

fn main() {
    let cwd = std::env::current_dir()
        .unwrap_or_else(|_| PathBuf::from("."));

    let startup_files = collect_files(
        std::env::args_os()
            .skip(1)
            .map(PathBuf::from),
        &cwd,
    );

    tauri::Builder::default()

        .manage(StorageLock::default())

        .manage(CloseGuard::default())

        .on_window_event(|window, event| {
            if window.label() != "main" {
                return;
            }

            if let tauri::WindowEvent::CloseRequested {
                api,
                ..
            } = event {
                let state =
                    window.state::<CloseGuard>();

                if state.enabled.load(
                    Ordering::SeqCst
                ) {
                    api.prevent_close();

                    state.requested.store(
                        true,
                        Ordering::SeqCst
                    );
                }
            }
        })

        .manage(PendingFiles {
            files: Mutex::new(startup_files),
        })

        .plugin(
            tauri_plugin_single_instance::init(
                |app, args, cwd| {
                    let incoming = collect_files(
                        args.into_iter()
                            .skip(1)
                            .map(PathBuf::from),
                        Path::new(&cwd),
                    );

                    let state =
                        app.state::<PendingFiles>();

                    if let Ok(mut queue) =
                        state.files.lock()
                    {
                        queue.extend(incoming);
                    }

                    if let Some(window) =
                        app.get_webview_window("main")
                    {
                        let _ = window.unminimize();
                        let _ = window.show();
                        let _ = window.set_focus();
                    }
                },
            ),
        )

        .plugin(tauri_plugin_fs::init())

        .plugin(tauri_plugin_dialog::init())

        .invoke_handler(
            tauri::generate_handler![
                take_pending_project,
                save_workspace_snapshot,
                load_workspace_snapshot,
                save_export_file,
                open_reference_video,
                save_linked_project_as,
                write_linked_project,
                workspace_recovery_path,
                choose_project_folder,
                reveal_project_folder,

                enable_close_guard,
                check_close_request,
                complete_close_request
            ],
        )

        .run(tauri::generate_context!())

        .expect("InkKathe could not start");
}