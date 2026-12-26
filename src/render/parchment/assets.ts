// Laddar kartbordets bakade bilder och avkodar provinsrastret för träffytor och riksnamn.
import { ImageSource, Texture } from 'pixi.js';

// Filerna ligger i public/map2 och bakas av tools/map2/bake.ts.
const asset = (name: string) => `${import.meta.env.BASE_URL}map2/${name}`;
const baseUrl = asset('base.jpg'), idsUrl = asset('ids.png'), nearUrl = asset('near.png'), metaUrl = asset('atlas-meta.json');

export interface ParchmentAssets {
  meta: { x0: number; y0: number; cell: number; width: number; height: number; distanceScale: number; provinces: string[] };
  /** soft och softNear: samma raster med mjuk filtrering, bara för gränsavståndet och landmasken i blå kanalen. */
  textures: { base: Texture; ids: Texture; near: Texture; soft: Texture; softNear: Texture };
  /** Provinsindex + 1 per rasterpixel (0 = ingen provins). */
  ids: Uint16Array;
  /** Hur kuperat landet är (0–1), mätt på den bakade höjdskrafferingen i rutor om `cell` pixlar. */
  relief: { width: number; height: number; cell: number; data: Float32Array };
  /** 1 där pixeln är land. */
  land: Uint8Array;
}

async function bitmap(url: string): Promise<ImageBitmap> {
  const blob = await (await fetch(url)).blob();
  return createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
}

function pixels(image: ImageBitmap): Uint8ClampedArray {
  const canvas = new OffscreenCanvas(image.width, image.height);
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(image, 0, 0);
  return ctx.getImageData(0, 0, image.width, image.height, { colorSpace: 'srgb' }).data;
}

/** Medelkontrasten mellan grannpixlar på land: högst där bakningen har strecket tätast, alltså i bergen. */
function measureRelief(image: ImageBitmap, land: Uint8Array): ParchmentAssets['relief'] {
  const cell = 16, width = Math.ceil(image.width / cell), height = Math.ceil(image.height / cell), data = new Float32Array(width * height), px = pixels(image), W = image.width;
  for (let gy = 0; gy < height; gy++) for (let gx = 0; gx < width; gx++) {
    let sum = 0, n = 0;
    for (let y = gy * cell + 1; y < Math.min(image.height, (gy + 1) * cell); y += 2) for (let x = gx * cell + 1; x < Math.min(W, (gx + 1) * cell); x += 2) {
      const i = y * W + x; if (!land[i] || !land[i - 1] || !land[i - W] || !land[i - 3] || !land[Math.max(0, i - 3 * W)]) continue;
      sum += Math.abs(px[i * 4]! - px[(i - 1) * 4]!) + Math.abs(px[i * 4]! - px[(i - W) * 4]!); n++;
    }
    data[gy * width + gx] = n > 12 ? Math.min(1, sum / n / 34) : 0;
  }
  return { width, height, cell, data };
}

export async function loadParchment(): Promise<ParchmentAssets> {
  const [meta, base, idsImage, nearImage] = await Promise.all([
    fetch(metaUrl).then((r) => r.json()), bitmap(baseUrl), bitmap(idsUrl), bitmap(nearUrl),
  ]);
  const idData = pixels(idsImage), nearData = pixels(nearImage);
  const n = idsImage.width * idsImage.height, ids = new Uint16Array(n), land = new Uint8Array(n);
  for (let i = 0; i < n; i++) { ids[i] = idData[i * 4]! * 256 + idData[i * 4 + 1]!; land[i] = nearData[i * 4 + 2]! > 127 ? 1 : 0; }
  return {
    meta, relief: measureRelief(base, land),
    textures: { base: new Texture({ source: new ImageSource({ resource: base, scaleMode: 'linear', autoGenerateMipmaps: true }) }), ids: Texture.from(idsImage), near: Texture.from(nearImage), soft: new Texture({ source: new ImageSource({ resource: idsImage, scaleMode: 'linear' }) }), softNear: new Texture({ source: new ImageSource({ resource: nearImage, scaleMode: 'linear', autoGenerateMipmaps: true }) }) },
    ids, land,
  };
}
