import {useState,useEffect,useRef,useMemo} from 'react'
import Icon from './Icon'
import {dateText,plural} from './model'
import {routeResult,type Route,type RouteData} from './routeLogic'
import {planImport,colName} from './routeImport'

const keyOf=(r:Pick<RouteData,'transporte'|'dataSessao'>)=>r.transporte.trim().toLowerCase()+'|'+r.dataSessao
const badge={waiting:'gray live',late:'red',early:'green',exact:'green'} as const
// O que pode estar faltando numa linha (não impede importar, só avisa).
const problems=(r:RouteData)=>[!r.horaSaida&&'sem hora de saída',!r.tempoRota&&'sem tempo de rota',!r.motorista&&'sem motorista'].filter(Boolean) as string[]

// Janela "Colar da planilha": colar → revisar (desmarcar o que não quiser) → importar.
export default function RoutePaste({open,initialText,routes,fallbackDate,busy,onClose,onImport}:{
 open:boolean,initialText:string,routes:Route[],fallbackDate:string,busy:boolean,
 onClose:()=>void,onImport:(rows:Route[],stats:{added:number,updated:number})=>void
}){
 const ref=useRef<HTMLDialogElement>(null)
 const [text,setText]=useState('')
 const [showMap,setShowMap]=useState(false)
 const [skip,setSkip]=useState<Set<string>>(new Set())
 const [onlyIssues,setOnlyIssues]=useState(false)
 useEffect(()=>{if(open){setText(initialText);setShowMap(false);setSkip(new Set());setOnlyIssues(false);ref.current?.showModal()}else ref.current?.close()},[open,initialText])
 const plan=useMemo(()=>planImport(text,fallbackDate),[text,fallbackDate])
 useEffect(()=>{setSkip(new Set())},[plan])
 // Mesmo Nº transporte na mesma data = atualiza o existente (não duplica).
 const existing=useMemo(()=>new Map(routes.map(r=>[keyOf(r),r])),[routes])
 const unique=useMemo(()=>{const m=new Map<string,RouteData>();for(const r of plan.rows)m.set(keyOf(r),r);return [...m.values()]},[plan.rows])
 const chosen=unique.filter(r=>!skip.has(keyOf(r)))
 const updated=chosen.filter(r=>existing.has(keyOf(r))).length,added=chosen.length-updated
 const withIssues=unique.filter(r=>problems(r).length).length
 const dup=plan.rows.length-unique.length
 const list=onlyIssues?unique.filter(r=>problems(r).length):unique
 const toggle=(k:string)=>setSkip(s=>{const n=new Set(s);if(n.has(k))n.delete(k);else n.add(k);return n})
 const allOn=list.every(r=>!skip.has(keyOf(r)))
 const toggleAll=()=>setSkip(s=>{const n=new Set(s);for(const r of list)allOn?n.add(keyOf(r)):n.delete(keyOf(r));return n})
 function confirm(){
  const rows:Route[]=chosen.map(r=>{const old=existing.get(keyOf(r));return old?{...old,...r,id:old.id}:{...r,id:crypto.randomUUID()}})
  onImport(rows,{added,updated})
 }
 const mapped=plan.mapping.filter(m=>m.field)
 const step=!text.trim()?1:unique.length?2:1
 return <dialog ref={ref} className="wide pastedialog" onCancel={e=>{e.preventDefault();if(!busy)onClose()}}>
  <div className="dialogtitle"><h2>Colar da planilha</h2><button type="button" className="action" aria-label="Fechar" onClick={onClose}><Icon n="close"/></button></div>
  <ol className="pastesteps2">
   <li className={step===1?'on':'done'}><span>1</span>Colar</li>
   <li className={step===2?'on':''}><span>2</span>Revisar</li>
   <li><span>3</span>Importar</li>
  </ol>
  {step===1&&<p className="pastehelp">No Excel, selecione as linhas <b>com a linha do cabeçalho</b> e copie com <kbd>Ctrl</kbd>+<kbd>C</kbd>. Depois clique na caixa abaixo e cole com <kbd>Ctrl</kbd>+<kbd>V</kbd>.</p>}
  <textarea className={'pastebox'+(step===2?' small':'')} value={text} onChange={e=>setText(e.target.value)} placeholder="Cole aqui as linhas copiadas da planilha…" spellCheck={false} autoFocus/>
  {text.trim()&&<>
   {plan.mapping.length>0&&<div className="pastesummary">
    <span className={'pill '+(unique.length?'ok':'bad')}><Icon n={unique.length?'check':'warn'} size={14}/>{plural(unique.length,'transporte reconhecido','transportes reconhecidos')}</span>
    {withIssues>0&&<button type="button" className={'pill warn'+(onlyIssues?' active':'')} onClick={()=>setOnlyIssues(!onlyIssues)} title="Mostrar só as linhas com pendências"><Icon n="warn" size={13}/>{plural(withIssues,'com pendência','com pendências')}</button>}
    {plan.skipped>0&&<span className="pill muted">{plural(plan.skipped,'linha sem Nº transporte ignorada','linhas sem Nº transporte ignoradas')}</span>}
    {dup>0&&<span className="pill muted">{plural(dup,'linha repetida','linhas repetidas')} (vale a última)</span>}
    <button type="button" className="linkbtn" onClick={()=>setShowMap(!showMap)}>{showMap?'Ocultar':'Ver'} como as colunas foram lidas ({mapped.length})</button>
   </div>}
   {plan.warnings.map(w=><p key={w} className="pastewarn"><Icon n="warn" size={14}/>{w}</p>)}
   {showMap&&<div className="pastemap">{plan.mapping.map(m=><span key={m.col} className={m.field?'':'off'}><b>{colName(m.col)}</b> {m.header}{m.field?'':' — ignorada'}</span>)}</div>}
   {unique.length>0&&<div className="tablewrap pastepreview"><table><thead><tr>
     <th className="checkcol"><input type="checkbox" aria-label="Marcar ou desmarcar todos" checked={allOn} onChange={toggleAll}/></th>
     {['Transporte','Data','Motorista','Destino','Saída','Chegada','Tempo de rota','Resultado',''].map((h,i)=><th key={i}>{h}</th>)}</tr></thead>
    <tbody>{list.map(r=>{const k=keyOf(r),res=routeResult(r),issues=problems(r),off=skip.has(k)
     return <tr key={k} className={(off?'skipped ':'')+(issues.length?'hasissue':'')} onClick={e=>{if(!(e.target as HTMLElement).closest('input'))toggle(k)}}>
      <td className="checkcol"><input type="checkbox" aria-label={'Importar transporte '+r.transporte} checked={!off} onChange={()=>toggle(k)}/></td>
      <td className="cellname"><b>{r.transporte}</b>{issues.length>0&&<small className="issue" title={issues.join(', ')}><Icon n="warn" size={12}/>{issues.join(', ')}</small>}</td>
      <td data-label="Data">{r.dataSessao?dateText(r.dataSessao):'—'}</td><td data-label="Motorista">{r.motorista||'—'}</td><td data-label="Destino">{r.destino||'—'}</td>
      <td data-label="Saída" className="num">{r.horaSaida||'—'}</td><td data-label="Chegada" className="num">{r.horaChegada||'—'}</td><td data-label="Tempo de rota" className="num">{r.tempoRota||'—'}</td>
      <td data-label="Resultado" className="cellwide"><span className={'badge '+badge[res.kind]}><i/>{res.text}</span></td>
      <td>{existing.has(k)?<span className="pill small">atualiza</span>:<span className="pill small ok">novo</span>}</td></tr>})}</tbody></table></div>}
  </>}
  <div className="formfoot pastefoot">
   {unique.length>0&&<span className="pastecount">{chosen.length===unique.length?'Todos marcados':plural(chosen.length,'marcado','marcados')+' de '+unique.length}{chosen.length>0&&' · '+[added&&plural(added,'novo','novos'),updated&&plural(updated,'atualização','atualizações')].filter(Boolean).join(' e ')}</span>}
   <button type="button" className="outline" onClick={onClose}>Cancelar</button>
   <button type="button" className="primary" disabled={busy||!chosen.length} onClick={confirm}>{busy?'Importando...':chosen.length?'Confirmar e importar '+plural(chosen.length,'transporte','transportes'):'Importar'}</button>
  </div>
 </dialog>
}
