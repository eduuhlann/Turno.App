import {useState,useEffect,useRef,useMemo} from 'react'
import Icon from './Icon'
import {dateText,plural} from './model'
import {routeResult,type Route,type RouteData} from './routeLogic'
import {planImport,colName} from './routeImport'

const keyOf=(r:Pick<RouteData,'transporte'|'dataSessao'>)=>r.transporte.trim().toLowerCase()+'|'+r.dataSessao
const badge={waiting:'gray live',late:'red',early:'green',exact:'green'} as const

// Janela "Colar da planilha": lê o que foi copiado do Excel, mostra a prévia e importa.
export default function RoutePaste({open,initialText,routes,fallbackDate,busy,onClose,onImport}:{
 open:boolean,initialText:string,routes:Route[],fallbackDate:string,busy:boolean,
 onClose:()=>void,onImport:(rows:Route[],stats:{added:number,updated:number})=>void
}){
 const ref=useRef<HTMLDialogElement>(null)
 const [text,setText]=useState('')
 const [showMap,setShowMap]=useState(false)
 useEffect(()=>{if(open){setText(initialText);setShowMap(false);ref.current?.showModal()}else ref.current?.close()},[open,initialText])
 const plan=useMemo(()=>planImport(text,fallbackDate),[text,fallbackDate])
 // Mesmo Nº transporte na mesma data = atualiza o existente (não duplica).
 const existing=useMemo(()=>new Map(routes.map(r=>[keyOf(r),r])),[routes])
 const unique=useMemo(()=>{const m=new Map<string,RouteData>();for(const r of plan.rows)m.set(keyOf(r),r);return [...m.values()]},[plan.rows])
 const updated=unique.filter(r=>existing.has(keyOf(r))).length,added=unique.length-updated
 const dup=plan.rows.length-unique.length
 function confirm(){
  const rows:Route[]=unique.map(r=>{const old=existing.get(keyOf(r));return old?{...old,...r,id:old.id}:{...r,id:crypto.randomUUID()}})
  onImport(rows,{added,updated})
 }
 const mapped=plan.mapping.filter(m=>m.field)
 return <dialog ref={ref} className="wide" onCancel={e=>{e.preventDefault();if(!busy)onClose()}}>
  <div className="dialogtitle"><h2>Colar da planilha</h2><button type="button" className="action" aria-label="Fechar" onClick={onClose}><Icon n="close"/></button></div>
  <ol className="pastesteps">
   <li>No Excel, selecione as linhas (de preferência <b>com a linha do cabeçalho</b>) e copie com <kbd>Ctrl</kbd>+<kbd>C</kbd>.</li>
   <li>Clique na caixa abaixo e cole com <kbd>Ctrl</kbd>+<kbd>V</kbd>. O site organiza as colunas sozinho.</li>
  </ol>
  <textarea className="pastebox" value={text} onChange={e=>setText(e.target.value)} placeholder="Cole aqui as linhas copiadas da planilha…" spellCheck={false} autoFocus/>
  {text.trim()&&<>
   {plan.mapping.length>0&&<div className="pastesummary">
    <span className={'pill '+(unique.length?'ok':'bad')}><Icon n={unique.length?'check':'warn'} size={14}/>{plural(unique.length,'transporte reconhecido','transportes reconhecidos')}</span>
    {added>0&&<span className="pill">{plural(added,'novo','novos')}</span>}
    {updated>0&&<span className="pill">{plural(updated,'já existente será atualizado','já existentes serão atualizados')}</span>}
    {plan.skipped>0&&<span className="pill muted">{plural(plan.skipped,'linha sem Nº transporte ignorada','linhas sem Nº transporte ignoradas')}</span>}
    {dup>0&&<span className="pill muted">{plural(dup,'linha repetida','linhas repetidas')} (vale a última)</span>}
    <button type="button" className="linkbtn" onClick={()=>setShowMap(!showMap)}>{showMap?'Ocultar':'Ver'} como as colunas foram lidas ({mapped.length})</button>
   </div>}
   {plan.warnings.map(w=><p key={w} className="pastewarn"><Icon n="warn" size={14}/>{w}</p>)}
   {showMap&&<div className="pastemap">{plan.mapping.map(m=><span key={m.col} className={m.field?'':'off'}><b>{colName(m.col)}</b> {m.header}{m.field?'':' — ignorada'}</span>)}</div>}
   {unique.length>0&&<div className="tablewrap pastepreview"><table><thead><tr>{['Transporte','Data','Motorista','Destino','Saída','Chegada','Tempo de rota','Resultado',''].map((h,i)=><th key={i}>{h}</th>)}</tr></thead>
    <tbody>{unique.slice(0,8).map(r=>{const res=routeResult(r)
     return <tr key={keyOf(r)}><td className="cellname"><b>{r.transporte}</b></td><td data-label="Data">{r.dataSessao?dateText(r.dataSessao):'—'}</td><td data-label="Motorista">{r.motorista||'—'}</td><td data-label="Destino">{r.destino||'—'}</td>
      <td data-label="Saída" className="num">{r.horaSaida||'—'}</td><td data-label="Chegada" className="num">{r.horaChegada||'—'}</td><td data-label="Tempo de rota" className="num">{r.tempoRota||'—'}</td>
      <td data-label="Resultado" className="cellwide"><span className={'badge '+badge[res.kind]}><i/>{res.text}</span></td>
      <td>{existing.has(keyOf(r))?<span className="pill small">atualiza</span>:<span className="pill small ok">novo</span>}</td></tr>})}</tbody></table>
    {unique.length>8&&<p className="pastemore">… e mais {unique.length-8}.</p>}</div>}
  </>}
  <div className="formfoot"><button type="button" className="outline" onClick={onClose}>Cancelar</button>
   <button type="button" className="primary" disabled={busy||!unique.length} onClick={confirm}>{busy?'Importando...':unique.length?'Importar '+plural(unique.length,'transporte','transportes'):'Importar'}</button></div>
 </dialog>
}
