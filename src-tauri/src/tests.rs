use super::*;
use std::sync::atomic::{AtomicU64, Ordering};

static COUNTER: AtomicU64 = AtomicU64::new(0);

struct TestFolder(PathBuf);
impl TestFolder {
    fn new() -> Self {
        let root = PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("target/native-tests");
        let folder = root.join(format!(
            "{}-{}-{}",
            std::process::id(),
            chrono::Utc::now().timestamp_nanos_opt().unwrap(),
            COUNTER.fetch_add(1, Ordering::Relaxed)
        ));
        fs::create_dir_all(&folder).unwrap();
        Self(folder)
    }
    fn database(&self) -> PathBuf {
        self.0.join("daraei.sqlite")
    }
}
impl Drop for TestFolder {
    fn drop(&mut self) {
        let root =
            fs::canonicalize(PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("target/native-tests"))
                .unwrap();
        let target = fs::canonicalize(&self.0).unwrap();
        assert!(target.starts_with(&root) && target != root);
        fs::remove_dir_all(target).unwrap();
    }
}
fn database(path: &Path) -> Connection {
    let db = Connection::open(path).unwrap();
    db.execute_batch(include_str!("../migrations/001_initial.sql"))
        .unwrap();
    db.execute_batch(include_str!("../migrations/002_currency.sql"))
        .unwrap();
    db.execute_batch(include_str!("../migrations/003_history.sql"))
        .unwrap();
    db
}
fn sample() -> Value {
    let mut data = json!({"settings":default_settings()});
    for (key, _) in TABLES {
        data[key] = json!([]);
    }
    data["accounts"] = json!([{"id":"bank","name":"حساب اصلی","type":"bank","balance":85000000,"color":"#14b8a6","icon":"bank","notes":"","liquid":true,"spendable":true,"active":true,"updatedAt":"2026-12-05T12:00:00.000Z"}]);
    data["months"] = json!([{"id":"m8","month":"1405-08","status":"final","notes":"","updatedAt":"2026-12-05T12:00:00.000Z"},{"id":"m9","month":"1405-09","status":"final","notes":"","updatedAt":"2026-12-05T12:00:00.000Z"}]);
    data["snapshots"] = json!([{"id":"s8","monthId":"m8","accountId":"bank","balance":70000000},{"id":"s9","monthId":"m9","accountId":"bank","balance":85000000}]);
    data["incomes"] = json!([{"id":"salary","title":"حقوق","amount":25000000,"type":"salary","date":"1405/09/01","month":"1405-09","status":"received","notes":"","source":"individual"}]);
    data
}

#[test]
fn history_roundtrip_and_validation() {
    let folder = TestFolder::new();
    let mut db = database(&folder.database());
    let mut data = sample();
    data["history"] = json!([{"id":"h1","period":"annual","year":1403,"month":null,
        "date":"1403/12/30","assets":120000000,"income":null,"expenses":null,
        "liabilities":null,"receivables":null,"notes":""}]);
    validate(&data).unwrap();
    let before = data["accounts"].clone();
    commit(&mut db, &folder.database(), data.clone(), 0, false).unwrap();
    let loaded = read(&db, &folder.database()).unwrap();
    assert_eq!(loaded["data"]["history"], data["history"]);
    assert_eq!(loaded["data"]["accounts"], before);
    data["history"][0]["year"] = json!(1404);
    data["history"][0]["date"] = json!("1404/12/30");
    assert!(validate(&data).is_err());
    data["history"][0]["date"] = json!("1404/12/29");
    validate(&data).unwrap();
    let mut duplicate = data["history"][0].clone();
    duplicate["id"] = json!("h2");
    data["history"].as_array_mut().unwrap().push(duplicate);
    assert!(validate(&data).is_err());
}

