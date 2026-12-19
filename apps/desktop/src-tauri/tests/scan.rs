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
