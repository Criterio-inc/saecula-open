// Albers ytriktiga koniska projektion för atlaskartan. Kilometer, x österut, y söderut (som skärmen).
import type { Point } from './geometry';

export interface AlbersParameters { standard: [number, number]; center: Point }
export const ATLAS_PROJECTION: AlbersParameters = { standard: [32, 60], center: [20, 46] };

const R = 6371.0088;
const rad = Math.PI / 180;

function constants({ standard: [a, b], center: [lon0, lat0] }: AlbersParameters) {
  const p1 = a * rad, p2 = b * rad;
  const n = (Math.sin(p1) + Math.sin(p2)) / 2;
  const c = Math.cos(p1) ** 2 + 2 * n * Math.sin(p1);
  const rho0 = (R * Math.sqrt(c - 2 * n * Math.sin(lat0 * rad))) / n;
  return { n, c, rho0, lon0 };
}

export function albers(parameters: AlbersParameters = ATLAS_PROJECTION) {
  const { n, c, rho0, lon0 } = constants(parameters);
  return {
    project([lon, lat]: Point): Point {
      const rho = (R * Math.sqrt(c - 2 * n * Math.sin(lat * rad))) / n;
      const theta = n * (lon - lon0) * rad;
      return [rho * Math.sin(theta), -(rho0 - rho * Math.cos(theta))];
    },
    unproject([x, y]: Point): Point {
      const yy = rho0 + y;
      const rho = Math.sign(n) * Math.hypot(x, yy);
      const theta = Math.atan2(x * Math.sign(n), yy * Math.sign(n));
      const lat = Math.asin((c - (rho * n / R) ** 2) / (2 * n)) / rad;
      return [lon0 + theta / n / rad, lat];
    },
  };
}
