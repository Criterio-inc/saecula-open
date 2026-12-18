import { Application, Graphics, type WebGLRenderer } from 'pixi.js';

/** Decorative atlas sheet only; grid has no geographic meaning. */
export async function createEmptyMap(host: HTMLElement): Promise<() => void> {
  const app = new Application<WebGLRenderer>();
  try {
    await app.init({
      preference: 'webgl', background: '#e5dec6', antialias: true,
      resolution: Math.min(window.devicePixelRatio || 1, 2), autoDensity: true,
      width: Math.max(host.clientWidth, 1), height: Math.max(host.clientHeight, 1),
      autoStart: false,
    });
  } catch (error) {
    if (app.renderer) app.destroy(true, { children: true });
    throw error;
  }
  host.appendChild(app.canvas);
  app.canvas.dataset.renderer = 'webgl';
  const grid = new Graphics();
  app.stage.addChild(grid);

  function draw() {
    const width = Math.max(host.clientWidth, 1);
    const height = Math.max(host.clientHeight, 1);
    app.renderer.resize(width, height);
    grid.clear();
    for (let x = 0; x < width; x += 64) grid.moveTo(x, 0).lineTo(x, height);
    for (let y = 0; y < height; y += 64) grid.moveTo(0, y).lineTo(width, y);
    grid.stroke({ color: 0x7a806c, width: 1, alpha: 0.17 });
    grid.rect(22, 22, Math.max(width - 44, 0), Math.max(height - 44, 0));
    grid.stroke({ color: 0x71715c, width: 1, alpha: 0.35 });
    app.render();
  }
  const observer = new ResizeObserver(draw);
  observer.observe(host);
  draw();
  let disposed = false;
  return () => {
    if (disposed) return;
    disposed = true;
    observer.disconnect();
    app.destroy(true, { children: true });
  };
}
