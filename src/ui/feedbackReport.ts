import {z} from 'zod';
import settings from '../../data/feedback.json';
import type {Locale} from '../data/schema';
import {translate} from './i18n';

export const feedbackConfigSchema=z.strictObject({recipient:z.email().max(254),build:z.string().trim().min(1).max(80)});
export const feedbackConfig=feedbackConfigSchema.parse(settings);
export const feedbackKinds=['bug','unclear','idea','other'] as const;
export type FeedbackKind=typeof feedbackKinds[number];
export const feedbackTextLimit=10_000;
// A conservative product limit; mail handlers differ. Full text is always exportable.
export const feedbackMailLimit=2_000;
export interface FeedbackContext {date:string|null;country:string|null;province:string|null;seed:number|null;customRules:string|null}
export function feedbackReport(name:string,locale:Locale,kind:FeedbackKind,message:string,context:FeedbackContext|null){
 const t=(key:Parameters<typeof translate>[1])=>translate(locale,key);
 const subject=`${name} · ${t(`feedbackKind_${kind}`)}`;
 const lines=[subject,'',message.trim()];
 if(context)lines.push('','—',`${t('feedbackBuild')}: ${feedbackConfig.build}`,`${t('language')}: ${locale}`,`${t('feedbackGameDate')}: ${context.date??t('feedbackNoCampaign')}`,`${t('feedbackRealm')}: ${context.country??t('feedbackNone')}`,`${t('feedbackPlace')}: ${context.province??t('feedbackNone')}`,`${t('campaignSeed')}: ${context.seed??t('feedbackNone')}`,`${t('customRules')}: ${context.customRules??t('feedbackStandardRules')}`);
 const body=lines.join('\n');
 const href=`mailto:${feedbackConfig.recipient}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body.replace(/\r?\n/g,'\r\n'))}`;
 return {subject,body,href:href.length<=feedbackMailLimit?href:null};
}
