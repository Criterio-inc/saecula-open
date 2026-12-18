// Trovärdigt utkast av ägarförhållanden runt Östersjön 1 januari 1444, enbart för stilprovet.
// Fas 2 ersätter detta med den riktiga kartan och en logg över varje osäkert val.
import type { Point } from '../../src/sim/geometry';

export interface Owner { name: string; color: string; major: boolean }
export const owners: Record<string, Owner> = {
  sweden: { name: 'Sverige', color: '#5a8fe6', major: true },
  denmark: { name: 'Danmark', color: '#b63a3f', major: true },
  norway: { name: 'Norge', color: '#c27a4a', major: true },
  teutonic: { name: 'Tyska orden', color: '#d9d4c6', major: true },
  livonia: { name: 'Livländska orden', color: '#a9b597', major: true },
  oselwiek: { name: 'Ösel-Wiek', color: '#b08cb4', major: false },
  dorpat: { name: 'Dorpat', color: '#8d7fb8', major: false },
  riga: { name: 'Riga', color: '#d9a441', major: false },
  lithuania: { name: 'Litauen', color: '#c9b44a', major: true },
  poland: { name: 'Polen', color: '#cf7488', major: true },
  masovia: { name: 'Masovien', color: '#a990c9', major: false },
  novgorod: { name: 'Novgorod', color: '#b9853f', major: true },
  pskov: { name: 'Pskov', color: '#8d9a46', major: false },
  tver: { name: 'Tver', color: '#5f9ea6', major: false },
  muscovy: { name: 'Moskva', color: '#4e8a58', major: true },
  ryazan: { name: 'Rjazan', color: '#9b7bb0', major: false },
  holstein: { name: 'Holstein', color: '#7ea3c9', major: false },
  hamburg: { name: 'Hamburg', color: '#e09a86', major: false },
  bremen: { name: 'Bremen', color: '#d98b6b', major: false },
  luneburg: { name: 'Lüneburg', color: '#c8a96f', major: false },
  mecklenburg: { name: 'Mecklenburg', color: '#d6b05a', major: false },
  pomerania: { name: 'Pommern', color: '#6fae9c', major: false },
  brandenburg: { name: 'Brandenburg', color: '#7b8290', major: true },
  magdeburg: { name: 'Magdeburg', color: '#9a8bc0', major: false },
  saxony: { name: 'Sachsen', color: '#5e9c84', major: false },
  bohemia: { name: 'Böhmen', color: '#a77d58', major: false },
  hre: { name: 'Tyska furstendömen', color: '#bfae90', major: false },
  burgundy: { name: 'Burgund', color: '#8f6aa8', major: true },
  friesland: { name: 'Friesland', color: '#c6c07a', major: false },
};

export const splits: Record<string, { lon?: number; lat?: number; west: string; east: string }> = {
  'DE-MV': { lon: 12.9, west: 'Mecklenburg', east: 'Vorpommern' },
  'PL-PM': { lon: 17.7, west: 'Stolp', east: 'Pommerellen' },
  'PL-KP': { lon: 18.2, west: 'Kujavien', east: 'Kulmerland' },
  'SE-O': { lon: 11.95, west: 'Bohuslän', east: 'Västergötland' },
};

const table: Record<string, string> = {
  'SE-M': 'denmark', 'SE-K': 'denmark', 'SE-N': 'denmark', 'SE-I': 'denmark', 'SE-Z': 'norway',
  'FI-13': 'novgorod',
  'EE-74': 'oselwiek', 'EE-39': 'oselwiek', 'EE-57': 'oselwiek', 'EE-78': 'dorpat', 'EE-65': 'dorpat', 'EE-86': 'dorpat',
  'DE-SH': 'holstein', 'DE-HH': 'hamburg', 'DE-HB': 'bremen', 'DE-NI': 'luneburg', 'DE-BB': 'brandenburg', 'DE-BE': 'brandenburg',
  'DE-ST': 'magdeburg', 'DE-SN': 'saxony',
  'PL-ZP': 'pomerania', 'PL-WN': 'teutonic', 'PL-PD': 'lithuania', 'PL-MZ': 'masovia', 'PL-LB': 'brandenburg',
  'PL-DS': 'bohemia', 'PL-OP': 'bohemia', 'PL-SL': 'bohemia',
  'LT-KL': 'teutonic',
  'RU-PSK': 'pskov', 'RU-NGR': 'novgorod', 'RU-LEN': 'novgorod', 'RU-SPE': 'novgorod', 'RU-KR': 'novgorod', 'RU-MUR': 'novgorod',
  'RU-ARK': 'novgorod', 'RU-VLG': 'novgorod', 'RU-TVE': 'tver', 'RU-SMO': 'lithuania', 'RU-BRY': 'lithuania', 'RU-KGD': 'teutonic',
  'RU-RYA': 'ryazan', 'NL-FR': 'friesland', 'NL-GR': 'friesland', 'NL-DR': 'friesland', 'NL-UT': 'hre', 'NL-OV': 'hre', 'NL-GE': 'hre',
};
const splitOwners: Record<string, string> = {
  Mecklenburg: 'mecklenburg', Vorpommern: 'pomerania', Stolp: 'pomerania', Pommerellen: 'teutonic',
  Kujavien: 'poland', Kulmerland: 'teutonic', 'Bohuslän': 'norway', 'Västergötland': 'sweden',
};
const historicalNames: Record<string, string> = {
  'RU-LEN': 'Ingermanland', 'RU-SPE': 'Ingermanland', 'RU-KR': 'Karelen', 'RU-MUR': 'Kola', 'RU-ARK': 'Dvinaland', 'RU-KGD': 'Samland',
  'DE-SH': 'Holstein', 'PL-WN': 'Ermland', 'PL-ZP': 'Hinterpommern', 'EE-37': 'Harrien', 'EE-59': 'Wierland', 'EE-44': 'Allentacken',
};
const defaults: Record<string, string> = {
  SWE: 'sweden', NOR: 'norway', FIN: 'sweden', ALD: 'sweden', DNK: 'denmark', DEU: 'hre', POL: 'poland',
  LTU: 'lithuania', EST: 'livonia', RUS: 'muscovy', BLR: 'lithuania', NLD: 'burgundy', UKR: 'lithuania',
};

