pub mod benchmark;
use rayon::prelude::*;
use rusqlite::{params, Connection};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::{
    fs::{self, File},
    io::Read,
    path::{Path, PathBuf},
    sync::{
        atomic::{AtomicU8, Ordering},
        Arc,
    },
    time::{Duration, SystemTime, UNIX_EPOCH},
};
use walkdir::WalkDir;
pub type Result<T> = std::result::Result<T, Box<dyn std::error::Error + Send + Sync>>;
pub type Control = Arc<AtomicU8>;
#[derive(Default, Serialize, Clone)]
pub struct Progress {
    pub files: u64,
    pub skipped: u64,
    pub bytes: u64,
    pub hashed: u64,
    pub excluded: u64,
    pub phase: &'static str,
    pub last: String,
}
#[derive(Deserialize, Default)]
pub struct Options {
    pub root: String,
    pub exclusions: Vec<String>,
    pub workers: usize,
    pub duplicates: bool,
}
pub fn open(path: &Path) -> Result<Connection> {
    let db = Connection::open(path)?;
    db.execute_batch("PRAGMA journal_mode=WAL; PRAGMA temp_store=FILE; PRAGMA cache_size=-16384;
CREATE TABLE IF NOT EXISTS scans(id INTEGER PRIMARY KEY,root TEXT,at INTEGER,drive TEXT,summary TEXT);
CREATE TABLE IF NOT EXISTS items(id INTEGER PRIMARY KEY,scan INTEGER,parent INTEGER,path TEXT,name TEXT,dir INTEGER,bytes INTEGER,files INTEGER,ext TEXT,category TEXT,modified INTEGER,digest TEXT);
CREATE INDEX IF NOT EXISTS children ON items(scan,parent,bytes);
CREATE INDEX IF NOT EXISTS sizes ON items(scan,dir,bytes);
CREATE INDEX IF NOT EXISTS copies ON items(scan,digest) WHERE digest IS NOT NULL;")?;
    Ok(db)
}
fn check(c: &Control) -> Result<()> {
    loop {
        match c.load(Ordering::Relaxed) {
            1 => std::thread::sleep(Duration::from_millis(70)),
            2 => return Err("Scan cancelled".into()),
            _ => return Ok(()),
        }
    }
}
fn safe(m: &fs::Metadata) -> bool {
    #[cfg(windows)]
    {
        use std::os::windows::fs::MetadataExt;
        if m.file_attributes() & 0x400 != 0 {
            return false;
        }
    }
    !m.file_type().is_symlink() && (m.is_dir() || m.is_file())
}
pub fn validate(path: &Path) -> Result<()> {
    if !path.is_absolute()
        || path
            .components()
            .any(|p| matches!(p, std::path::Component::ParentDir))
    {
        return Err("Use an absolute path without ..".into());
    }
    #[cfg(windows)]
    if !matches!(path.components().next(),Some(std::path::Component::Prefix(p)) if matches!(p.kind(),std::path::Prefix::Disk(_)))
    {
        return Err("Select a local drive or folder".into());
    }
    for p in path.ancestors() {
        if !safe(&fs::symlink_metadata(p)?) {
            return Err("Links and reparse points are excluded".into());
        }
    }
    Ok(())
}
fn category(ext: &str) -> &'static str {
    match ext {
        "mov" | "mkv" | "mp4" | "avi" | "webm" | "m4v" => "Video",
        "mp3" | "wav" | "ogg" | "m4a" | "flac" => "Audio",
        "jpg" | "jpeg" | "png" | "webp" | "gif" | "svg" | "heic" | "raw" | "psd" => "Images",
        "zip" | "rar" | "7z" | "iso" | "gz" | "tar" | "xz" => "Archives",
        "exe" | "msi" | "dll" | "sys" => "Software",
        "pdf" | "txt" | "docx" | "pptx" | "xlsx" | "csv" | "md" => "Documents",
        "rs" | "ts" | "js" | "py" | "json" | "cpp" | "tsx" | "html" | "css" => "Code",
        _ => "Other",
    }
}
fn modified(m: &fs::Metadata) -> u64 {
    m.modified()
        .ok()
        .and_then(|v| v.duration_since(UNIX_EPOCH).ok())
        .unwrap_or_default()
        .as_secs()
}
fn hash(path: &str, size: u64, time: u64, c: &Control) -> Result<String> {
    validate(Path::new(path))?;
    let mut opts = File::options();
    opts.read(true);
    #[cfg(windows)]
    {
        use std::os::windows::fs::OpenOptionsExt;
        opts.custom_flags(0x00200000).share_mode(1);
    }
    let mut f = opts.open(path)?;
    let before = f.metadata()?;
    if !safe(&before) || before.len() != size || modified(&before) != time {
        return Err("File changed".into());
    }
    let mut h = blake3::Hasher::new();
    let mut chunk = vec![0; 262144];
    let mut read = 0;
    loop {
        check(c)?;
        let n = f.read(&mut chunk)?;
        if n == 0 {
            break;
        }
        read += n as u64;
        h.update(&chunk[..n]);
    }
    if read != size || before.modified()? != f.metadata()?.modified()? {
        return Err("File changed during comparison".into());
    }
    Ok(h.finalize().to_hex().to_string())
}
#[derive(Default)]
struct Folder {
    id: i64,
    bytes: u64,
    files: u64,
}
fn finish(db: &Connection, stack: &mut Vec<Folder>) -> Result<()> {
    let f = stack.pop().unwrap();
    db.prepare_cached("UPDATE items SET bytes=?,files=? WHERE id=?")?
        .execute(params![f.bytes, f.files, f.id])?;
    if let Some(parent) = stack.last_mut() {
        parent.bytes += f.bytes;
        parent.files += f.files
    }
    Ok(())
}
pub fn scan(
    db: &mut Connection,
    o: Options,
    drive: Value,
    c: Control,
    mut report: impl FnMut(&Progress),
) -> Result<i64> {
    let root = PathBuf::from(o.root.trim());
    validate(&root)?;
    fs::read_dir(&root)?;
    let excludes: Vec<_> = o
        .exclusions
        .iter()
        .filter(|s| !s.trim().is_empty())
        .map(|s| PathBuf::from(s.trim().to_lowercase()))
        .collect();
    let tx = db.transaction()?;
    tx.execute(
        "INSERT INTO scans(root,at,drive) VALUES(?,?,?)",
        params![
            root.to_str(),
            SystemTime::now().duration_since(UNIX_EPOCH)?.as_secs(),
            drive.to_string()
        ],
    )?;
    let scan = tx.last_insert_rowid();
    let mut stack: Vec<Folder> = vec![];
    let mut p = Progress {
        phase: "Indexing",
        ..Default::default()
    };
    let mut it = WalkDir::new(&root)
        .follow_links(false)
        .follow_root_links(false)
        .max_open(32)
        .into_iter();
    let mut last = std::time::Instant::now();
    while let Some(entry) = it.next() {
        check(&c)?;
        if last.elapsed() > Duration::from_millis(160) {
            report(&p);
            last = std::time::Instant::now()
        }
        let e = match entry {
            Ok(e) => e,
            Err(err) => {
                p.skipped += 1;
                p.last = err.to_string();
                continue;
            }
        };
        let depth = e.depth();
        while stack.len() > depth {
            finish(&tx, &mut stack)?
        }
        let path = e.path();
        let dir = e.file_type().is_dir();
        if excludes
            .iter()
            .any(|x| Path::new(&path.to_string_lossy().to_lowercase()).starts_with(x))
        {
            if depth == 0 {
                return Err("Location excluded in Settings".into());
            }
            if dir {
                it.skip_current_dir()
            }
            p.excluded += 1;
            continue;
        }
        let metadata = fs::symlink_metadata(path);
        if depth >= 256 || path.to_str().is_none() || !metadata.as_ref().is_ok_and(safe) {
            if dir {
                it.skip_current_dir()
            }
            p.skipped += 1;
            p.last = format!("Skipped {}", path.display());
            continue;
        }
        let m = metadata?;
        let ext = if dir {
            String::new()
        } else {
            path.extension()
                .unwrap_or_default()
                .to_string_lossy()
                .to_lowercase()
        };
        let bytes = if dir { 0 } else { m.len() };
        tx.prepare_cached("INSERT INTO items(scan,parent,path,name,dir,bytes,files,ext,category,modified) VALUES(?,?,?,?,?,?,?,?,?,?)")?.execute(params![scan,stack.last().map_or(0,|f|f.id),path.to_str(),e.file_name().to_string_lossy(),dir,bytes,!dir,ext,if dir{"Folders"}else{category(&ext)},modified(&m)])?;
        if dir {
            stack.push(Folder {
                id: tx.last_insert_rowid(),
                ..Default::default()
            })
        } else if let Some(parent) = stack.last_mut() {
            parent.bytes += bytes;
            parent.files += 1;
            p.bytes += bytes;
            p.files += 1
        }
    }
    while !stack.is_empty() {
        finish(&tx, &mut stack)?
    }
    if o.duplicates {
        p.phase = "Hashing equal sizes";
        report(&p);
        let pool = rayon::ThreadPoolBuilder::new()
            .num_threads(o.workers.clamp(1, 8))
            .build()?;
        let mut statement=tx.prepare("SELECT id,path,bytes,modified FROM items WHERE scan=?1 AND dir=0 AND bytes IN (SELECT bytes FROM items WHERE scan=?1 AND dir=0 AND bytes>0 GROUP BY bytes HAVING COUNT(*)>1)")?;
        let mut rows = statement.query([scan])?;
        loop {
            check(&c)?;
            let mut batch = Vec::new();
            while batch.len() < 32 {
                let Some(row) = rows.next()? else { break };
                batch.push((
                    row.get::<_, i64>(0)?,
                    row.get::<_, String>(1)?,
                    row.get::<_, u64>(2)?,
                    row.get::<_, u64>(3)?,
                ))
            }
            if batch.is_empty() {
                break;
            }
            let results = pool.install(|| {
                batch
                    .par_iter()
                    .map(|(id, path, size, time)| (*id, hash(path, *size, *time, &c)))
                    .collect::<Vec<_>>()
            });
            for (id, result) in results {
                match result {
                    Ok(digest) => {
                        tx.prepare_cached("UPDATE items SET digest=? WHERE id=?")?
                            .execute(params![digest, id])?;
                        p.hashed += 1
                    }
                    Err(err) => {
                        p.skipped += 1;
                        p.last = err.to_string()
                    }
                }
            }
            report(&p)
        }
    }
    check(&c)?;
    p.phase = "Complete";
    tx.execute(
        "UPDATE scans SET summary=? WHERE id=?",
        params![serde_json::to_string(&p)?, scan],
    )?;
    tx.commit()?;
    report(&p);
    Ok(scan)
}

