import {duration,today,type Data,type Entry,type Person} from './model'

// ===== Períodos (semana de segunda a domingo, ou mês) =====
export type Kind='week'|'month'
export type Period={kind:Kind,start:string,end:string}
const parse=(s:string)=>{const [y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d)}
const addDays=(s:string,n:number)=>{const d=parse(s);d.setDate(d.getDate()+n);return today(d)}

export function periodOf(kind:Kind,ref=today()):Period{
 const d=parse(ref)
 if(kind==='month'){
  const start=new Date(d.getFullYear(),d.getMonth(),1),end=new Date(d.getFullYear(),d.getMonth()+1,0)
  return {kind,start:today(start),end:today(end)}
 }
 const monday=addDays(ref,-((d.getDay()+6)%7))
 return {kind,start:monday,end:addDays(monday,6)}
}
export function shiftPeriod(p:Period,delta:number):Period{
 if(p.kind==='week')return periodOf('week',addDays(p.start,7*delta))
 const d=parse(p.start);d.setMonth(d.getMonth()+delta)
 return periodOf('month',today(d))
}
export function periodDays(p:Period){const out:string[]=[];for(let d=p.start;d<=p.end;d=addDays(d,1))out.push(d);return out}
const MONTHS=['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro']
const WEEKDAYS=['Dom','Seg','Ter','Qua','Qui','Sex','Sáb']
export const weekday=(s:string)=>WEEKDAYS[parse(s).getDay()]
export const shortDate=(s:string)=>s.slice(8,10)+'/'+s.slice(5,7)
export function periodLabel(p:Period){
 const s=parse(p.start),e=parse(p.end)
 if(p.kind==='month'){const t=MONTHS[s.getMonth()]+' de '+s.getFullYear();return t[0].toUpperCase()+t.slice(1)}
 return shortDate(p.start)+' a '+shortDate(p.end)+'/'+e.getFullYear()
}
export const periodName=(p:Period)=>p.kind==='week'?'Relatório semanal':'Relatório mensal'
export const isCurrent=(p:Period)=>today()>=p.start&&today()<=p.end

// ===== Números do período =====
export const inMeta=(min:number)=>min>=50&&min<=60
export type PersonRow={p:Person,count:number,avg:number,min:number,max:number,inside:number,outside:number,pct:number}
export type DayRow={date:string,count:number,avg:number|null,inside:number}
export const WINDOW_STATUS=['Concluída','Em andamento','Pendente','Atrasada'] as const
export type WindowStatus=typeof WINDOW_STATUS[number]

export function windowStatus(w:Entry,ref=today()):WindowStatus{
 if(w.status==='Concluída')return 'Concluída'
 if(w.deadline&&w.deadline<ref)return 'Atrasada'
 return w.status==='Em andamento'?'Em andamento':'Pendente'
}

export function buildStats(data:Data,p:Period){
 const within=(d:string)=>d>=p.start&&d<=p.end
 const lunches=data.lunch.filter(e=>within(e.date)).sort((a,b)=>(a.date+a.start).localeCompare(b.date+b.start))
 const done=lunches.filter(e=>e.end&&duration(e)>0)
 const open=lunches.length-done.length
 const total=done.length,inside=done.filter(e=>inMeta(duration(e))).length
 const avg=total?done.reduce((a,e)=>a+duration(e),0)/total:0
 const people:PersonRow[]=data.staff.map(person=>{
  const mins=done.filter(e=>e.person===person.id).map(duration),n=mins.length,ins=mins.filter(inMeta).length
  return {p:person,count:n,avg:n?mins.reduce((a,b)=>a+b,0)/n:0,min:n?Math.min(...mins):0,max:n?Math.max(...mins):0,inside:ins,outside:n-ins,pct:n?Math.round(ins/n*100):0}
 }).filter(r=>!r.p.removed||r.count).sort((a,b)=>b.count-a.count||a.p.name.localeCompare(b.p.name))
 const days:DayRow[]=periodDays(p).map(date=>{
  const mins=done.filter(e=>e.date===date).map(duration)
  return {date,count:mins.length,avg:mins.length?mins.reduce((a,b)=>a+b,0)/mins.length:null,inside:mins.filter(inMeta).length}
 })
 const windows=data.windows.filter(w=>within(w.date)).sort((a,b)=>(a.deadline||'').localeCompare(b.deadline||''))
 const windowCounts=Object.fromEntries(WINDOW_STATUS.map(s=>[s,windows.filter(w=>windowStatus(w)===s).length])) as Record<WindowStatus,number>
 return {lunches,done,open,total,inside,outside:total-inside,pct:total?Math.round(inside/total*100):0,avg,people,days,windows,windowCounts}
}
export type Stats=ReturnType<typeof buildStats>

export const fileStamp=(p:Period)=>p.kind==='month'?p.start.slice(0,7):'semana-'+p.start
