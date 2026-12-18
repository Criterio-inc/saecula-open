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

export async function loadParchment(): Promise<ParchmentAssets> {
  const [meta, base, idsImage, nearImage] = await Promise.all([
    fetch(metaUrl).then((r) => r.json()), bitmap(baseUrl), bitmap(idsUrl), bitmap(nearUrl),
  ]);
  const idData = pixels(idsImage), nearData = pixels(nearImage);
  const n = idsImage.width * idsImage.height, ids = new Uint16Array(n), land = new Uint8Array(n);
  for (let i = 0; i < n; i++) { ids[i] = idData[i * 4]! * 256 + idData[i * 4 + 1]!; land[i] = nearData[i * 4 + 2]! > 127 ? 1 : 0; }
  return {
    meta,
    textures: { base: Texture.from(base), ids: Texture.from(idsImage), near: Texture.from(nearImage), soft: new Texture({ source: new ImageSource({ resource: idsImage, scaleMode: 'linear' }) }), softNear: new Texture({ source: new ImageSource({ resource: nearImage, scaleMode: 'linear' }) }) },
    ids, land,
  };
}
