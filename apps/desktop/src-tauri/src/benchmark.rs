//! File-based, single-queue tests. Never open an existing file or a raw disk.
use crate::{Control, Result};
use serde_json::{json, Value};
use std::{
    fs::OpenOptions,
    io::{Read, Seek, SeekFrom, Write},
    path::Path,
    sync::atomic::Ordering,
    time::{Instant, SystemTime, UNIX_EPOCH},
};

const MIB: usize = 1 << 20;
const PAGE: usize = 4096;
const SAMPLES: usize = 256;

pub fn drive_letter(root: &str) -> Result<char> {
    match root.as_bytes() {
        [letter, b':', b'\\'] if letter.is_ascii_alphabetic() => {
            Ok(letter.to_ascii_uppercase() as char)
        }
        _ => Err("Choose a local drive letter.".into()),
    }
}

fn check(control: &Control) -> Result<()> {
    if control.load(Ordering::Relaxed) == 2 {
        return Err("Test cancelled.".into());
    }
    Ok(())
}

fn stats(mut times: Vec<f64>) -> Value {
    times.sort_by(f64::total_cmp);
    let n = times.len();
    json!({
        "average":times.iter().sum::<f64>() / n as f64,
        "p95":times[(n * 95).div_ceil(100) - 1],
        "maximum":times[n-1],
    })
}

pub fn measure(
    dir: &Path,
    free: u64,
    mode: &str,
    size: u32,
    control: &Control,
    mut progress: impl FnMut(&str, usize, usize),
) -> Result<Value> {
    let blocks = match mode {
        "core" if matches!(size, 64 | 256 | 1024) => size as usize,
        "latency" => 64,
        _ => return Err("Invalid benchmark settings.".into()),
    };
    if free < ((blocks + 256) * MIB) as u64 {
        return Err("Leave at least 256 MiB free beyond the test size.".into());
    }
    check(control)?;
    let seed = SystemTime::now().duration_since(UNIX_EPOCH)?.as_nanos();
    let path = dir.join(format!(".void-{}-{seed}.tmp", std::process::id()));
    let mut opts = OpenOptions::new();
    opts.read(true).write(true).create_new(true);
    #[cfg(windows)]
    {
        use std::os::windows::fs::OpenOptionsExt;
        const NO_BUFFERING: u32 = 0x20000000;
        const DELETE_ON_CLOSE: u32 = 0x04000000;
        opts.share_mode(0)
            .custom_flags(NO_BUFFERING | DELETE_ON_CLOSE);
    }
    let mut file = opts.open(&path).map_err(|e| {
        format!(
            "Could not create the temporary test file. Check write access and drive support. {e}"
        )
    })?;
    #[cfg(unix)]
    std::fs::remove_file(&path)?;

    // Align both the buffer address and every I/O to 4 KiB for Windows direct I/O.
    let mut buf = vec![0u8; MIB + PAGE];
    let start = buf.as_ptr().align_offset(PAGE);
    let block = &mut buf[start..start + MIB];
    let mut data = blake3::Hasher::new()
        .update(&seed.to_le_bytes())
        .finalize_xof();
    let mut write_time = std::time::Duration::ZERO;
    let total = if mode == "core" {
        blocks * 2
    } else {
        blocks + SAMPLES
    };
    for i in 0..blocks {
        check(control)?;
        if i % 8 == 0 {
            progress(
                if mode == "core" {
                    "Writing"
                } else {
                    "Preparing"
                },
                i,
                total,
            );
        }
        data.fill(block);
        let now = Instant::now();
        file.write_all(block)?;
        write_time += now.elapsed();
    }
    let now = Instant::now();
    file.sync_all()?;
    write_time += now.elapsed();
    check(control)?;
    let result = if mode == "core" {
        file.rewind()?;
        let mut read_time = std::time::Duration::ZERO;
        for i in 0..blocks {
            check(control)?;
            if i % 8 == 0 {
                progress("Reading", blocks + i, total);
            }
            let now = Instant::now();
            file.read_exact(block)?;
            read_time += now.elapsed();
        }
        let mb = (blocks * MIB) as f64 / 1e6;
        json!({"write": mb / write_time.as_secs_f64(), "read": mb / read_time.as_secs_f64()})
    } else {
        let mut times = Vec::with_capacity(SAMPLES);
        let mut random = [0u8; 8];
        for i in 0..SAMPLES {
            check(control)?;
            if i % 8 == 0 {
                progress("Sampling", blocks + i, total);
            }
            data.fill(&mut random);
            let page = u64::from_le_bytes(random) % (blocks * MIB / PAGE) as u64;
            let now = Instant::now();
            file.seek(SeekFrom::Start(page * PAGE as u64))?;
            file.read_exact(&mut block[..PAGE])?;
            times.push(now.elapsed().as_secs_f64() * 1000.);
        }
        stats(times)
    };
    check(control)?;
    drop(file);
    progress("Complete", total, total);
    Ok(result)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn restrict_targets_and_sizes() {
        assert_eq!(drive_letter("d:\\").unwrap(), 'D');
        for root in ["", "C:", "1:\\", "C:\\tmp", "\\\\server\\share", "D:;"] {
            assert!(drive_letter(root).is_err());
        }
        let dir = tempfile::tempdir().unwrap();
        for (size, free) in [(1, u64::MAX), (64, 319 * MIB as u64)] {
            assert!(measure(
                dir.path(),
                free,
                "core",
                size,
                &Control::default(),
                |_, _, _| {}
            )
            .is_err());
        }
        assert_eq!(dir.path().read_dir().unwrap().count(), 0);
    }
    #[test]
    fn io_and_cleanup() {
        let dir = tempfile::tempdir().unwrap();
        let keep = dir.path().join("existing");
        std::fs::write(&keep, b"untouched").unwrap();
        let c = Control::default();
        for (mode, key) in [("core", "read"), ("latency", "average")] {
            let r = measure(dir.path(), u64::MAX, mode, 64, &c, |_, _, _| {}).unwrap();
            assert!(r[key].as_f64().unwrap() > 0.);
        }
        let r = measure(dir.path(), u64::MAX, "core", 64, &c, |_, _, _| {
            c.store(2, Ordering::Relaxed)
        });
        assert!(r.unwrap_err().to_string().contains("cancelled"));
        assert_eq!(dir.path().read_dir().unwrap().count(), 1);
        assert_eq!(std::fs::read(keep).unwrap(), b"untouched");
    }
    #[test]
    fn nearest_rank() {
        let values = stats((1..=100).rev().map(f64::from).collect());
        assert_eq!(values, json!({"average":50.5,"maximum":100.0,"p95":95.0}));
    }
}
