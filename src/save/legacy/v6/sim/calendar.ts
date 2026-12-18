// Frozen project schema from c472ea5; migration boundary only.
export function leapYear(year:number):boolean {return year%4===0&&(year%100!==0||year%400===0);}
export function daysInMonth(year:number,month:number):number {return [31,leapYear(year)?29:28,31,30,31,30,31,31,30,31,30,31][month-1]??0;}
export function validDate(iso:string):boolean {if(!/^\d{4}-\d{2}-\d{2}$/.test(iso))return false;const [year,month,day]=iso.split('-').map(Number) as [number,number,number];return year>0&&month>=1&&month<=12&&day>=1&&day<=daysInMonth(year,month);}
export function nextDay(iso:string):string {
  let [year,month,day]=iso.split('-').map(Number) as [number,number,number];
  if(++day>daysInMonth(year,month)){day=1;if(++month>12){month=1;year++;}}
  return `${String(year).padStart(4,'0')}-${String(month).padStart(2,'0')}-${String(day).padStart(2,'0')}`;
}
export function ageRange(date:string,birthDate:string|null,birthYear:number|null):[number,number]|null {
  const year=Number(date.slice(0,4));
  if(birthDate){const years=year-Number(birthDate.slice(0,4))-(date.slice(5)<birthDate.slice(5)?1:0);return [Math.max(0,years),Math.max(0,years)];}
  if(birthYear===null) return null;
  return [Math.max(0,year-birthYear-1),Math.max(0,year-birthYear)];
}
