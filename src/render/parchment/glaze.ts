// Kartbordets grundyta: pergamentet från bygget plus rikenas lasyr, årstid, hav och ockupation, målat i grafikkortet.
// Provinsrastret säger vilken provins varje pixel tillhör; en liten tabell säger provinsens färg, "nyckel" (rike i
// politiskt läge) och vem som ockuperar. Därför kan allt bytas utan att någon bild behöver bakas om.
import { Geometry, Mesh, Shader, Texture, type TextureSource } from 'pixi.js';

const ROWS = 3;
const vertex = `#version 300 es
in vec2 aPosition;
in vec2 aUV;
out vec2 vUV;
out vec2 vWorld;
uniform mat3 uProjectionMatrix;
uniform mat3 uWorldTransformMatrix;
uniform mat3 uTransformMatrix;
void main() {
  mat3 mvp = uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix;
  gl_Position = vec4((mvp * vec3(aPosition, 1.0)).xy, 0.0, 1.0);
  vUV = aUV;
  vWorld = aPosition;
}`;

const fragment = `#version 300 es
in vec2 vUV;
in vec2 vWorld;
out vec4 finalColor;
uniform sampler2D uBase;
uniform sampler2D uIds;
uniform sampler2D uNear;
uniform sampler2D uSoft;
uniform sampler2D uSoftNear;
uniform sampler2D uTable;
uniform float uSelected;
uniform float uHovered;
uniform float uBand;
uniform float uDistanceScale;
uniform float uWash;
uniform float uTime;
uniform float uWinter;
uniform float uSimple;
uniform vec2 uTexel;

float decode(vec4 c) { return floor(c.r * 255.0 + 0.5) * 256.0 + floor(c.g * 255.0 + 0.5); }
vec4 row(float id, float r) { return texture(uTable, vec2((id + 0.5) / 1024.0, (r + 0.5) / ${ROWS}.0)); }
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
// Papperskorn som har samma storlek på skärmen vid alla zoomlägen: två oktaver som växlar mjukt.
float grain(vec2 world, float pixel) {
  float level = log2(max(pixel, 0.0001)) + 1.2, a = floor(level), t = level - a;
  float s0 = exp2(a), s1 = exp2(a + 1.0);
  return mix(noise(world / s0), noise(world / s1), t) - 0.5;
}
float edgeAt(vec2 uv) {
  vec4 a = row(decode(texture(uIds, uv)), 1.0), b = row(decode(texture(uNear, uv)), 1.0);
  return decode(texture(uNear, uv)) > 0.0 && (a.r != b.r || a.g != b.g) ? 1.0 : 0.0;
}

void main() {
  float pixel = max(fwidth(vWorld.x), 0.0001);      // km per skärmpixel
  float closeUp = 1.0 - smoothstep(0.35, 1.3, pixel); // 1 när man är nära
  float m = texture(uSoftNear, vUV).b, mWide = textureLod(uSoftNear, vUV, 1.6).b;
  float mw = max(fwidth(m), 0.02), land = smoothstep(0.5 - mw, 0.5 + mw, m);
  float shore = 1.0 - abs(2.0 * mWide - 1.0);
  vec3 sharp = texture(uBase, vUV).rgb, soft = textureLod(uBase, vUV, 2.6).rgb;
  // Nära kusten byts den bakade, suddiga strandlinjen mot en mjuk grund; en skarp tuschlinje ritas nedan.
  vec3 base = mix(sharp, soft, clamp(shore * 1.25, 0.0, 1.0) * closeUp);
  base *= 1.0 + grain(vWorld, pixel) * 0.075 + (noise(vWorld / 46.0) - 0.5) * 0.045;

  vec4 here = texture(uIds, vUV), near = texture(uNear, vUV);
  float id = decode(here), other = decode(near);
  float d = texture(uSoft, vUV).b * 255.0 / uDistanceScale;
  vec4 color = row(id, 0.0), otherColor = row(other, 0.0);
  if (color.a == 0.0 && otherColor.a > 0.0 && d < 2.0) { color = otherColor; float t = id; id = other; other = t; }
  vec4 key = row(id, 1.0), otherKey = row(other, 1.0), occupied = row(id, 2.0);
  bool edge = other > 0.0 && (key.r != otherKey.r || key.g != otherKey.g);
  float e = edge ? 1.0 : 0.0;
  if (uSimple > 0.5) e *= 9.0; else for (int k = 0; k < 8; k++) { float ang = float(k) * 0.785398; e += edgeAt(vUV + vec2(cos(ang), sin(ang)) * uTexel * 3.0); }
  e /= 9.0;
  float lum = dot(base, vec3(0.3, 0.59, 0.11)) / 0.82;

  // Akvarell som multipliceras in i papperet, så att blått förblir blått i stället för att bli grått.
  vec3 muted = mix(vec3(dot(color.rgb, vec3(0.3, 0.59, 0.11))), color.rgb, 0.86);
  vec3 pale = mix(muted, vec3(1.0, 0.985, 0.94), 0.18);
  vec3 wash = mix(base * pale * 1.2, pale * lum, 0.5);
  float pool = e * pow(clamp(1.0 - d / uBand, 0.0, 1.0), 1.5);
  float blot = (noise(vWorld / 70.0) - 0.5) * 0.16;
  vec3 c = mix(base, wash, clamp((uWash + blot + pool * 0.42) * color.a, 0.0, 0.95) * land);
  c = mix(c, color.rgb * 0.62 * lum, pool * pool * 0.34 * color.a * land);

  // Ockuperad mark: snedstreck i ockupantens färg, med tunn mörk kant.
  if (occupied.a > 0.0 && land > 0.5) {
    float w = pixel * 11.0, s = abs(fract((vWorld.x + vWorld.y) / w) - 0.5) * w / pixel;
    float stripe = 1.0 - smoothstep(2.2, 3.2, s);
    c = mix(c, mix(occupied.rgb, vec3(0.12, 0.08, 0.05), 0.12) * (0.7 + 0.3 * lum), stripe * 0.82);
  }

  // Årstid: snön kommer norrifrån och ligger längst på höjderna.
  float north = smoothstep(150.0, -1900.0, vWorld.y + (noise(vWorld / 120.0) - 0.5) * 520.0);
  float cover = smoothstep(1.20 - uWinter * 0.62, 1.55 - uWinter * 0.62, north + (noise(vWorld / 17.0) - 0.5) * 0.16);
  vec3 snow = vec3(0.945, 0.955, 0.965) * mix(0.72, 1.04, clamp(lum, 0.0, 1.0));
  c = mix(c, mix(snow, c * 1.12, 0.36 + pool * 0.5), cover * land * 0.86);

  // Hav: djup, långsamma dyningar och ljusstrimmor. Rör sig bara när spelet får röra sig.
  if (land < 1.0 && uSimple > 0.5) c = mix(base, c, land);
  else if (land < 1.0) {
    vec3 water = base;
    float deep = 1.0 - smoothstep(0.0, 0.28, mWide);
    float wobble = noise(vWorld / 90.0 + vec2(uTime * 0.05, 0.0)) * 5.0;
    float swell = sin((vWorld.y * 0.9 + vWorld.x * 0.16) / 13.0 + wobble + uTime * 0.35);
    float crest = smoothstep(0.93, 1.0, swell) * smoothstep(0.45, 0.75, noise(vWorld / vec2(34.0, 9.0) + uTime * 0.04));
    water = mix(water, water * vec3(0.80, 0.93, 0.97), 0.55 * deep);
    water += (noise(vWorld / 210.0 + uTime * 0.012) - 0.5) * 0.05 * deep;
    water = mix(water, vec3(0.32, 0.42, 0.42), crest * 0.34 * deep * smoothstep(4.2, 1.2, pixel));
    // Is på Bottenviken och Vita havet mitt i vintern.
    float ice = cover * smoothstep(0.55, 1.0, uWinter) * smoothstep(-1150.0, -1500.0, vWorld.y) * smoothstep(-700.0, -300.0, vWorld.x);
    water = mix(water, vec3(0.90, 0.94, 0.95) * (0.95 + 0.1 * noise(vWorld / 9.0)), ice * 0.75);
    c = mix(water, c, land);
  }

  // Skarp strandlinje och riksgräns i tusch, alltid ungefär lika breda på skärmen.
  float coastPx = (m - 0.5) / max(fwidth(m), 0.0008);
  float coastWidth = mix(0.8, 1.9, closeUp);
  float coast = (1.0 - smoothstep(coastWidth - 0.8, coastWidth + 0.8, abs(coastPx - 0.4))) * step(0.02, shore);
  c = mix(c, vec3(0.23, 0.155, 0.085), coast * mix(0.35, 0.88, closeUp));
  if (edge && land > 0.5 && (color.a > 0.0 || otherColor.a > 0.0)) {
    float bpx = d * uTexel.x / max(fwidth(vUV.x), 0.000001);
    float line = 1.0 - smoothstep(0.7, 2.1, bpx - 0.5 / max(pixel, 0.3));
    c = mix(c, vec3(0.24, 0.155, 0.085), mix(0.74, 0.42, smoothstep(2.5, 7.0, pixel)) * line);
  }
  if (id > 0.0 && id == uSelected) c = mix(c, vec3(1.0, 0.94, 0.72), 0.30 * max(land, 0.6));
  else if (id > 0.0 && id == uHovered) c = mix(c, vec3(1.0, 0.98, 0.9), 0.16);
  finalColor = vec4(c, 1.0);
}`;

