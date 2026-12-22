mod cleaner;
mod models;
mod scanner;

use models::{CleanResult, ScanReport};

#[tauri::command]
async fn scan_storage() -> Result<ScanReport, String> {
    tauri::async_runtime::spawn_blocking(scanner::scan_all_rules)
        .await
        .map_err(|e| format!("Scanner task failed: {}", e))?
}

#[tauri::command]
async fn trash_paths(paths: Vec<String>) -> Result<CleanResult, String> {
    tauri::async_runtime::spawn_blocking(move || cleaner::move_paths_to_trash(paths))
        .await
        .map_err(|e| format!("Cleanup task failed: {}", e))
}

#[tauri::command]
fn reveal_in_finder(path: String) -> Result<(), String> {
    cleaner::reveal_in_finder(&path)
}

#[tauri::command]
fn open_full_disk_access() -> Result<(), String> {
    cleaner::open_full_disk_access_settings()
}

#[tauri::command]
fn open_in_terminal(command: String) -> Result<(), String> {
    cleaner::open_command_in_terminal(&command)
}

#[tauri::command]
fn open_external_url(url: String) -> Result<(), String> {
    cleaner::open_external_url(&url)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            scan_storage,
            trash_paths,
            reveal_in_finder,
            open_full_disk_access,
            open_in_terminal,
            open_external_url
        ])
        .run(tauri::generate_context!())
        .expect("error while running Unbloat");
}