#[test]
fn sqlite_state_survives_reopen() {
    let folder = TestFolder::new();
    let path = folder.database();
    {
        let mut db = database(&path);
        let result = commit(&mut db, &path, sample(), 0, false).unwrap();
        assert_eq!(result["revision"], 1);
    }
    let db = database(&path);
    assert_eq!(read(&db, &path).unwrap()["data"], sample());
}
#[test]
fn revision_conflict_preserves_saved_data() {
    let folder = TestFolder::new();
    let path = folder.database();
    let mut db = database(&path);
    commit(&mut db, &path, sample(), 0, false).unwrap();
    let mut changed = sample();
    changed["accounts"][0]["balance"] = json!(1);
    assert!(commit(&mut db, &path, changed, 0, false).is_err());
    assert_eq!(read(&db, &path).unwrap()["data"], sample());
}
#[test]
fn restore_failure_rolls_back_and_keeps_safety_backup() {
    let folder = TestFolder::new();
    let path = folder.database();
    let mut db = database(&path);
    commit(&mut db, &path, sample(), 0, false).unwrap();
    db.execute_batch("CREATE TRIGGER inject_failure BEFORE INSERT ON accounts WHEN json_extract(NEW.payload,'$.name')='FAIL' BEGIN SELECT RAISE(ABORT,'Injected failure'); END").unwrap();
    let mut changed = sample();
    changed["accounts"][0]["name"] = json!("FAIL");
    assert!(commit(&mut db, &path, changed, 1, true).is_err());
    let saved = read(&db, &path).unwrap();
    assert_eq!(saved["data"], sample());
    assert_eq!(saved["revision"], 1);
    let files: Vec<_> = fs::read_dir(folder.0.join("backups")).unwrap().collect();
    assert_eq!(files.len(), 1);
    let contents: Value =
        serde_json::from_slice(&fs::read(files[0].as_ref().unwrap().path()).unwrap()).unwrap();
    assert_eq!(contents["data"], sample());
    assert_eq!(contents["schemaVersion"], 3);
}
#[test]
fn quick_balance_change_preserves_monthly_snapshots() {
    let folder = TestFolder::new();
    let path = folder.database();
    let mut db = database(&path);
    commit(&mut db, &path, sample(), 0, false).unwrap();
    let mut changed = sample();
    changed["accounts"][0]["balance"] = json!(1);
    commit(&mut db, &path, changed, 1, false).unwrap();
    assert_eq!(
        read(&db, &path).unwrap()["data"]["snapshots"],
        sample()["snapshots"]
    );
}
#[test]
fn foreign_keys_enforced_by_native_sqlite() {
    let db = database(Path::new(":memory:"));
    assert!(db
        .execute(
            "INSERT INTO balance_snapshots(id,payload) VALUES(?1,?2)",
            params![
                "bad",
                json!({"id":"bad","accountId":"missing","monthId":"missing","balance":1})
                    .to_string()
            ]
        )
        .is_err());
}
#[test]
fn validates_money_and_adjustment_signs() {
    let mut data = sample();
    data["accounts"][0]["balance"] = json!(0.5);
    assert!(validate(&data).is_err());
    data = sample();
    data["adjustments"] = json!([{"id":"a","monthId":"m9","type":"loan","amount":-1,"notes":""}]);
    assert!(validate(&data).is_err());
}
#[test]
fn automatic_backup_failure_is_warning_after_successful_commit() {
    let folder = TestFolder::new();
    let path = folder.database();
    let mut db = database(&path);
    let blocker = folder.0.join("file-not-directory");
    fs::write(&blocker, b"test").unwrap();
    let mut data = sample();
    data["settings"]["autoBackup"] = json!(true);
    data["settings"]["backupPath"] = json!(blocker.to_string_lossy());
    let result = commit(&mut db, &path, data.clone(), 0, false).unwrap();
    assert!(result["warning"].is_string());
    assert_eq!(result["data"], data);
    assert_eq!(result["revision"], 1);
}
#[test]
fn draft_aggregate_income_cannot_be_received() {
    let mut data = sample();
    data["months"][1]["status"] = json!("draft");
    data["incomes"][0]["source"] = json!("monthly");
    assert!(validate(&data).is_err());
    data["incomes"][0]["status"] = json!("expected");
    assert!(validate(&data).is_ok());
}
