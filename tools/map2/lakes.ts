// Moderna dammsjöar (Rybinsk, Kujbysjev, Kiev …) fanns inte 1444. Några naturliga sjöar är reglerade och
// står som reservoarer i källan; de behålls.
const naturalReservoirs = new Set(["Lake Il'Men'", 'Mjøsa', 'Lake Imandra', 'Oulujärvi', 'Lake Kovdozero', 'Umbozero Lake', 'Koitere', 'Rikkavesi']);
export const isHistoricalLake = (f: { properties: Record<string, any> }) => (f.properties.scalerank ?? 9) <= 8 && (f.properties.featurecla !== 'Reservoir' || naturalReservoirs.has(f.properties.name));
