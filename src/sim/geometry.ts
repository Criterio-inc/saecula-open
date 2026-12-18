export type Point = [number, number];
export type Ring = Point[];
export type Polygon = Ring[];
export type MultiPolygon = Polygon[];

const radians = Math.PI / 180;
const earthRadiusKm = 6371.0088;

/** Spherical Lambert azimuthal equal-area; x east, y south, in kilometres. */
export function project(point: Point, center: Point): Point {
  const longitude = (point[0] - center[0]) * radians;
  const latitude = point[1] * radians;
  const origin = center[1] * radians;
  const denominator = 1 + Math.sin(origin) * Math.sin(latitude) + Math.cos(origin) * Math.cos(latitude) * Math.cos(longitude);
  if (denominator <= 1e-12) throw new RangeError('Projection antipode');
  const k = Math.sqrt(2 / denominator);
  return [
    earthRadiusKm * k * Math.cos(latitude) * Math.sin(longitude),
    -earthRadiusKm * k * (Math.cos(origin) * Math.sin(latitude) - Math.sin(origin) * Math.cos(latitude) * Math.cos(longitude)),
  ];
}

export function unproject(point: Point, center: Point): Point {
  const x = point[0] / earthRadiusKm;
  const y = -point[1] / earthRadiusKm;
  const rho = Math.hypot(x, y);
  if (rho < 1e-12) return [...center];
  const c = 2 * Math.asin(Math.min(rho / 2, 1));
  const origin = center[1] * radians;
  const latitude = Math.asin(Math.cos(c) * Math.sin(origin) + y * Math.sin(c) * Math.cos(origin) / rho);
  const longitude = Math.atan2(x * Math.sin(c), rho * Math.cos(origin) * Math.cos(c) - y * Math.sin(origin) * Math.sin(c));
  return [center[0] + longitude / radians, latitude / radians];
}

export function ringArea(ring: Ring): number {
  let area = 0;
  for (let i = 0; i < ring.length - 1; i++) {
    const a = ring[i]!;
    const b = ring[i + 1]!;
    area += a[0] * b[1] - b[0] * a[1];
  }
  return Math.abs(area / 2);
}

export function polygonArea(polygon: Polygon): number {
  return Math.max(0, ringArea(polygon[0] ?? []) - polygon.slice(1).reduce((sum, ring) => sum + ringArea(ring), 0));
}

export function multiArea(geometry: MultiPolygon): number {
  return geometry.reduce((sum, polygon) => sum + polygonArea(polygon), 0);
}

export function containsRing(point: Point, ring: Ring): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i]!;
    const b = ring[j]!;
    if ((a[1] > point[1]) !== (b[1] > point[1]) && point[0] < (b[0] - a[0]) * (point[1] - a[1]) / (b[1] - a[1]) + a[0]) inside = !inside;
  }
  return inside;
}

export function contains(point: Point, geometry: MultiPolygon): boolean {
  return geometry.some((polygon) => Boolean(polygon[0]) && containsRing(point, polygon[0]!) && !polygon.slice(1).some((hole) => containsRing(point, hole)));
}

export function centroid(ring: Ring): Point {
  let area = 0;
  let x = 0;
  let y = 0;
  for (let i = 0; i < ring.length - 1; i++) {
    const a = ring[i]!;
    const b = ring[i + 1]!;
    const cross = a[0] * b[1] - b[0] * a[1];
    area += cross;
    x += (a[0] + b[0]) * cross;
    y += (a[1] + b[1]) * cross;
  }
  if (Math.abs(area) < 1e-12) return ring[0] ? [...ring[0]] : [0, 0];
  return [x / (3 * area), y / (3 * area)];
}

export function geometryBounds(geometry: MultiPolygon): [number, number, number, number] {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const polygon of geometry) for (const ring of polygon) for (const point of ring) {
    minX = Math.min(minX, point[0]); minY = Math.min(minY, point[1]);
    maxX = Math.max(maxX, point[0]); maxY = Math.max(maxY, point[1]);
  }
  return [minX, minY, maxX, maxY];
}

/** Douglas–Peucker simplification with an explicit geometric tolerance. */
export function simplifyLine(line: Point[], tolerance: number): Point[] {
  if (line.length <= 4 || tolerance <= 0) return line;
  const keep = new Set([0, line.length - 1]);
  const stack: [number, number][] = [[0, line.length - 1]];
  while (stack.length) {
    const [start, end] = stack.pop()!;
    const a = line[start]!, b = line[end]!;
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const length = dx * dx + dy * dy;
    let farthest = -1, distance = tolerance * tolerance;
    for (let i = start + 1; i < end; i++) {
      const point = line[i]!;
      const t = length === 0 ? 0 : Math.max(0, Math.min(1, ((point[0] - a[0]) * dx + (point[1] - a[1]) * dy) / length));
      const squared = (point[0] - a[0] - t * dx) ** 2 + (point[1] - a[1] - t * dy) ** 2;
      if (squared > distance) { distance = squared; farthest = i; }
    }
    if (farthest !== -1) { keep.add(farthest); stack.push([start, farthest], [farthest, end]); }
  }
  const result = [...keep].sort((a, b) => a - b).map((index) => line[index]!);
  const first = line[0]!, last = line[line.length - 1]!;
  return first[0] === last[0] && first[1] === last[1] && result.length < 4 ? line : result;
}
