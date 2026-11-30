import {useState} from 'react'
import {formatPhone,phonesOf,legacyContact,contactsOf,periodList,type Person,type Entry} from './model'
import Icon from './Icon'

export function PhoneFields({person}:{person?:Person}){
 const existing=phonesOf(person)
 const [values,setValues]=useState(existing.length?existing:[''])
 return <><div className="multiple"><b>Telefones de contato</b>{values.map((phone,i)=><div className="inputline" key={i}>
 <input aria-label={'Telefone '+(i+1)} type="tel" inputMode="tel" name="phone" placeholder="(DD) XXXXX-XXXX" pattern={'\\([0-9]{2}\\) [0-9]{5}\\-[0-9]{4}'} title="Use o formato (DD) XXXXX-XXXX" value={phone} onChange={e=>setValues(values.map((v,j)=>j===i?formatPhone(e.target.value):v))}/>
 {values.length>1&&<button type="button" className="action" aria-label={'Remover telefone '+(i+1)} onClick={()=>setValues(values.filter((_,j)=>j!==i))}><Icon n="trash"/></button>}</div>)}
 <button type="button" className="outline add" onClick={()=>setValues([...values,''])}><Icon n="plus" size={15}/>Adicionar telefone</button></div>
 {legacyContact(person)&&<label>Contato anterior<input name="extra" defaultValue={legacyContact(person)}/></label>}</>
}
export function ClientLookup({clients,entry}:{clients:Person[],entry?:Entry}){
 const options=clients.filter(p=>!p.removed||p.id===entry?.person)
 const selected=options.find(p=>p.id===entry?.person)
 const [code,setCode]=useState(selected?.code||''),[id,setId]=useState(selected?.id||'')
 const client=options.find(p=>p.id===id)
 function lookup(value:string){
  setCode(value)
  const match=options.find(p=>!p.removed&&p.code.toLowerCase()===value.trim().toLowerCase())
  setId(match?.id||'')
 }
 return <><label>Cód. do cliente<input required name="code" placeholder="Digite o código" value={code} onChange={e=>lookup(e.target.value)}/></label>
 <label>Cliente<select required name="person" value={id} onChange={e=>{setId(e.target.value);setCode(options.find(p=>p.id===e.target.value)?.code||'')}}><option value="">Selecionar cliente</option>{options.map(p=><option value={p.id} key={p.id}>{p.name}</option>)}</select></label>
 <small aria-live="polite">{client?contactsOf(client)||'Sem telefone cadastrado.':code?'Nenhum cliente encontrado com esse código.':''}</small></>
}
export function PeriodFields({entry}:{entry?:Entry}){
 const [periods,setPeriods]=useState(()=>periodList(entry))
 return <div className="multiple"><b>Períodos de atendimento</b>{periods.map((p,i)=><div className="inputline" key={i}>{(['start','end'] as const).map(k=><label key={k}>{k==='start'?'Horário inicial':'Horário final'}<input required type="time" aria-label={(k==='start'?'Início':'Fim')+' do período '+(i+1)} name={k} value={p[k]} onChange={e=>setPeriods(periods.map((v,j)=>i===j?{...v,[k]:e.target.value}:v))}/></label>)}{periods.length>1&&<button type="button" className="action" aria-label={'Remover período '+(i+1)} onClick={()=>setPeriods(periods.filter((_,j)=>j!==i))}><Icon n="trash" size={16}/></button>}</div>)}
 <button className="outline add" type="button" onClick={()=>setPeriods([...periods,{start:'',end:''}])}><Icon n="plus" size={15}/>Adicionar período</button></div>
}
