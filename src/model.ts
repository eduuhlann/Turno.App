import type {Route} from './routeLogic'
export type Period={start:string,end:string}
export type Meta={createdBy?:string,createdAt?:string,updatedBy?:string,updatedAt?:string}
export type Person=Meta&{id:string,name:string,code:string,extra:string,phones?:string[],removed?:boolean}
export type Entry=Meta&{id:string,person:string,code:string,date:string,start:string,end:string,deadline:string,status:string,periods?:Period[]}
export type Data={staff:Person[],clients:Person[],lunch:Entry[],windows:Entry[],routes:Route[]}
// Dados antigos (de antes do Relatório Tempo De Rota) não têm a lista de rotas.
export const normalizeData=(d:Partial<Data>|null|undefined):Data=>({...initial(),...(d||{})})
export function today(d=new Date()){return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}
export function minutes(t:string){const [h,m]=t.split(':').map(Number);return h*60+m}
export function duration(e:Entry){return minutes(e.end)-minutes(e.start)}
export function state(e:Entry){return !e.end?'Em andamento':duration(e)<50||duration(e)>60?'Fora do intervalo':'No intervalo'}
export const dateText=(s:string)=>s.split('-').reverse().join('/')
export const initials=(s:string)=>s.trim().split(/\s+/).filter((_,i,a)=>i===0||i===a.length-1).map(x=>x[0]).join('').toUpperCase()
export function initial():Data {
 return {staff:[], clients:[], lunch:[], windows:[], routes:[]}
}
export function periodList(e?:Entry):Period[]{
 return e?.periods?.length ? e.periods : [{start:e?.start||'',end:e?.end||''}]
}
export function formatPhone(value:string){
 const digits=value.replace(/\D/g,'').slice(0,11)
 if(!digits)return ''
 if(digits.length<=2)return '('+digits
 return '('+digits.slice(0,2)+') '+digits.slice(2,7)+(digits.length>7?'-'+digits.slice(7):'')
}
export function phonesOf(p?:Person){
 if(p?.phones)return p.phones
 const old=p?.extra||''
 return /^[\s\d()+-]+$/.test(old)&&old.replace(/\D/g,'').length===11?[formatPhone(old)]:[]
}
export function legacyContact(p?:Person){
 if(p?.phones)return p.extra
 return phonesOf(p).length?'':p?.extra||''
}
export function contactsOf(p?:Person){return [...phonesOf(p),legacyContact(p)].filter(Boolean).join(' · ')}
export const plural=(n:number,one:string,many:string)=>n+' '+(n===1?one:many)
// "hoje às 14:02", "ontem às 09:10", "28/11 às 16:45" (com o ano se for de outro ano).
export function whenText(iso?:string){
 if(!iso)return ''
 const d=new Date(iso),time=d.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})
 const y=new Date();y.setDate(y.getDate()-1)
 if(today(d)===today())return 'hoje às '+time
 if(today(d)===today(y))return 'ontem às '+time
 return d.toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit',...(d.getFullYear()!==new Date().getFullYear()?{year:'numeric'}:{})})+' às '+time
}
export function stampText(iso?:string){
 if(!iso)return ''
 const d=new Date(iso)
 return d.toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit',year:'numeric'})+' às '+d.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})
}
