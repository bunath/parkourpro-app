#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod commands;
mod storage;

use std::sync::Mutex;
use tauri::Manager;

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .setup(|app| {
            let directory = app.path().app_data_dir()?;
            std::fs::create_dir_all(&directory)?;
            let database = storage::Database::open(&directory)?;
            app.manage(database);
            app.manage(commands::LiveScores(Mutex::new(serde_json::Value::Null)));
            app.manage(commands::ScoreWindowLock(Mutex::new(())));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::list_profiles, commands::register_profile, commands::login_profile,
            commands::load_workspace, commands::save_workspace, commands::change_code,
            commands::delete_profile, commands::read_backup, commands::write_backup,
            commands::database_path, commands::publish_scores, commands::get_scores,
            commands::open_scores, commands::open_devtools
        ])
        .run(tauri::generate_context!())
        .expect("Impossible de démarrer PARKOUR-PRO");
}

