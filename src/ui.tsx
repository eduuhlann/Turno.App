import {useState,useEffect,useRef} from 'react'
import {Avatar,type User} from './Auth'
import {stampText,whenText,type Meta} from './model'
import Icon from './Icon'

export type Team=Pick<User,'id'|'name'|'username'|'avatar'>[]
const reduced=()=>typeof matchMedia!=='undefined'&&matchMedia('(prefers-reduced-motion: reduce)').matches

// Número que "conta" do valor anterior até o novo.
export function CountUp({value,pad=2,decimals=0,suffix=''}:{value:number,pad?:number,decimals?:number,suffix?:string}){
 const [shown,setShown]=useState(0)
 const from=useRef(0)
 useEffect(()=>{
  const start=from.current,diff=value-start
  if(!diff||reduced()){from.current=value;setShown(value);return}
  const t0=performance.now(),length=Math.min(900,350+Math.abs(diff)*40)
  let frame=0
  const step=(t:number)=>{
   const k=Math.min(1,(t-t0)/length),eased=1-Math.pow(1-k,3)
   const current=start+diff*eased
   from.current=current;setShown(current)
   if(k<1)frame=requestAnimationFrame(step)
  }
  frame=requestAnimationFrame(step)
  return()=>cancelAnimationFrame(frame)
 },[value])
 const text=decimals?shown.toFixed(decimals).replace('.',','):String(Math.round(shown)).padStart(pad,'0')
 return <>{text}{suffix&&<span className="suffix">{suffix}</span>}</>
}

const nameOf=(team:Team,id?:string)=>team.find(u=>u.id===id)?.name||'Conta removida'

export function historyLines(row:Meta|undefined,team:Team){
 const lines:string[]=[]
 if(row?.createdBy)lines.push('Criado por '+nameOf(team,row.createdBy)+' em '+stampText(row.createdAt))
 if(row?.updatedBy)lines.push('Editado por '+nameOf(team,row.updatedBy)+' em '+stampText(row.updatedAt))
 return lines
}

// Célula "Registrado por": quem criou e quando; se editado, quem editou e quando.
export function WhoCell({row,team}:{row:Meta,team:Team}){
 if(!row.createdBy&&!row.updatedBy)return <span className="whoempty">Sem registro</span>
 const find=(id?:string)=>id?team.find(x=>x.id===id)||{name:'Conta removida',avatar:null}:null
 const creator=find(row.createdBy),editor=find(row.updatedBy)
 const main=(creator||editor)!
 const sameperson=row.updatedBy===row.createdBy
 return <div className="who" title={historyLines(row,team).join('\n')}>
  <Avatar user={main} size={28}/>
  <div className="whotext">
   <b>{main.name}</b>
   <small>{creator?'Criou '+whenText(row.createdAt):'Editou '+whenText(row.updatedAt)}</small>
   {creator&&editor&&<small className="whoedit"><Icon n="edit" size={11}/>{sameperson?'Editou':'Editado por '+editor.name.split(' ')[0]} {whenText(row.updatedAt)}</small>}
  </div>
 </div>
}

// Bloco de histórico mostrado dentro do formulário de edição.
export function History({row,team}:{row?:Meta,team:Team}){
 if(!row?.createdBy&&!row?.updatedBy)return null
 const items=[[row.createdBy,'Criado por',row.createdAt],...(row.updatedBy?[[row.updatedBy,'Editado por',row.updatedAt]]:[])] as [string|undefined,string,string|undefined][]
 return <div className="history"><span className="historytitle"><Icon n="history" size={14}/>Histórico</span>{items.filter(i=>i[0]).map(([id,verb,at])=>{const u=team.find(x=>x.id===id)
  return <div className="historyrow" key={verb}><Avatar user={u||{name:'?',avatar:null}} size={24}/><span><span>{verb} <b>{u?.name||'Conta removida'}</b></span><small>{stampText(at)}</small></span></div>})}</div>
}
