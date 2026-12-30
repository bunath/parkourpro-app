use rusqlite::{params, Connection, OpenFlags};
use serde_json::{json, Value};
use std::{path::{Path, PathBuf}, sync::Mutex};

pub struct Database {
    pub connection: Mutex<Connection>,
    pub path: PathBuf,
}

pub fn empty_workspace() -> Value {
    json!({"players":[],"teams":[],"chaseHistory":[],"speedHistory":[]})
}

impl Database {
    pub fn open(directory: &Path) -> Result<Self, Box<dyn std::error::Error>> {
        let path = directory.join("parkour-pro.db");
        let connection = Connection::open(&path)?;
        connection.execute_batch(
            "CREATE TABLE IF NOT EXISTS profiles (
                username TEXT PRIMARY KEY, code TEXT NOT NULL, workspace TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS migration (name TEXT PRIMARY KEY);"
        )?;
        let done: bool = connection.query_row(
            "SELECT EXISTS(SELECT 1 FROM migration WHERE name='electron')", [], |r| r.get(0)
        )?;
        if !done {
            if let Some(appdata) = std::env::var_os("APPDATA") {
                for name in ["parkour-pro-desktop", "PARKOUR-PRO", "parkour-pro"] {
                    let legacy = PathBuf::from(&appdata).join(name).join("parkour-pro.db");
                    if legacy != path && legacy.is_file() {
                        Self::migrate_legacy(&connection, &legacy)?;
                        break;
                    }
                }
            }
            connection.execute("INSERT OR IGNORE INTO migration(name) VALUES ('electron')", [])?;
        }
        Ok(Self { connection: Mutex::new(connection), path })
    }

    fn migrate_legacy(target: &Connection, path: &Path) -> Result<(), Box<dyn std::error::Error>> {
        let source = Connection::open_with_flags(path, OpenFlags::SQLITE_OPEN_READ_ONLY)?;
        let mut users = source.prepare("SELECT username, code FROM users")?;
        let rows = users.query_map([], |r| Ok((r.get::<_, String>(0)?, r.get::<_, String>(1)?)))?;
        for row in rows {
            let (username, code) = row?;
            let mut workspace = empty_workspace();
            let mut players = source.prepare("SELECT id,name,pseudo,photo FROM players WHERE owner=?1")?;
            let items = players.query_map([&username], |r| Ok(json!({
                "id":r.get::<_,String>(0)?, "name":r.get::<_,String>(1)?,
                "pseudo":r.get::<_,Option<String>>(2)?.unwrap_or_default(),
                "photo":r.get::<_,Option<String>>(3)?
            })))?;
            workspace["players"] = Value::Array(items.collect::<Result<Vec<_>,_>>()?);
            let mut teams = source.prepare("SELECT id,name,players FROM teams WHERE owner=?1")?;
            let items = teams.query_map([&username], |r| {
                let members: String = r.get(2)?;
                Ok(json!({"id":r.get::<_,String>(0)?, "name":r.get::<_,String>(1)?,
                    "players":serde_json::from_str::<Value>(&members).unwrap_or(json!([]))}))
            })?;
            workspace["teams"] = Value::Array(items.collect::<Result<Vec<_>,_>>()?);
            for (table, key) in [("chase_history","chaseHistory"),("speed_history","speedHistory")] {
                let mut statement = source.prepare(&format!("SELECT data FROM {} WHERE owner=?1 ORDER BY rowid DESC", table))?;
                let items = statement.query_map([&username], |r| {
                    let data: String = r.get(0)?;
                    Ok(serde_json::from_str::<Value>(&data).unwrap_or(Value::Null))
                })?;
                workspace[key] = Value::Array(items.collect::<Result<Vec<_>,_>>()?);
            }
            target.execute("INSERT OR IGNORE INTO profiles(username,code,workspace) VALUES (?1,?2,?3)",
                params![username,code,workspace.to_string()])?;
        }
        Ok(())
    }
}