// Lettlands kommuner slås ihop till fem landskap efter läge.
function latvian([lon, lat]: Point): { id: string; owner: string } {
  if (lon >= 23.7 && lon <= 25.6 && lat >= 56.75 && lat <= 57.8) return { id: 'Riga', owner: 'riga' };
  if (lon < 23.7) return { id: 'Kurland', owner: 'livonia' };
  if (lon > 26 && lat < 57.2) return { id: 'Lettgallen', owner: 'livonia' };
  if (lat < 56.75) return { id: 'Semgallen', owner: 'livonia' };
  return { id: 'Livland', owner: 'livonia' };
}

export function ownerFor(country: string, iso: string, name: string, at: Point, suffix: string) {
  if (country === 'ALD') return { id: 'AX', name: 'Åland', owner: 'sweden' };
  if (country === 'LVA') { const l = latvian(at); return { id: `LV-${l.id}`, name: l.id, owner: l.owner }; }
  const clean = String(name).replace(/ län$/, '');
  if (suffix) return { id: `${iso}-${suffix}`, name: suffix, owner: splitOwners[suffix] ?? defaults[country]! };
  const id = iso === 'RU-SPE' ? 'RU-LEN' : iso;
  return { id, name: historicalNames[iso] ?? clean, owner: table[iso] ?? defaults[country]! };
}

export const cities: { name: string; lonLat: Point; capital?: boolean }[] = [
  { name: 'Stockholm', lonLat: [18.07, 59.33], capital: true }, { name: 'Uppsala', lonLat: [17.64, 59.86] },
  { name: 'Kalmar', lonLat: [16.36, 56.66] }, { name: 'Visby', lonLat: [18.29, 57.64] }, { name: 'Åbo', lonLat: [22.27, 60.45] },
  { name: 'Viborg', lonLat: [28.75, 60.71] }, { name: 'Köpenhamn', lonLat: [12.57, 55.68], capital: true },
  { name: 'Oslo', lonLat: [10.75, 59.91], capital: true },
  { name: 'Lübeck', lonLat: [10.69, 53.87] }, { name: 'Hamburg', lonLat: [9.99, 53.55], capital: true },
  { name: 'Stettin', lonLat: [14.55, 53.43], capital: true }, { name: 'Danzig', lonLat: [18.65, 54.35] },
  { name: 'Marienburg', lonLat: [19.03, 54.04], capital: true }, { name: 'Königsberg', lonLat: [20.51, 54.71] },
  { name: 'Riga', lonLat: [24.11, 56.95], capital: true }, { name: 'Reval', lonLat: [24.75, 59.44] },
  { name: 'Dorpat', lonLat: [26.72, 58.38], capital: true }, { name: 'Wenden', lonLat: [25.27, 57.31], capital: true },
  { name: 'Vilnius', lonLat: [25.28, 54.69], capital: true }, { name: 'Novgorod', lonLat: [31.27, 58.52], capital: true },
  { name: 'Pskov', lonLat: [28.33, 57.82], capital: true }, { name: 'Tver', lonLat: [35.9, 56.86], capital: true },
  { name: 'Smolensk', lonLat: [32.05, 54.78] }, { name: 'Warszawa', lonLat: [21.01, 52.23], capital: true },
  { name: 'Schwerin', lonLat: [11.41, 53.63], capital: true }, { name: 'Hapsal', lonLat: [23.54, 58.94], capital: true },
  { name: 'Berlin', lonLat: [13.4, 52.52], capital: true }, { name: 'Poznań', lonLat: [16.93, 52.41] },
  { name: 'Bergen', lonLat: [5.32, 60.39] }, { name: 'Nyköping', lonLat: [17.0, 58.75] }, { name: 'Kaunas', lonLat: [23.9, 54.9] },
];
