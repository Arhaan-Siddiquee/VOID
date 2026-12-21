#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
#[cfg(windows)]
mod diagnostics;
#[cfg(windows)]
mod windows {
    use serde_json::{json, Value};
    use std::{path::PathBuf, sync::atomic::Ordering};
    use tauri::{AppHandle, Emitter, Manager, State};
    use void_desktop::*;
    #[derive(Default)]
    pub struct Service(std::sync::Mutex<Option<Control>>);
    fn db_path(app: &AppHandle) -> Result<PathBuf> {
        let path = app.path().app_local_data_dir()?;
        std::fs::create_dir_all(&path)?;
        Ok(path.join("history.db"))
    }
    pub(super) fn volumes() -> Vec<Value> {
        sysinfo::Disks::new_with_refreshed_list().iter().map(|d|json!({"root":d.mount_point().to_string_lossy(),"label":d.name().to_string_lossy(),"fs":d.file_system().to_string_lossy(),"total":d.total_space(),"free":d.available_space(),"kind":format!("{:?}",d.kind()),"removable":d.is_removable()})).collect()
    }
    async fn job<T: Send + 'static>(
        f: impl FnOnce() -> Result<T> + Send + 'static,
    ) -> std::result::Result<T, String> {
        tauri::async_runtime::spawn_blocking(move || f().map_err(|e| e.to_string()))
            .await
            .map_err(|e| e.to_string())?
    }
    #[tauri::command]
    async fn drives() -> std::result::Result<Vec<Value>, String> {
        job(|| Ok(volumes())).await
    }
    #[tauri::command]
    async fn read(app: AppHandle, q: Value) -> std::result::Result<Value, String> {
        job(move || query(&open(&db_path(&app)?)?, q)).await
    }
    fn reserve(app: &AppHandle) -> std::result::Result<Control, String> {
        let control = Control::default();
        {
            let service = app.state::<Service>();
            let mut lock = service.0.lock().unwrap();
            if lock.is_some() {
                return Err("A scan or drive test is already running.".into());
            }
            *lock = Some(control.clone());
        }
        Ok(control)
    }
    #[tauri::command]
    async fn drive_test(
        app: AppHandle,
        root: String,
        mode: String,
        size: u32,
    ) -> std::result::Result<Value, String> {
        let control = reserve(&app)?;
        let handle = app.clone();
        let result = job(move || super::diagnostics::run(handle, root, mode, size, control)).await;
        *app.state::<Service>().0.lock().unwrap() = None;
        result
    }
    #[tauri::command]
    async fn start(app: AppHandle, mut options: Options) -> std::result::Result<i64, String> {
        let control = reserve(&app)?;
        let handle = app.clone();
        let result = job(move || {
            let path = db_path(&handle)?;
            options
                .exclusions
                .push(path.parent().unwrap().to_string_lossy().into_owned());
            let drive = volumes()
                .into_iter()
                .filter(|d| {
                    options
                        .root
                        .to_lowercase()
                        .starts_with(&d["root"].as_str().unwrap().to_lowercase())
                })
                .max_by_key(|d| d["root"].as_str().unwrap().len())
                .unwrap_or(Value::Null);
            let mut db = open(&path)?;
            let token = control.clone();
            db.progress_handler(10000, Some(move || token.load(Ordering::Relaxed) == 2));
            scan(&mut db, options, drive, control, |p| {
                let _ = handle.emit("progress", p);
            })
        })
        .await;
        *app.state::<Service>().0.lock().unwrap() = None;
        result
    }
    #[tauri::command]
    fn control(state: State<Service>, action: u8) {
        if let Some(flag) = state.0.lock().unwrap().as_ref() {
            if flag.load(Ordering::Relaxed) != 2 {
                flag.store(action.min(2), Ordering::Relaxed)
            }
        }
    }
    #[tauri::command]
    async fn reveal(app: AppHandle, id: i64) -> std::result::Result<(), String> {
        job(move || {
            let path: String = open(&db_path(&app)?)?.query_row(
                "SELECT path FROM items WHERE id=?",
                [id],
                |r| r.get(0),
            )?;
            validate(path.as_ref())?;
            tauri_plugin_opener::reveal_item_in_dir(path)?;
            Ok(())
        })
        .await
    }
    #[tauri::command]
    fn updates_enabled() -> bool {
        option_env!("VOID_UPDATES") == Some("1")
    }
    pub fn run() {
        let mut builder = tauri::Builder::default().manage(Service::default());
        if updates_enabled() {
            builder = builder.plugin(tauri_plugin_updater::Builder::new().build())
        }
        builder
            .invoke_handler(tauri::generate_handler![
                drives,
                drive_test,
                start,
                read,
                control,
                reveal,
                updates_enabled
            ])
            .run(tauri::generate_context!())
            .expect("Unable to start VOID")
    }
    #[test]
    fn drive_detection() {
        assert!(volumes().iter().any(|v| v["total"].as_u64().unwrap() > 0))
    }
}
fn main() {
    #[cfg(windows)]
    windows::run()
}
