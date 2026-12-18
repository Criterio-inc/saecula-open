import {describe,it,expect} from 'vitest';
import {feedbackConfig,feedbackConfigSchema,feedbackReport} from '../src/ui/feedbackReport';

describe('Player feedback reports',()=>{
 it('encodes Swedish text, newlines and header-like content as one email body to the approved recipient',()=>{
  const text='Åäö & idé?\nJag såg #fel.\nBcc: someone@example.com',report=feedbackReport('Saecula','sv','bug',text,{date:'1444-01-01',country:'Frankrike (france)',province:'Paris (p1)',seed:42,customRules:null});
  const link=new URL(report.href!);expect(link.protocol).toBe('mailto:');expect(link.pathname).toBe('kontakt@criteroconsulting.se');expect([...link.searchParams.keys()]).toEqual(['subject','body']);expect(link.searchParams.get('body')?.replace(/\r\n/g,'\n')).toBe(report.body);expect(report.body).toContain(text);expect(report.body).toContain(`Spelversion: ${feedbackConfig.build}`);expect(report.body).toContain('Frankrike (france)');expect(link.searchParams.has('bcc')).toBe(false);
 });
 it('exports long text intact while withholding an oversized email link',()=>{
  const text='En lång synpunkt om hushållen.\n'.repeat(200),report=feedbackReport('Saecula','sv','idea',text,null);
  expect(report.href).toBeNull();expect(report.body).toBe(`Saecula · En idé\n\n${text.trim()}`);
 });
 it('omits deselected game context and uses English report labels',()=>{
  const context={date:'1444-01-01',country:'France',province:null,seed:42,customRules:null};
  expect(feedbackReport('Saecula','en','unclear','Why?',context).body).toContain('Game date: 1444-01-01');expect(feedbackReport('Saecula','en','unclear','Why?',null).body).toBe('Saecula · Something is unclear\n\nWhy?');
 });
 it('rejects an empty or malformed recipient rather than inventing one',()=>{
  expect(feedbackConfig.recipient).toBe('kontakt@criteroconsulting.se');for(const recipient of ['', 'mailto:kontakt@example.com','a@example.com\r\nBcc: b@example.com'])expect(feedbackConfigSchema.safeParse({recipient,build:'test'}).success).toBe(false);
 });
});
