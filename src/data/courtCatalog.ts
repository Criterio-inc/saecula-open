// Lägger de kända furstarna i data/court.json till den källbelagda listan i data/rulers.json. Det som redan är belagt ändras aldrig.
import type rawCourt from '../../data/court.json';
import type rawRulers from '../../data/rulers.json';
export function mergeCourt(base: typeof rawRulers, court: typeof rawCourt) {
  const { people, governments, version: _version, ...rest } = court, rows = new Map(base.governments.map((g) => [g.countryId, { ...g } as Record<string, unknown>]));
  for (const g of governments) {
    const old = rows.get(g.countryId), note = 'Kompletterat ur regentlängder för spelets skull, utan särskild källa.';
    if (!old) rows.set(g.countryId, { countryId: g.countryId, rulerId: g.rulerId, regentId: null, heirId: null, government: g.government, source: [], confidence: 'låg', notes: [note] });
    else { old.rulerId ??= g.rulerId; old.government ??= g.government; old.notes = [...old.notes as string[], note]; }
  }
  return { ...base, rulers: [...base.rulers, ...people], governments: [...rows.values()], court: rest };
}
