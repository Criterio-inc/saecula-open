// Mac-appen (Tauri): sparfiler via Macens spara-dialog, länkar och mejlutkast i standardprogrammen.
// I webbläsaren används vanliga nedladdningar och länkar som förut.
interface TauriGlobal {
  dialog: { save(options: { defaultPath?: string; filters?: { name: string; extensions: string[] }[] }): Promise<string | null> };
  fs: { writeFile(path: string, data: Uint8Array): Promise<void> };
  opener: { openUrl(url: string): Promise<void> };
  core: { invoke(command: string, args?: Record<string, unknown>): Promise<unknown> };
}

const tauri = (): TauriGlobal | undefined => (window as unknown as { __TAURI__?: TauriGlobal }).__TAURI__;
export const isDesktop = () => Boolean(tauri());

/** Sparar en fil. Returnerar false om spelaren avbröt dialogen. */
export async function saveFile(name: string, bytes: Uint8Array, type: string): Promise<boolean> {
  const api = tauri();
  if (api) {
    const extension = name.split('.').pop() ?? '';
    const path = await api.dialog.save({ defaultPath: name, filters: extension ? [{ name, extensions: [extension] }] : undefined });
    if (!path) return false;
    await api.fs.writeFile(path, bytes);
    return true;
  }
  const url = URL.createObjectURL(new Blob([Uint8Array.from(bytes)], { type })), link = document.createElement('a');
  link.href = url; link.download = name; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}

/** I appen öppnas externa länkar och mejlutkast i standardprogrammen i stället för i spelets fönster. */
export function routeExternalLinks() {
  if (!tauri()) return;
  document.addEventListener('click', (event) => {
    const link = event.target instanceof Element ? event.target.closest('a[href]') : null;
    const href = link?.getAttribute('href') ?? '';
    if (!/^(https?:|mailto:)/i.test(href)) return;
    event.preventDefault();
    void tauri()?.opener.openUrl(href);
  }, true);
}

/** Stänger Mac-appen. */
export function quitApp() { return tauri()?.core.invoke('quit_app'); }

export async function performanceRequested() { return Boolean(await tauri()?.core.invoke('perf_requested').catch(() => false)); }
export async function performanceSeconds() { return Number(await tauri()?.core.invoke('perf_seconds').catch(() => 20)) || 20; }
export function reportPerformance(text: string) { return tauri()?.core.invoke('perf_report', { text }); }
