use rusqlite::{params, Connection};
use serde_json::{json, Value};
use std::{
    fs,
    path::{Path, PathBuf},
    sync::Mutex,
};
use tauri::Manager;

const TABLES: [(&str, &str); 9] = [
    ("accounts", "accounts"),
    ("months", "monthly_records"),
    ("snapshots", "balance_snapshots"),
    ("incomes", "incomes"),
    ("adjustments", "financial_adjustments"),
    ("debts", "debts"),
    ("payments", "debt_payments"),
    ("wishes", "wishlist_items"),
    ("history", "historical_records"),
];
struct Store {
    db: Mutex<Connection>,
    path: PathBuf,
}
fn err<E: std::fmt::Display>(_: E) -> String {
    "عملیات فایل یا پایگاه داده انجام نشد. مسیر و مجوز دسترسی را بررسی کنید.".into()
}
fn default_settings() -> Value {
    json!({"theme":"dark","currency":"IRT","reserve":0,"commitments":0,"expectedSalary":0,"autoBackup":false,"backupPath":""})
}
fn read(db: &Connection, path: &Path) -> Result<Value, String> {
    let mut data = json!({"settings":default_settings()});
    for (key, table) in TABLES {
        let mut stmt = db
            .prepare(&format!("SELECT payload FROM {} ORDER BY rowid", table))
            .map_err(err)?;
        let rows = stmt.query_map([], |r| r.get::<_, String>(0)).map_err(err)?;
        let mut values = Vec::new();
        for row in rows {
            values.push(serde_json::from_str::<Value>(&row.map_err(err)?).map_err(err)?);
        }
        data[key] = json!(values);
    }
    let mut stmt = db
        .prepare("SELECT payload FROM settings WHERE id=1")
        .map_err(err)?;
    let mut rows = stmt.query([]).map_err(err)?;
    if let Some(row) = rows.next().map_err(err)? {
        let raw: String = row.get(0).map_err(err)?;
        data["settings"] = serde_json::from_str(&raw).map_err(err)?;
    }
    let revision: i64 = db
        .query_row("SELECT revision FROM metadata WHERE id=1", [], |r| r.get(0))
        .map_err(err)?;
    Ok(json!({"data":data,"revision":revision,"path":path.to_string_lossy()}))
}
fn validate(data: &Value) -> Result<(), String> {
    let invalid = || "ساختار یا مقادیر اطلاعات معتبر نیست.".to_string();
    if data.to_string().len() > 20 * 1024 * 1024 {
        return Err(invalid());
    }
    for (key, _) in TABLES {
        let rows = data[key].as_array().ok_or_else(invalid)?;
        if rows.len() > 100000 {
            return Err(invalid());
        }
        let mut ids = std::collections::HashSet::new();
        for row in rows {
            let id = row["id"].as_str().ok_or_else(invalid)?;
            if id.is_empty() || id.len() > 80 || !ids.insert(id) {
                return Err(invalid());
            }
            let obj = row.as_object().ok_or_else(invalid)?;
            let required_strings: &[&str] = match key {
                "accounts" => &["name", "type", "color", "icon", "notes", "updatedAt"],
                "months" => &["month", "status", "notes", "updatedAt"],
                "snapshots" => &["accountId", "monthId"],
                "incomes" => &[
                    "title", "type", "date", "month", "status", "notes", "source",
                ],
                "adjustments" => &["monthId", "type", "notes"],
                "debts" => &["title", "type", "date", "due", "notes"],
                "payments" => &["debtId", "date"],
                "wishes" => &["name", "category", "priority", "link", "notes", "updatedAt"],
                _ => &[],
            };
            for field in required_strings {
                if !row[*field].is_string() {
                    return Err(invalid());
                }
            }
            let required_numbers: &[&str] = match key {
                "accounts" | "snapshots" => &["balance"],
                "incomes" | "adjustments" | "payments" => &["amount"],
                "debts" => &["initial", "remaining"],
                "wishes" => &["price"],
                _ => &[],
            };
            for field in required_numbers {
                if !row[*field].is_i64() {
                    return Err(invalid());
                }
            }
            let booleans: &[&str] = match key {
                "accounts" => &["liquid", "spendable", "active"],
                "debts" => &["includedInAssets"],
                "wishes" => &["purchased"],
                _ => &[],
            };
            for field in booleans {
                if !row[*field].is_boolean() {
                    return Err(invalid());
                }
            }
            for field in ["name", "title"] {
                if let Some(value) = obj.get(field) {
                    let name = value.as_str().ok_or_else(invalid)?;
                    if name.trim().is_empty() || name.chars().count() > 120 {
                        return Err(invalid());
                    }
                }
            }
            if let Some(value) = obj.get("updatedAt") {
                if chrono::DateTime::parse_from_rfc3339(value.as_str().ok_or_else(invalid)?)
                    .is_err()
                {
                    return Err(invalid());
                }
            }
            if let Some(value) = obj.get("month").filter(|_| key != "history") {
                let value = value.as_str().ok_or_else(invalid)?;
                let parts: Vec<&str> = value.split('-').collect();
                if parts.len() != 2
                    || parts[0].len() != 4
                    || parts[1].len() != 2
                    || !(1300..=1499).contains(&parts[0].parse::<i32>().unwrap_or(0))
                    || !(1..=12).contains(&parts[1].parse::<i32>().unwrap_or(0))
                {
                    return Err(invalid());
                }
            }
            for field in ["balance", "amount", "price", "initial", "remaining"] {
                if let Some(v) = obj.get(field) {
                    let n = v.as_i64().ok_or_else(invalid)?;
                    if !(-1_000_000_000_000..=1_000_000_000_000).contains(&n)
                        || (field != "amount" && n < 0)
                        || (field == "amount" && key != "adjustments" && n < 0)
                    {
                        return Err(invalid());
                    }
                }
            }
            for value in obj.values() {
                if value.as_str().map_or(false, |s| s.len() > 8192) {
                    return Err(invalid());
                }
            }
            let fields: &[(&str, &[&str])] = match key {
                "accounts" => &[
                    (
                        "type",
                        &[
                            "bank", "cash", "saving", "fund", "gold", "currency", "other",
                        ],
                    ),
                    ("icon", &["wallet", "bank", "gem"]),
                ],
                "months" => &[("status", &["draft", "final"])],
                "incomes" => &[
                    ("type", &["salary", "bonus", "project", "side", "other"]),
                    ("status", &["received", "expected"]),
                    ("source", &["individual", "monthly"]),
                ],
                "adjustments" => &[(
                    "type",
                    &[
                        "loan",
                        "repayment",
                        "lending",
                        "collection",
                        "valuation",
                        "boundary",
                        "correction",
                        "transfer",
                    ],
                )],
                "debts" => &[("type", &["debt", "receivable"])],
                "wishes" => &[("priority", &["high", "medium", "low"])],
                _ => &[],
            };
            for (field, allowed) in fields {
                if !allowed.contains(&row[field].as_str().ok_or_else(invalid)?) {
                    return Err(invalid());
                }
            }
            if key == "adjustments" {
                let n = row["amount"].as_i64().ok_or_else(invalid)?;
                let t = row["type"].as_str().unwrap_or("");
                if (["loan", "collection"].contains(&t) && n < 0)
                    || (["repayment", "lending"].contains(&t) && n > 0)
                    || (t == "transfer" && n != 0)
                {
                    return Err(invalid());
                }
            }
            if (key == "payments" && row["amount"].as_i64().unwrap_or(0) <= 0)
                || (key == "wishes" && row["price"].as_i64().unwrap_or(0) <= 0)
            {
                return Err(invalid());
            }
        }
        let total: i128 = rows
            .iter()
            .flat_map(|row| {
                ["balance", "amount", "price", "initial", "remaining"]
                    .into_iter()
                    .filter_map(move |field| row[field].as_i64())
            })
            .map(|n| (n as i128).abs())
            .sum();
        if total > 1_000_000_000_000_000 {
            return Err(invalid());
        }
    }
    let mut dates = std::collections::HashSet::new();
    let mut periods = std::collections::HashSet::new();
    for r in data["history"].as_array().ok_or_else(invalid)? {
        let date = r["date"].as_str().ok_or_else(invalid)?;
        let parts: Vec<i64> = date.split('/').map(|s| s.parse().unwrap_or(0)).collect();
        let year = r["year"].as_i64().ok_or_else(invalid)?;
        let period = r["period"].as_str().ok_or_else(invalid)?;
        if parts.len() != 3
            || !(1300..=1499).contains(&year)
            || parts[0] != year
            || !(1..=12).contains(&parts[1])
            || !(1..=31).contains(&parts[2])
            || date.len() != 10
            || !["monthly", "annual"].contains(&period)
            || (period == "monthly" && r["month"].as_i64() != Some(parts[1]))
            || (period == "annual" && !r["month"].is_null())
            || !dates.insert(date)
            || !periods.insert(format!("{}:{}:{}", period, year, r["month"]))
            || !r["notes"].is_string()
        {
            return Err(invalid());
        }
        let breaks = [
            -61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060,
        ];
        let mut previous = breaks[0];
        let mut jump = 0;
        for boundary in breaks.iter().skip(1) {
            jump = boundary - previous;
            if year < *boundary {
                break;
            }
            previous = *boundary;
        }
        let mut n = year - previous;
        if jump - n < 6 {
            n = n - jump + (jump + 4) / 33 * 33;
        }
        let leap = ((n + 1) % 33 - 1) % 4 == 0;
        let days = if parts[1] <= 6 {
            31
        } else if parts[1] <= 11 || leap {
            30
        } else {
            29
        };
        if parts[2] > days {
            return Err(invalid());
        }
        for field in ["assets", "income", "expenses", "liabilities", "receivables"] {
            if field == "assets" || !r[field].is_null() {
                let n = r[field].as_i64().ok_or_else(invalid)?;
                if !(0..=1_000_000_000_000).contains(&n) {
                    return Err(invalid());
                }
            }
        }
    }
    let settings = data["settings"].as_object().ok_or_else(invalid)?;
    if let Some(years) = settings.get("financialYears") {
        let years = years.as_array().ok_or_else(invalid)?;
        if years.len() > 200 || years.iter().any(|y| !y.as_i64().map_or(false, |n| (1300..=1499).contains(&n))) {
            return Err(invalid());
        }
    }
    let currency = settings
        .get("currency")
        .and_then(Value::as_str)
        .ok_or_else(invalid)?;
    if currency.len() != 3 || !currency.bytes().all(|b| b.is_ascii_uppercase()) {
        return Err(invalid());
    }
    for field in ["reserve", "commitments", "expectedSalary"] {
        let n = settings
            .get(field)
            .and_then(Value::as_i64)
            .ok_or_else(invalid)?;
        if !(0..=1_000_000_000_000).contains(&n) {
            return Err(invalid());
        }
    }
    if !["dark", "light"].contains(&data["settings"]["theme"].as_str().ok_or_else(invalid)?)
        || !data["settings"]["autoBackup"].is_boolean()
        || !data["settings"]["backupPath"].is_string()
    {
        return Err(invalid());
    }
    for d in data["debts"].as_array().unwrap() {
        let paid: i64 = data["payments"]
            .as_array()
            .unwrap()
            .iter()
            .filter(|p| p["debtId"] == d["id"])
            .map(|p| p["amount"].as_i64().unwrap_or(0))
            .sum();
        if d["initial"].as_i64().ok_or_else(invalid)? - paid
            != d["remaining"].as_i64().ok_or_else(invalid)?
        {
            return Err(invalid());
        }
    }
    for m in data["months"].as_array().unwrap() {
        if m["status"] == "final"
            && !data["snapshots"]
                .as_array()
                .unwrap()
                .iter()
                .any(|r| r["monthId"] == m["id"])
        {
            return Err(invalid());
        }
    }
    for i in data["incomes"]
        .as_array()
        .unwrap()
        .iter()
        .filter(|i| i["source"] == "monthly")
    {
        let m = data["months"]
            .as_array()
            .unwrap()
            .iter()
            .find(|m| m["month"] == i["month"])
            .ok_or_else(invalid)?;
        if ![Some("salary"), Some("other")].contains(&i["type"].as_str())
            || (m["status"] == "draft" && i["status"] != "expected")
            || (m["status"] == "final" && i["status"] != "received")
        {
            return Err(invalid());
        }
    }
    Ok(())
}
fn backup(data: &Value, folder: &Path, prefix: &str) -> Result<(), String> {
    fs::create_dir_all(folder).map_err(err)?;
    let stamp = chrono::Utc::now();
    let file = folder.join(format!(
        "{}-{}.json",
        prefix,
        stamp.format("%Y%m%d-%H%M%S-%f")
    ));
    let value = json!({"schemaVersion":3,"appVersion":env!("CARGO_PKG_VERSION"),"exportedAt":stamp.to_rfc3339_opts(chrono::SecondsFormat::Millis,true),"data":data});
    fs::write(file, serde_json::to_vec_pretty(&value).map_err(err)?).map_err(err)
}
#[tauri::command]
fn load_state(store: tauri::State<Store>) -> Result<Value, String> {
    let mut db = store.db.lock().map_err(err)?;
    let tx = db.transaction().map_err(err)?;
    let result = read(&tx, &store.path)?;
    tx.commit().map_err(err)?;
    Ok(result)
}
#[tauri::command]
fn commit_state(
    store: tauri::State<Store>,
    data: Value,
    revision: i64,
    restore: bool,
) -> Result<Value, String> {
    let mut db = store.db.lock().map_err(err)?;
    commit(&mut db, &store.path, data, revision, restore)
}
fn commit(
    db: &mut Connection,
    path: &Path,
    data: Value,
    revision: i64,
    restore: bool,
) -> Result<Value, String> {
    validate(&data)?;
    let tx = db
        .transaction_with_behavior(rusqlite::TransactionBehavior::Immediate)
        .map_err(err)?;
    let current = read(&tx, path)?;
    if current["revision"].as_i64() != Some(revision) {
        return Err("اطلاعات در پنجره دیگری تغییر کرده است. برنامه را دوباره بارگذاری کنید.".into());
    }
    if restore {
        backup(
            &current["data"],
            &path.parent().unwrap().join("backups"),
            "before-restore",
        )?;
    }
    for (_, table) in TABLES.iter().rev() {
        tx.execute(&format!("DELETE FROM {}", table), [])
            .map_err(err)?;
    }
    for (key, table) in TABLES {
        for row in data[key].as_array().unwrap() {
            tx.execute(
                &format!("INSERT INTO {}(id,payload) VALUES(?1,?2)", table),
                params![row["id"].as_str().unwrap(), row.to_string()],
            )
            .map_err(err)?;
        }
    }
    tx.execute(
        "INSERT OR REPLACE INTO settings(id,payload) VALUES(1,?1)",
        [data["settings"].to_string()],
    )
    .map_err(err)?;
    tx.execute("UPDATE metadata SET revision=revision+1 WHERE id=1", [])
        .map_err(err)?;
    tx.commit().map_err(err)?;
    let mut result = read(db, path)?;
    if data["settings"]["autoBackup"] == true {
        let custom = data["settings"]["backupPath"].as_str().unwrap_or("");
        let folder = if custom.is_empty() {
            path.parent().unwrap().join("backups")
        } else {
            PathBuf::from(custom)
        };
        if backup(&data, &folder, "auto").is_err() {
            result["warning"] =
                json!("اطلاعات ذخیره شد، اما پشتیبان خودکار ساخته نشد. مسیر پوشه را بررسی کنید.");
        }
    }
    Ok(result)
}
#[tauri::command]
fn write_export(path: String, contents: String) -> Result<(), String> {
    if contents.len() > 50 * 1024 * 1024 {
        return Err("فایل بیش از حد بزرگ است.".into());
    }
    let p = PathBuf::from(path);
    if ![Some("json"), Some("csv")].contains(&p.extension().and_then(|v| v.to_str())) {
        return Err("نوع فایل مجاز نیست.".into());
    }
    fs::write(p, contents).map_err(err)
}
#[tauri::command]
fn write_excel(path: String, bytes: Vec<u8>) -> Result<(), String> {
    let p = PathBuf::from(path);
    if p.extension().and_then(|v| v.to_str()) != Some("xlsx") || bytes.len() > 50 * 1024 * 1024 {
        return Err("نوع یا اندازه فایل مجاز نیست.".into());
    }
    fs::write(p, bytes).map_err(err)
}
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            let folder = app.path().app_data_dir()?;
            fs::create_dir_all(&folder)?;
            let path = folder.join("daraei.sqlite");
            let db = Connection::open(&path)?;
            db.execute_batch("PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL;")?;
            let version: i64 = db.query_row("PRAGMA user_version", [], |r| r.get(0))?;
            if version > 3 {
                return Err("Database belongs to a newer Daraei version".into());
            }
            if version == 0 {
                db.execute_batch(include_str!("../migrations/001_initial.sql"))?;
            }
            if version < 2 {
                db.execute_batch(include_str!("../migrations/002_currency.sql"))?;
            }
            if version < 3 {
                db.execute_batch(include_str!("../migrations/003_history.sql"))?;
            }
            db.execute_batch("PRAGMA foreign_keys = ON;")?;
            app.manage(Store {
                db: Mutex::new(db),
                path,
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            load_state,
            commit_state,
            write_export,
            write_excel
        ])
        .run(tauri::generate_context!())
        .expect("Unable to start Daraei");
}

#[cfg(test)]
mod tests;
