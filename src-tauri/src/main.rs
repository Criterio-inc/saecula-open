// Saecula som Mac-app: ett tunt skal runt spelet i dist/.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
  saecula_lib::run();
}
