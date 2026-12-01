import {useState,useMemo} from 'react'
import Icon from './Icon'
import {STATUS_CLASS} from './Charts'
import {windowStatus,WINDOW_STATUS} from './stats'
import {today,dateText,periodList,type Entry,type Person} from './model'

const WEEK=['Seg','Ter','Qua','Qui','Sex','Sáb','Dom']
const MONTHS=['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro']
const pad=(n:number)=>String(n).padStart(2,'0')
const iso=(d:Date)=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())

// Calendário mensal das janelas, organizado pelo dia do prazo.
export default function Calendar({windows,clients,onOpen}:{windows:Entry[],clients:Person[],onOpen:(id:string)=>void}){
 const [month,setMonth]=useState(()=>today().slice(0,7))
 const [selected,setSelected]=useState(today())
 const [y,m]=month.split('-').map(Number)
 const shift=(delta:number)=>{const d=new Date(y,m-1+delta,1);setMonth(iso(d).slice(0,7))}
 const clientName=(id:string)=>clients.find(c=>c.id===id)?.name||'Cadastro removido'
 const byDay=useMemo(()=>{
  const map:Record<string,Entry[]>={}
  for(const w of windows)(map[w.deadline]||=[]).push(w)
  for(const list of Object.values(map))list.sort((a,b)=>periodList(a)[0].start.localeCompare(periodList(b)[0].start))
  return map
 },[windows])
 // Grade começando na segunda-feira da primeira semana do mês.
 const first=new Date(y,m-1,1),start=new Date(first);start.setDate(1-((first.getDay()+6)%7))
 const weeks=Math.ceil((((first.getDay()+6)%7)+new Date(y,m,0).getDate())/7)
 const cells=Array.from({length:weeks*7},(_,i)=>{const d=new Date(start);d.setDate(start.getDate()+i);return iso(d)})
 const monthCount=windows.filter(w=>w.deadline.startsWith(month)).length
 const dayList=byDay[selected]||[]
 const chip=(w:Entry)=>{const s=windowStatus(w)
  return <button key={w.id} className={'calchip '+STATUS_CLASS[s]} title={clientName(w.person)+' · '+s+' · '+periodList(w).map(p=>p.start+'–'+p.end).join(', ')} onClick={e=>{e.stopPropagation();onOpen(w.id)}}>
   <b>{periodList(w)[0].start}</b><span>{clientName(w.person)}</span></button>}
 return <div className="calendar">
  <div className="calhead">
   <div className="monthpick">
    <button className="outline" aria-label="Mês anterior" onClick={()=>shift(-1)}><Icon n="left" size={15}/></button>
    <span className="calmonth">{MONTHS[m-1]} de {y}</span>
    <button className="outline" aria-label="Próximo mês" onClick={()=>shift(1)}><Icon n="right" size={15}/></button>
    {month!==today().slice(0,7)&&<button className="outline" onClick={()=>{setMonth(today().slice(0,7));setSelected(today())}}>Hoje</button>}
   </div>
   <div className="legend">{WINDOW_STATUS.map(s=><span key={s}><i className={STATUS_CLASS[s]}/>{s}</span>)}</div>
  </div>
  <p className="calnote">{monthCount===1?'1 janela com prazo':monthCount+' janelas com prazo'} neste mês. Cada janela aparece no dia do <b>prazo</b>; clique nela para editar.</p>
  <div className="calgrid" role="grid">
   {WEEK.map(d=><div key={d} className="calweek" role="columnheader">{d}</div>)}
   {cells.map(day=>{const list=byDay[day]||[],out=!day.startsWith(month)
    return <div key={day} role="gridcell" tabIndex={0} aria-label={dateText(day)+': '+list.length+' janelas'}
     className={'calday'+(out?' out':'')+(day===today()?' istoday':'')+(day===selected?' sel':'')}
     onClick={()=>setSelected(day)} onKeyDown={e=>{if(e.key==='Enter')setSelected(day)}}>
     <span className="calnum">{+day.slice(8)}</span>
     <div className="calchips">{list.slice(0,3).map(chip)}{list.length>3&&<span className="calmore">+{list.length-3} mais</span>}</div>
     {list.length>0&&<span className="caldots">{list.slice(0,4).map(w=><i key={w.id} className={STATUS_CLASS[windowStatus(w)]}/>)}{list.length>4&&<small>+{list.length-4}</small>}</span>}
    </div>})}
  </div>
  <div className="calday-detail">
   <h3>{dateText(selected)} <small>{dayList.length===1?'1 janela':dayList.length+' janelas'}</small></h3>
   {dayList.length?dayList.map(w=>{const s=windowStatus(w)
    return <button key={w.id} className="calrow" onClick={()=>onOpen(w.id)}>
     <i className={STATUS_CLASS[s]}/>
     <span className="calrowmain"><b>{clientName(w.person)}</b><small>{w.code} · {periodList(w).map(p=>p.start+' às '+p.end).join(', ')}</small></span>
     <span className={'badge '+(s==='Concluída'?'green':s==='Atrasada'?'red':s==='Em andamento'?'gray live':'gray')}><i/>{s}</span>
    </button>}):<p className="calempty">Nenhuma janela com prazo neste dia.</p>}
  </div>
 </div>
}
