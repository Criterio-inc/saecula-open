// Årsboken: ett uppslag om året som gick, med bläddring bakåt.
import { useEffect, useRef } from 'react';
import { create } from 'zustand';
import type { World } from '../data/worldSchema';
import type { ReturnTypeOfCatalog } from './catalogTypes';
import { eventsCatalog, rulerCatalog } from '../data/scenario';
import { personOf } from '../sim/systems/court/people';
import { figures, writeYear, type YearBook as Book, type YearFigures, type YearLine } from './yearFigures';
import { translate, type TextKey } from './i18n';
import { Portrait } from './Portrait';
import { rulerOf, titleKey } from './rulers';
import { storyText } from './storyText';
import { useUIStore } from './store';

interface Shelf { books: Book[]; open: number | null; startOf: { year: number; me: string; seen: string; figures: YearFigures } | null }
export const useYearBooks = create<Shelf>(() => ({ books: [], open: null, startOf: null }));
export const openYearBook = (year?: number) => useYearBooks.setState((s) => ({ open: year ? Math.max(0, s.books.findIndex((b) => b.year === year)) : s.books.length ? s.books.length - 1 : null }));
/** Anropas för varje ny bild av världen. Svarar med året om en bok just blev färdig. */
export function keepYear(world: World | null): number | null {
  const me = world?.playerId, shelf = useYearBooks.getState(); if (!world || !me || world.ai.spectator || world.military.exercise) return null;
  const year = Number(world.date.slice(0, 4)), start = shelf.startOf;
  // Nytt spel, annat rike eller en äldre sparning: börja om från tomma sidor.
  if (!start || start.me !== me || world.date < start.seen) { useYearBooks.setState({ books: [], open: null, startOf: { year, me, seen: world.date, figures: figures(world, me) } }); return null; }
  if (year === start.year) { if (world.date !== start.seen) shelf.startOf = { ...start, seen: world.date }; return null; }
  const book = writeYear(world, me, year - 1, start.figures);
  useYearBooks.setState({ books: [...shelf.books, book].slice(-60), startOf: { year, me, seen: world.date, figures: book.end } });
  return year - 1;
}

const ROWS: { key: keyof YearFigures; label: TextKey; money?: boolean }[] = [{ key: 'lands', label: 'yearLands' }, { key: 'people', label: 'population' }, { key: 'levels', label: 'yearLevels' }, { key: 'soldiers', label: 'yearSoldiers' }, { key: 'treasury', label: 'treasury', money: true }, { key: 'prestige', label: 'prestige' }];
export function YearBook({ catalog }: { catalog: ReturnTypeOfCatalog }) {
  const { books, open } = useYearBooks(), world = useUIStore((s) => s.world), map = useUIStore((s) => s.map), locale = useUIStore((s) => s.locale), dialog = useRef<HTMLDialogElement>(null), book = open === null ? undefined : books[open];
  useEffect(() => { if (book && !dialog.current?.open) dialog.current?.showModal(); else if (!book && dialog.current?.open) dialog.current.close(); }, [book]);
  const t = (k: string) => translate(locale, k as TextKey), close = () => useYearBooks.setState({ open: null });
  const record = catalog.countries.find((c) => c.id === book?.countryId), realm = (id: string | null) => catalog.countries.find((c) => c.id === id)?.name[locale] ?? t('rebels'), place = (id: string | null) => map?.provinces.find((p) => p.id === id)?.name[locale] ?? '';
  const day = (date: string) => new Intl.DateTimeFormat(locale === 'sv' ? 'sv-SE' : 'en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`));
  const say = (l: YearLine) => { if (l.kind === 'choice') { const event = eventsCatalog.events.find((e) => e.id === l.event!.id), option = event?.options.find((o) => o.id === l.event!.option); return world && event && option && book ? `${storyText(t(event.titleKey), world, { countryId: book.countryId, provinceId: null }, locale, { realm: record?.name[locale] })}: ${storyText(t(option.titleKey), world, { countryId: book.countryId, provinceId: null }, locale, { realm: record?.name[locale] }).replace(/^./, (c) => c.toLocaleLowerCase(locale))}` : ''; }
    return t(`year_${l.kind}`).replace('{realm}', realm(l.other)).replace('{place}', place(l.place)).replace('{ruler}', world ? personOf(world, rulerCatalog, l.other)?.name[locale] ?? '' : ''); };
  const number = (n: number) => n.toLocaleString(locale, { maximumFractionDigits: 0 }), ruler = world && record ? rulerOf(world, record.id, record.color) : null;
  return <dialog ref={dialog} className="year-book" aria-labelledby="year-title" onClose={close} onClick={(e) => { if (e.target === dialog.current) close(); }}>{book && record && <>
    <header>{ruler?.sitter && <Portrait sitter={ruler.sitter} size={84} />}<span><small>{t('yearOver').replace('{realm}', record.name[locale])}</small><h2 id="year-title">{t('yearTitle').replace('{year}', String(book.year))}</h2>{ruler?.name && <em>{t(titleKey(ruler.title, ruler.female))} {ruler.name[locale]}</em>}</span><button className="year-close" aria-label={t('closeDialog')} onClick={close}>×</button></header>
    <div className="year-pages"><section aria-label={t('yearFigures')}><h3>{t('yearFigures')}</h3><dl>{ROWS.map(({ key, label, money }) => { const scale = money ? 100 : 1, now = Math.round(book.end[key] / scale), change = book.start ? now - Math.round(book.start[key] / scale) : 0; return <div key={key}><dt>{t(label)}</dt><dd>{number(now)}{change !== 0 && <i className={change > 0 ? 'is-up' : 'is-down'}>{change > 0 ? '+' : '−'}{number(Math.abs(change))}</i>}</dd></div>; })}</dl>
      <p className="year-rank">{t(book.start && book.end.rank < book.start.rank ? 'yearRankUp' : book.start && book.end.rank > book.start.rank ? 'yearRankDown' : 'yearRank').replace('{rank}', String(book.end.rank)).replace('{realms}', String(book.end.realms)).replace('{before}', String(book.start?.rank ?? ''))}</p></section>
      <section aria-label={t('yearStory')}><h3>{t('yearStory')}</h3>{book.lines.length ? <ol>{book.lines.map((l, i) => <li key={i} className={`is-${l.kind}`}><time>{day(l.date)}</time><span>{say(l)}</span></li>)}</ol> : <p>{t('yearQuiet')}</p>}</section></div>
    <footer><button disabled={open === 0} onClick={() => useYearBooks.setState({ open: open! - 1 })}>← {books[open! - 1]?.year ?? ''}</button><button className="is-primary" autoFocus onClick={close}>{t('yearClose')}</button><button disabled={open === books.length - 1} onClick={() => useYearBooks.setState({ open: open! + 1 })}>{books[open! + 1]?.year ?? ''} →</button></footer>
  </>}</dialog>;
}
