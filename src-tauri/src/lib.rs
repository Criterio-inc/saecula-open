// Skalet: eget fönster, sparfiler via Macens spara-dialog, länkar och mejlutkast i standardprogrammen.
// Med SAECULA_PERF=<fil> startar appen ett prestandaprov i spelet och skriver resultatet till filen.
use tauri::Manager;

/// Avsluta spelet från huvudmenyn.
#[tauri::command]
fn quit_app(app: tauri::AppHandle) { app.exit(0); }

#[tauri::command]
fn perf_requested() -> bool { std::env::var("SAECULA_PERF").is_ok() }

#[tauri::command]
fn perf_seconds() -> u64 { std::env::var("SAECULA_PERF_SECONDS").ok().and_then(|v| v.parse().ok()).unwrap_or(20) }

#[tauri::command]
fn perf_report(text: String) -> Result<(), String> {
  let path = std::env::var("SAECULA_PERF").map_err(|_| "inget prov begärt".to_string())?;
  std::fs::write(path, text).map_err(|e| e.to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  tauri::Builder::default()
    .plugin(tauri_plugin_dialog::init())
    .plugin(tauri_plugin_fs::init())
    .plugin(tauri_plugin_opener::init())
    .invoke_handler(tauri::generate_handler![quit_app, perf_requested, perf_seconds, perf_report])
    .setup(|app| {
      // Startas appen från Program medan installationsavbilden fortfarande är öppen, stängs avbilden: installationen är klar.
      let from_applications = std::env::current_exe().map(|p| p.starts_with("/Applications")).unwrap_or(false);
      if from_applications && std::path::Path::new("/Volumes/Saecula/Saecula.app").exists() {
        let _ = std::process::Command::new("/usr/bin/hdiutil").args(["detach", "/Volumes/Saecula", "-quiet"]).spawn();
      }
      // Under provet ligger fönstret överst, annars slutar macOS rita i det och mätningen stannar.
      if std::env::var("SAECULA_PERF").is_ok() {
        if let Some(window) = app.get_webview_window("main") {
          let _ = window.set_always_on_top(true);
          let _ = window.set_focus();
        }
      }
      Ok(())
    })
    .run(tauri::generate_context!())
    .expect("Saecula kunde inte starta");
}
