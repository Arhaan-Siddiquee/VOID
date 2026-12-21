use super::windows::volumes;
use serde_json::{json, Value};
use std::{
    os::windows::process::CommandExt,
    path::PathBuf,
    process::{Command, Stdio},
    sync::atomic::Ordering,
    time::{Duration, Instant},
};
use tauri::{AppHandle, Emitter};
use void_desktop::{benchmark, validate, Control, Result};

#[link(name = "kernel32")]
extern "system" {
    fn GetDriveTypeW(root: *const u16) -> u32;
}

pub fn run(
    app: AppHandle,
    root: String,
    mode: String,
    size: u32,
    control: Control,
) -> Result<Value> {
    let letter = benchmark::drive_letter(&root)?;
    let wide: Vec<_> = root.encode_utf16().chain(Some(0)).collect();
    // SAFETY: wide contains a validated, NUL-terminated drive root until the call returns.
    if !matches!(unsafe { GetDriveTypeW(wide.as_ptr()) }, 2 | 3) {
        return Err("Select a local fixed or removable drive.".into());
    }
    let volume = volumes()
        .into_iter()
        .find(|v| v["root"] == root)
        .ok_or("Drive disconnected. Refresh the drive list.")?;
    if mode == "health" {
        return health(letter, &control);
    }

    // A standard account may not be able to write to the system drive root.
    let mut dir = PathBuf::from(&root);
    let temp = std::env::temp_dir();
    if temp.starts_with(&dir) && validate(&temp).is_ok() {
        dir = temp;
    }
    validate(&dir)?;
    benchmark::measure(
        &dir,
        volume["free"].as_u64().unwrap_or_default(),
        &mode,
        size,
        &control,
        |phase, done, total| {
            let _ = app.emit(
                "test-progress",
                json!({"phase":phase,"percent":done*100/total}),
            );
        },
    )
}

fn health(letter: char, control: &Control) -> Result<Value> {
    let powershell =
        PathBuf::from(std::env::var_os("SystemRoot").ok_or("Windows directory unavailable")?)
            .join(r"System32\WindowsPowerShell\v1.0\powershell.exe");
    let mut child = Command::new(powershell)
        .args([
            "-NoLogo",
            "-NoProfile",
            "-NonInteractive",
            "-Command",
            include_str!("health.ps1"),
        ])
        .env("VOID_DRIVE", letter.to_string())
        .creation_flags(0x08000000) // CREATE_NO_WINDOW
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::null())
        .spawn()?;
    let started = Instant::now();
    while child.try_wait()?.is_none() {
        let cancelled = control.load(Ordering::Relaxed) == 2;
        if cancelled || started.elapsed() > Duration::from_secs(20) {
            let _ = child.kill();
            let _ = child.wait();
            return Err(if cancelled {
                "Test cancelled."
            } else {
                "Windows health query timed out."
            }
            .into());
        }
        std::thread::sleep(Duration::from_millis(100));
    }
    let out = child.wait_with_output()?;
    if !out.status.success() {
        return Err("Windows could not report health for this drive. The controller or account may restrict access.".into());
    }
    Ok(serde_json::from_slice(&out.stdout)?)
}
