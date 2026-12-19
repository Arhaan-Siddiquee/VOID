use serde_json::json;
use std::{fs, sync::atomic::Ordering};
use void_desktop::*;
fn options(p: &std::path::Path) -> Options {
    Options {
        root: p.display().to_string(),
        duplicates: true,
        workers: 2,
        ..Default::default()
    }
}
#[test]
fn snapshot() {
    let t = tempfile::tempdir().unwrap();
    let root = t.path();
    let folder = root.join("Downloads");
    fs::create_dir(&folder).unwrap();
    for (file, bytes) in [
        ("a.txt", "abc"),
        ("b.txt", "abc"),
        ("c.txt", "xyz"),
        ("skip.tmp", "longer"),
    ] {
        fs::write(folder.join(file), bytes).unwrap()
    }
    let mut db = open(std::path::Path::new(":memory:")).unwrap();
    let mut opts = options(root);
    opts.exclusions
        .push(folder.join("skip.tmp").display().to_string());
    let id = scan(&mut db, opts, json!(null), Control::default(), |_| {}).unwrap();
    let get = |m| query(&db, json!({"mode":m,"id":id})).unwrap();
    assert_eq!(get("history")[0]["summary"]["files"], 3);
    assert_eq!(get("folders")[0]["bytes"], 9);
    assert_eq!(get("map")[0]["files"], 3);
    assert_eq!(get("groups")[0]["files"], 2);
    assert_eq!(get("potential")[0]["bytes"], 3);
    assert_eq!(get("distribution")[0]["category"], "Documents");
    assert_eq!(
        query(
            &db,
            json!({"mode":"files","id":id,"ext":".TXT","name":"B","min":3,"max":3})
        )
        .unwrap()[0]["name"],
        "b.txt"
    );
}
#[test]
fn cancellation_rolls_back() {
    let t = tempfile::tempdir().unwrap();
    let mut db = open(":memory:".as_ref()).unwrap();
    let c = Control::default();
    c.store(2, Ordering::Relaxed);
    assert!(scan(&mut db, options(t.path()), json!(null), c, |_| {}).is_err());
    assert_eq!(query(&db, json!({"mode":"history"})).unwrap(), json!([]))
}
#[cfg(unix)]
#[test]
fn links_and_denied() {
    use std::os::unix::fs::{symlink, PermissionsExt};
    let t = tempfile::tempdir().unwrap();
    let denied = t.path().join("locked");
    fs::create_dir(&denied).unwrap();
    symlink(t.path(), t.path().join("loop")).unwrap();
    fs::set_permissions(&denied, fs::Permissions::from_mode(0)).unwrap();
    let mut db = open(":memory:".as_ref()).unwrap();
    let mut skipped = 0;
    scan(
        &mut db,
        options(t.path()),
        json!(null),
        Control::default(),
        |p| skipped = p.skipped,
    )
    .unwrap();
    let inaccessible = fs::read_dir(&denied).is_err();
    fs::set_permissions(&denied, fs::Permissions::from_mode(0o700)).unwrap();
    assert_eq!(skipped, 1 + u64::from(inaccessible))
}

#[test]
fn interrupted_hashing_preserves_committed_history() {
    let t = tempfile::tempdir().unwrap();
    let root = t.path().join("assets");
    fs::create_dir(&root).unwrap();
    let path = t.path().join("snapshots.db");
    let mut db = open(&path).unwrap();
    fs::write(root.join("original.dat"), [4; 1024]).unwrap();
    let id = scan(
        &mut db,
        options(&root),
        json!({"root":"test"}),
        Control::default(),
        |_| {},
    )
    .unwrap();
    fs::copy(root.join("original.dat"), root.join("other.dat")).unwrap();
    let control = Control::default();
    let outcome = scan(&mut db, options(&root), json!(null), control.clone(), |p| {
        if p.phase == "Hashing equal sizes" {
            control.store(2, Ordering::Relaxed)
        }
    });
    assert!(outcome.is_err());
    drop(db);
    let db = open(&path).unwrap();
    let history = query(&db, json!({"mode":"history"})).unwrap();
    assert_eq!(history.as_array().unwrap().len(), 1);
    assert_eq!(history[0]["drive"]["root"], "test");
    assert_eq!(history[0]["id"], id);
    assert_eq!(history[0]["summary"]["bytes"], 1024);
}

#[test]
fn page_boundaries_and_filters() {
    let t = tempfile::tempdir().unwrap();
    for n in 0..120 {
        fs::write(t.path().join(format!("clip-{n:03}.mp4")), vec![0; n]).unwrap()
    }
    let mut db = open(":memory:".as_ref()).unwrap();
    let id = scan(
        &mut db,
        options(t.path()),
        json!(null),
        Control::default(),
        |_| {},
    )
    .unwrap();
    let page = |offset| {
        query(
            &db,
            json!({"mode":"files","id":id,"offset":offset,"category":"Video"}),
        )
        .unwrap()
    };
    let first = page(0);
    let second = page(100);
    assert_eq!(first.as_array().unwrap().len(), 101);
    assert_eq!(first[100], second[0]);
    assert_eq!(second.as_array().unwrap().len(), 20);
    assert_eq!(second[19]["bytes"], 0);
    assert_eq!(
        query(
            &db,
            json!({"mode":"files","id":id,"sort":"name","min":70,"max":75})
        )
        .unwrap()[0]["name"],
        "clip-070.mp4"
    );
}

#[test]
fn pause_then_resume() {
    let t = tempfile::tempdir().unwrap();
    fs::write(t.path().join("a.tmp"), "contents").unwrap();
    let control = Control::default();
    control.store(1, Ordering::Relaxed);
    let flag = control.clone();
    let mut db = open(":memory:".as_ref()).unwrap();
    let start = std::time::Instant::now();
    let resume = std::thread::spawn(move || {
        std::thread::sleep(std::time::Duration::from_millis(120));
        flag.store(0, Ordering::Relaxed)
    });
    let id = scan(&mut db, options(t.path()), json!(null), control, |_| {}).unwrap();
    assert!(start.elapsed().as_millis() >= 100);
    resume.join().unwrap();
    assert_eq!(
        query(&db, json!({"mode":"temporary","id":id})).unwrap()[0]["name"],
        "a.tmp"
    );
}
