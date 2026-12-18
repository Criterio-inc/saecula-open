// Riksvapen (fas 6): historiska vapen från Wikimedia Commons för de stora rikena, annars spelets enkla flaggmönster.
import type { CSSProperties } from 'react';
import heraldry from '../../data/heraldry.json';
import type { CountryRecord } from '../data/countrySchema';

type Arms = (typeof heraldry.realms)[number];
const byRealm = new Map<string, Arms>(heraldry.realms.map((r) => [r.countryId, r]));

export function armsOf(countryId: string): Arms | undefined { return byRealm.get(countryId); }
export const heraldryCredits = heraldry.realms;

export function RealmArms({ country, title, large = false }: { country: CountryRecord; title?: string; large?: boolean }) {
  const arms = byRealm.get(country.id);
  if (!arms) return <span className={`own-flag flag-${country.flag.pattern}`} title={title} aria-hidden="true" style={{ '--flag-primary': country.flag.colors[0], '--flag-secondary': country.flag.colors[1], '--flag-third': country.flag.colors[2] } as CSSProperties} />;
  return <span className={`realm-arms${large ? ' is-large' : ''}${arms.field ? ' has-field' : ''}`} title={title} aria-hidden="true" style={arms.field ? { '--arms-field': arms.field } as CSSProperties : undefined}>
    <img src={`${import.meta.env.BASE_URL}art/${arms.file}`} alt="" draggable={false} />
  </span>;
}
