// Kartbordets grundyta: pergamentet från bygget plus rikenas lasyr, gränsband och markering, målat i grafikkortet.
// Provinsrastret säger vilken provins varje pixel tillhör; en liten tabell säger provinsens färg och "nyckel"
// (rike i politiskt läge). Därför kan ägare och kartläge bytas utan att någon bild behöver bakas om.
import { Geometry, Mesh, Shader, Texture, type TextureSource } from 'pixi.js';

const vertex = `
in vec2 aPosition;
in vec2 aUV;
out vec2 vUV;
uniform mat3 uProjectionMatrix;
uniform mat3 uWorldTransformMatrix;
uniform mat3 uTransformMatrix;
void main() {
  mat3 mvp = uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix;
  gl_Position = vec4((mvp * vec3(aPosition, 1.0)).xy, 0.0, 1.0);
  vUV = aUV;
}`;

const fragment = `
in vec2 vUV;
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
uniform vec2 uTexel;

float decode(vec4 c) { return floor(c.r * 255.0 + 0.5) * 256.0 + floor(c.g * 255.0 + 0.5); }
vec4 row(float id, float r) { return texture(uTable, vec2((id + 0.5) / 1024.0, (r + 0.5) / 2.0)); }
// 1 om närmaste gräns vid uv är en riksgräns (eller kust), annars 0.
float edgeAt(vec2 uv) {
  vec4 a = row(decode(texture(uIds, uv)), 1.0), b = row(decode(texture(uNear, uv)), 1.0);
  return decode(texture(uNear, uv)) > 0.0 && (a.r != b.r || a.g != b.g) ? 1.0 : 0.0;
}

void main() {
  vec3 base = texture(uBase, vUV).rgb;
  vec4 here = texture(uIds, vUV);
  vec4 near = texture(uNear, vUV);
  float id = decode(here), other = decode(near), land = smoothstep(0.25, 0.75, texture(uSoftNear, vUV).b);
  // Mjukt filtrerat gränsavstånd ger släta kanter i stället för rastrets trappsteg.
  float d = texture(uSoft, vUV).b * 255.0 / uDistanceScale;
  vec4 color = row(id, 0.0), otherColor = row(other, 0.0);
  // Kustpixlar som rastret räknar till havet lånar landets färg; den mjuka landmasken avgör var färgen slutar.
  if (color.a == 0.0 && otherColor.a > 0.0 && d < 2.0) { color = otherColor; float t = id; id = other; other = t; }
  vec4 key = row(id, 1.0), otherKey = row(other, 1.0);
  bool edge = other > 0.0 && (key.r != otherKey.r || key.g != otherKey.g);
  // Akvarell: kraftigare färg nära rikets gräns, tunn lasyr inåt. Vid själva gränsen flyter grannens färg in lite.
  // Medelvärde av grannpunkter: bandet tonar ut där närmaste gräns byter från kust till inre provinsgräns.
  float e = edge ? 1.0 : 0.0;
  for (int k = 0; k < 8; k++) {
    float ang = float(k) * 0.785398;
    e += edgeAt(vUV + vec2(cos(ang), sin(ang)) * uTexel * 3.0);
  }
  e /= 9.0;
  float band = e * pow(clamp(1.0 - d / uBand, 0.0, 1.0), 1.3) * 0.5 + uWash;
  float lum = dot(base, vec3(0.3, 0.59, 0.11)) / 0.84;
  vec3 tint = color.rgb;
  if (edge && otherColor.a > 0.0) tint = mix(tint, otherColor.rgb, 0.5 * (1.0 - smoothstep(0.5, 1.8, d)));
  vec3 glaze = min(vec3(1.0), (tint * 0.82 + 0.133) * lum);
  vec3 c = mix(base, glaze, band * color.a * land);
  // Bläcklinje längs riksgränsen, som en tuschad gräns på en gammal karta.
  if (edge && land > 0.5 && (color.a > 0.0 || otherColor.a > 0.0)) c = mix(c, vec3(0.30, 0.21, 0.12), 0.5 * (1.0 - smoothstep(0.45, 1.25, d)));
  if (id > 0.0 && id == uSelected) c = mix(c, vec3(1.0, 0.94, 0.72), 0.28 * max(land, 0.6));
  else if (id > 0.0 && id == uHovered) c = mix(c, vec3(1.0, 0.98, 0.9), 0.13);
  gl_FragColor = vec4(c, 1.0);
}`;

export interface GlazeLayer {
  mesh: Mesh<Geometry, Shader>;
  /** Färg (rad 0) och nyckel (rad 1) per provinsindex + 1. */
  setTable(colors: (number | null)[], keys: number[]): void;
  setSelection(selected: number, hovered: number): void;
}

export function createGlaze(frame: { x0: number; y0: number; x1: number; y1: number }, textures: { base: Texture; ids: Texture; near: Texture; soft: Texture; softNear: Texture }, distanceScale: number): GlazeLayer {
  const texelWidth = textures.ids.source.width, texelHeight = textures.ids.source.height;
  for (const t of [textures.ids, textures.near]) { t.source.scaleMode = 'nearest'; t.source.autoGenerateMipmaps = false; }
  textures.base.source.scaleMode = 'linear';
  const tableCanvas = document.createElement('canvas');
  tableCanvas.width = 1024; tableCanvas.height = 2;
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
    uBand: { value: 14, type: 'f32' }, uDistanceScale: { value: distanceScale, type: 'f32' }, uWash: { value: 0.3, type: 'f32' }, uTexel: { value: [1 / texelWidth, 1 / texelHeight], type: 'vec2<f32>' },
  };
  const shader = Shader.from({
    gl: { vertex, fragment },
    resources: {
      uBase: textures.base.source as TextureSource, uIds: textures.ids.source as TextureSource,
      uNear: textures.near.source as TextureSource, uSoft: textures.soft.source as TextureSource, uSoftNear: textures.softNear.source as TextureSource, uTable: table.source as TextureSource, glazeUniforms: uniforms,
    },
  });
  const mesh = new Mesh({ geometry, shader });
  return {
    mesh,
    setTable(colors, keys) {
      const image = tableContext.createImageData(1024, 2);
      colors.forEach((color, k) => {
        const i = (k + 1) * 4;
        if (color !== null) { image.data[i] = (color >> 16) & 255; image.data[i + 1] = (color >> 8) & 255; image.data[i + 2] = color & 255; image.data[i + 3] = 255; }
        const j = (1024 + k + 1) * 4, key = keys[k] ?? 0;
        image.data[j] = (key >> 8) & 255; image.data[j + 1] = key & 255; image.data[j + 3] = 255;
      });
      tableContext.putImageData(image, 0, 0);
      table.source.update();
    },
    setSelection(selected, hovered) {
      const group = shader.resources.glazeUniforms as { uniforms: Record<string, number> };
      group.uniforms.uSelected = selected; group.uniforms.uHovered = hovered;
    },
  };
}
