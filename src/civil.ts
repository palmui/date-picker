/** Civil calendar dates are local calendar values, not UTC instants. */
export function parseCivilDate(value: string | null | undefined): Date | undefined {
  if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return;
  const [year,month,day]=value.split('-').map(Number) as [number,number,number];
  const date=new Date(0);date.setHours(12,0,0,0);date.setFullYear(year,month-1,day);
  if(date.getFullYear()===year&&date.getMonth()===month-1&&date.getDate()===day)return date;
}
export function formatCivilDate(date:Date):string {
  const year=date.getFullYear();
  if(!Number.isFinite(date.getTime())||year<0||year>9999)throw new RangeError('Civil date must be a valid four-digit calendar year');
  return String(year).padStart(4,'0')+'-'+String(date.getMonth()+1).padStart(2,'0')+'-'+String(date.getDate()).padStart(2,'0');
}
export function shiftCivilDate(date:Date,days:number):Date {
  if(!Number.isSafeInteger(days)||!Number.isFinite(date.getTime()))throw new RangeError('Invalid civil day shift');
  const next=new Date(date);next.setDate(next.getDate()+days);if(!Number.isFinite(next.getTime()))throw new RangeError('Civil day shift outside date range');return next;
}
export function normalizeWeekStart(value:number=1):number{return Number.isInteger(value)&&value>=0&&value<=6?value:1;}
export function startOfCivilWeek(date:Date,weekStartsOn=1):Date {
  return shiftCivilDate(date,-((date.getDay()-normalizeWeekStart(weekStartsOn)+7)%7));
}
