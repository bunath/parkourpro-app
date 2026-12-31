use crate::storage::{empty_workspace, Database};
use rusqlite::{params, OptionalExtension};
use serde_json::Value;
use std::sync::Mutex;
use tauri::{AppHandle, Emitter, Manager, State, WebviewUrl, WebviewWindowBuilder};

fn error(e: impl std::fmt::Display) -> String { e.to_string() }

#[tauri::command]
pub fn list_profiles(db: State<'_, Database>) -> Result<Vec<String>, String> {
    let conn = db.connection.lock().map_err(error)?;
    let mut query = conn.prepare("SELECT username FROM profiles ORDER BY username").map_err(error)?;
    let rows = query.query_map([], |r| r.get(0)).map_err(error)?;
    rows.collect::<Result<Vec<_>,_>>().map_err(error)
}

#[tauri::command]
pub fn register_profile(db: State<'_, Database>, username: String, code: String) -> Result<(), String> {
    let username = username.trim();
    if username.is_empty() || username.len() > 80 { return Err("Nom de profil invalide".into()); }
    if code.len() != 6 || !code.bytes().all(|c| c.is_ascii_digit()) { return Err("Le code doit contenir 6 chiffres".into()); }
    let conn = db.connection.lock().map_err(error)?;
    let exists: bool = conn.query_row("SELECT EXISTS(SELECT 1 FROM profiles WHERE username=?1)", [username], |r| r.get(0)).map_err(error)?;
    if exists { return Err("Ce nom de profil existe déjà".into()); }
    conn.execute("INSERT INTO profiles(username,code,workspace) VALUES (?1,?2,?3)",
        params![username,code,empty_workspace().to_string()]).map_err(error)?;
    Ok(())
}

#[tauri::command]
pub fn login_profile(db: State<'_, Database>, username: String, code: String) -> Result<(), String> {
    let conn = db.connection.lock().map_err(error)?;
    let found: bool = conn.query_row("SELECT EXISTS(SELECT 1 FROM profiles WHERE username=?1 AND code=?2)",
        params![username,code], |r| r.get(0)).map_err(error)?;
    if found { Ok(()) } else { Err("Nom ou code incorrect".into()) }
}

#[tauri::command]
pub fn load_workspace(db: State<'_, Database>, username: String) -> Result<Value, String> {
    let conn = db.connection.lock().map_err(error)?;
    let data: Option<String> = conn.query_row("SELECT workspace FROM profiles WHERE username=?1", [username], |r| r.get(0)).optional().map_err(error)?;
    serde_json::from_str(&data.ok_or("Profil introuvable")?).map_err(error)
}

#[tauri::command]
pub fn save_workspace(db: State<'_, Database>, username: String, workspace: Value) -> Result<(), String> {
    for key in ["players","teams","chaseHistory","speedHistory"] {
        if !workspace[key].is_array() { return Err("Données invalides".into()); }
    }
    let conn = db.connection.lock().map_err(error)?;
    let changed = conn.execute("UPDATE profiles SET workspace=?1 WHERE username=?2", params![workspace.to_string(),username]).map_err(error)?;
    if changed == 0 { return Err("Profil introuvable".into()); }
    Ok(())
}

#[tauri::command]
pub fn change_code(db: State<'_, Database>, username: String, old_code: String, new_code: String) -> Result<(), String> {
    if new_code.len() != 6 || !new_code.bytes().all(|c| c.is_ascii_digit()) { return Err("Le code doit contenir 6 chiffres".into()); }
    let conn = db.connection.lock().map_err(error)?;
    let changed = conn.execute("UPDATE profiles SET code=?1 WHERE username=?2 AND code=?3", params![new_code,username,old_code]).map_err(error)?;
    if changed == 0 { Err("Code actuel incorrect".into()) } else { Ok(()) }
}

#[tauri::command]
pub fn delete_profile(db: State<'_, Database>, username: String, code: String) -> Result<(), String> {
    let conn = db.connection.lock().map_err(error)?;
    let changed = conn.execute("DELETE FROM profiles WHERE username=?1 AND code=?2", params![username,code]).map_err(error)?;
    if changed == 0 { Err("Code incorrect".into()) } else { Ok(()) }
}

#[tauri::command]
pub async fn read_backup() -> Result<Option<Value>, String> {
    let file = rfd::AsyncFileDialog::new().set_title("Importer une sauvegarde").add_filter("JSON", &["json"]).pick_file().await;
    match file {
        Some(file) => serde_json::from_slice(&file.read().await).map(Some).map_err(error),
        None => Ok(None)
    }
}

#[tauri::command]
pub async fn write_backup(username: String, workspace: Value) -> Result<bool, String> {
    let file = rfd::AsyncFileDialog::new().set_title("Exporter les données")
        .set_file_name(format!("parkour-pro-{}.json",username)).add_filter("JSON",&["json"]).save_file().await;
    if let Some(file) = file {
        let mut backup = workspace;
        backup["user"] = Value::String(username);
        file.write(serde_json::to_string_pretty(&backup).map_err(error)?.as_bytes()).await.map_err(error)?;
        Ok(true)
    } else { Ok(false) }
}

#[tauri::command]
pub fn database_path(db: State<'_, Database>) -> String { db.path.to_string_lossy().into_owned() }

pub struct LiveScores(pub Mutex<Value>);
pub struct ScoreWindowLock(pub Mutex<()>);

#[tauri::command]
pub fn publish_scores(app: AppHandle, state: State<'_, LiveScores>, scores: Value) -> Result<(), String> {
    *state.0.lock().map_err(error)? = scores.clone();
    app.emit("live-scores", scores).map_err(error)
}

#[tauri::command]
pub fn get_scores(state: State<'_, LiveScores>) -> Result<Value, String> {
    Ok(state.0.lock().map_err(error)?.clone())
}

#[tauri::command]
pub async fn open_scores(app: AppHandle, lock: State<'_, ScoreWindowLock>) -> Result<(), String> {
    // Two quick clicks can arrive before the first window has finished opening.
    let _guard = lock.0.lock().map_err(error)?;
    if let Some(window) = app.get_webview_window("scores") {
        window.show().map_err(error)?;
        window.unminimize().map_err(error)?;
        window.set_focus().map_err(error)?;
    } else {
        WebviewWindowBuilder::new(&app, "scores", WebviewUrl::App("index.html".into()))
            .title("PARKOUR-PRO · Scores").inner_size(1000.0, 680.0).build().map_err(error)?;
    }
    Ok(())
}

#[tauri::command]
pub fn open_devtools(window: tauri::WebviewWindow) -> Result<(), String> {
    #[cfg(debug_assertions)]
    {
        window.open_devtools();
        Ok(())
    }
    #[cfg(not(debug_assertions))]
    {
        let _ = window;
        Err("Outils disponibles en développement uniquement".into())
    }
}