pub fn query(db: &Connection, q: Value) -> Result<Value> {
    let id = q["id"].as_i64().unwrap_or(0);
    let field = |k: &str| q[k].as_str().unwrap_or("");
    let offset = q["offset"].as_u64().unwrap_or(0).min(i64::MAX as u64);
    let mode = field("mode");
    let condition=match mode{
"map"=>"parent=:parent","folders"=>"dir=1 AND parent!=0","files"=>"dir=0","copies"=>"digest=:digest AND digest IS NOT NULL",
"old"=>"dir=0 AND modified>0 AND modified<unixepoch()-31536000",
"forgotten"=>"dir=0 AND bytes>=104857600 AND modified>0 AND modified<unixepoch()-15552000",
"temporary"=>"dir=0 AND (ext IN ('tmp','temp','part','crdownload') OR instr(lower(replace(path,char(92),'/')),'/temp/')>0)",
"downloads"=>"dir=0 AND bytes>=104857600 AND instr(lower(replace(path,char(92),'/')),'/downloads/')>0",
_=>"0"};
    let sort = match field("sort") {
        "name" => "name COLLATE NOCASE",
        "date" => "modified DESC",
        "small" => "bytes",
        _ => "bytes DESC",
    };
    let sql=match mode{
"history"=>"SELECT id,root,at,drive,summary FROM scans ORDER BY id DESC LIMIT 101 OFFSET :offset".to_owned(),
"distribution"=>"SELECT category,sum(bytes) AS bytes,count(*) AS files FROM items WHERE scan=:id AND dir=0 GROUP BY category ORDER BY bytes DESC".to_owned(),
"groups"=>"SELECT digest,bytes,count(*) AS files,bytes*(count(*)-1) AS savings FROM items WHERE scan=:id AND digest IS NOT NULL GROUP BY digest,bytes HAVING count(*)>1 ORDER BY savings DESC,digest LIMIT 101 OFFSET :offset".to_owned(),
"potential"=>"SELECT coalesce(sum(n),0) AS bytes,count(*) AS groupsCount FROM (SELECT bytes*(count(*)-1) AS n FROM items WHERE scan=:id AND digest IS NOT NULL GROUP BY digest,bytes HAVING count(*)>1)".to_owned(),
_=>format!("SELECT id,name,path,bytes,files,category,ext,modified,dir FROM items WHERE scan=:id AND {condition} AND (:name='' OR instr(lower(name),lower(:name))>0) AND (:category='' OR category=:category) AND (:ext='' OR ext=lower(:ext)) AND bytes BETWEEN :min AND :max ORDER BY {sort},id LIMIT 101 OFFSET :offset")};
    let mut stmt = db.prepare(&sql)?;
    for (name, value) in [
        (":id", json!(id)),
        (":offset", json!(offset)),
        (":parent", json!(q["parent"].as_i64().unwrap_or(0))),
        (":name", json!(field("name"))),
        (":digest", json!(field("digest"))),
        (":category", json!(field("category"))),
        (":ext", json!(field("ext").trim_start_matches('.'))),
        (":min", json!(q["min"].as_u64().unwrap_or(0))),
        (":max", json!(q["max"].as_u64().unwrap_or(i64::MAX as u64))),
    ] {
        if let Some(index) = stmt.parameter_index(name)? {
            if let Some(text) = value.as_str() {
                stmt.raw_bind_parameter(index, text)?
            } else {
                stmt.raw_bind_parameter(index, value)?
            }
        }
    }
    let mut rows = stmt.raw_query();
    let mut out = vec![];
    while let Some(r) = rows.next()? {
        let mut obj = json!({});
        for (i, key) in r.as_ref().column_names().iter().enumerate() {
            obj[*key] = match r.get_ref(i)? {
                rusqlite::types::ValueRef::Integer(n) => json!(n),
                rusqlite::types::ValueRef::Text(t) => {
                    if matches!(*key, "drive" | "summary") {
                        serde_json::from_slice(t)?
                    } else {
                        json!(std::str::from_utf8(t)?)
                    }
                }
                _ => Value::Null,
            }
        }
        out.push(obj)
    }
    Ok(Value::Array(out))
}