export interface GlazeLayer {
  mesh: Mesh<Geometry, Shader>;
  /** Färg (rad 0), nyckel (rad 1) och ockupantens färg (rad 2) per provinsindex + 1. */
  setTable(colors: (number | null)[], keys: number[], occupiers?: (number | null)[]): void;
  setSelection(selected: number, hovered: number): void;
  /** Havets klocka i sekunder och vinterns styrka 0–1. */
  setMood(time: number, winter: number): void;
  /** Färre uppslag per pixel och stilla hav, för datorer som inte hinner med. */
  setSimple(value: boolean): void;
}

export function createGlaze(frame: { x0: number; y0: number; x1: number; y1: number }, textures: { base: Texture; ids: Texture; near: Texture; soft: Texture; softNear: Texture }, distanceScale: number): GlazeLayer {
  const texelWidth = textures.ids.source.width, texelHeight = textures.ids.source.height;
  for (const t of [textures.ids, textures.near]) { t.source.scaleMode = 'nearest'; t.source.autoGenerateMipmaps = false; }
  const tableCanvas = document.createElement('canvas');
  tableCanvas.width = 1024; tableCanvas.height = ROWS;
  const tableContext = tableCanvas.getContext('2d', { willReadFrequently: true })!;
  const table = Texture.from(tableCanvas);
  table.source.scaleMode = 'nearest';
  const geometry = new Geometry({
    attributes: {
      aPosition: [frame.x0, frame.y0, frame.x1, frame.y0, frame.x1, frame.y1, frame.x0, frame.y1],
      aUV: [0, 0, 1, 0, 1, 1, 0, 1],
    },
    indexBuffer: [0, 1, 2, 0, 2, 3],
  });
  const uniforms = {
    uSelected: { value: -1, type: 'f32' }, uHovered: { value: -1, type: 'f32' },
    uBand: { value: 14, type: 'f32' }, uDistanceScale: { value: distanceScale, type: 'f32' }, uWash: { value: 0.68, type: 'f32' },
    uTime: { value: 0, type: 'f32' }, uWinter: { value: 0, type: 'f32' }, uSimple: { value: 0, type: 'f32' }, uTexel: { value: [1 / texelWidth, 1 / texelHeight], type: 'vec2<f32>' },
  };
  const shader = Shader.from({
    gl: { vertex, fragment },
    resources: {
      uBase: textures.base.source as TextureSource, uIds: textures.ids.source as TextureSource,
      uNear: textures.near.source as TextureSource, uSoft: textures.soft.source as TextureSource, uSoftNear: textures.softNear.source as TextureSource, uTable: table.source as TextureSource, glazeUniforms: uniforms,
    },
  });
  const mesh = new Mesh({ geometry, shader });
  const group = shader.resources.glazeUniforms as { uniforms: Record<string, number> };
  return {
    mesh,
    setTable(colors, keys, occupiers = []) {
      const image = tableContext.createImageData(1024, ROWS);
      const put = (row: number, k: number, color: number | null | undefined) => {
        if (color === null || color === undefined) return;
        const i = (row * 1024 + k + 1) * 4;
        image.data[i] = (color >> 16) & 255; image.data[i + 1] = (color >> 8) & 255; image.data[i + 2] = color & 255; image.data[i + 3] = 255;
      };
      colors.forEach((color, k) => {
        put(0, k, color); put(2, k, occupiers[k]);
        const j = (1024 + k + 1) * 4, key = keys[k] ?? 0;
        image.data[j] = (key >> 8) & 255; image.data[j + 1] = key & 255; image.data[j + 3] = 255;
      });
      tableContext.putImageData(image, 0, 0);
      table.source.update();
    },
    setSelection(selected, hovered) { group.uniforms.uSelected = selected; group.uniforms.uHovered = hovered; },
    setSimple(value) { group.uniforms.uSimple = value ? 1 : 0; },
    setMood(time, winter) { group.uniforms.uTime = time; group.uniforms.uWinter = winter; },
  };
}
