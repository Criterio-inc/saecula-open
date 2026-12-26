import sv from '../../data/locales/sv.json';
import en from '../../data/locales/en.json';
import { z } from 'zod';
import type { Locale } from '../data/schema';

export type TextKey = keyof typeof sv;
const translationShape = Object.fromEntries(Object.keys(sv).map((key) => [key, z.string().min(1)]));
const translationSchema = z.strictObject(translationShape);

export function validateTranslations() {
  translationSchema.parse(sv);
  translationSchema.parse(en);
}

const dictionaries: Record<Locale, Record<TextKey, string>> = { sv, en };
export function translate(locale: Locale, key: TextKey): string {
  return dictionaries[locale][key];
}

/** Decimaltal med ett fast antal decimaler, med komma på svenska och punkt på engelska. */
export const dec=(value:number,locale:Locale,digits:number)=>value.toLocaleString(locale,{minimumFractionDigits:digits,maximumFractionDigits:digits});
