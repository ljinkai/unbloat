mod cleaner;
mod models;
mod scanner;
mod share;
mod workspace;

use models::{CleanResult, ScanReport, WorkspaceReport};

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

#[tauri::command]
fn get_default_workspace_roots() -> Vec<String> {
    workspace::detect_default_workspace_roots()
}

#[tauri::command]
async fn pick_workspace_folder() -> Result<Option<String>, String> {
    tauri::async_runtime::spawn_blocking(workspace::pick_folder_native)
        .await
        .map_err(|e| format!("Folder picker failed: {}", e))?
}

#[tauri::command]
async fn scan_workspaces(roots: Vec<String>) -> Result<WorkspaceReport, String> {
    tauri::async_runtime::spawn_blocking(move || workspace::scan_workspaces(roots))
        .await
        .map_err(|e| format!("Workspace scan failed: {}", e))?
}

#[tauri::command]
async fn copy_png_to_clipboard(png_base64: String) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || share::copy_png_to_clipboard(&png_base64))
        .await
        .map_err(|e| format!("Clipboard task failed: {}", e))?
}

#[tauri::command]
async fn save_png_file(png_base64: String, default_name: String) -> Result<Option<String>, String> {
    tauri::async_runtime::spawn_blocking(move || share::save_png_file(&png_base64, &default_name))
        .await
        .map_err(|e| format!("Save task failed: {}", e))?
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
            open_external_url,
            get_default_workspace_roots,
            pick_workspace_folder,
            scan_workspaces,
            copy_png_to_clipboard,
            save_png_file
        ])
        .run(tauri::generate_context!())
        .expect("error while running Unbloat");
}
