import {useState,useEffect,useRef,useMemo} from 'react'
import Icon from './Icon'
import {CountUp,WhoCell,type Team} from './ui'
import {today,dateText,plural,type Data} from './model'
import RoutePaste from './RoutePaste'
import {FIELDS,routeResult,seconds,hms,RESULT_LABEL,type Route,type RouteData,type ResultKind} from './routeLogic'

const PAGE=10
const KINDS:ResultKind[]=['waiting','late','early','exact']
const badgeClass:Record<ResultKind,string>={waiting:'gray live',late:'red',early:'green',exact:'green'}
const norm=(s:string)=>s.normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase()
const travel=(r:RouteData)=>{if(!r.horaChegada||!r.horaSaida)return null;let t=seconds(r.horaChegada)-seconds(r.horaSaida);if(t<0)t+=86400;return t}
const show=(r:RouteData,k:keyof RouteData)=>{const v=r[k];if(!v)return '—';const f=FIELDS.find(x=>x.key===k)!;return f.type==='date'?dateText(v):f.type==='datetime'?dateText(v.slice(0,10))+' '+v.slice(11,16):v}

type Props={data:Data,team:Team,loading:boolean,persist:(next:Data)=>Promise<void>,notify:(text:string,action?:{label:string,run:()=>void})=>void,undo:(restore:(d:Data)=>Data,done?:string)=>void}

// Seção "Relatório Tempo De Rota": os dados entram colando da planilha (colar → revisar → importar).
// Para corrigir um transporte, basta colar a linha de novo: mesmo Nº transporte + mesma data = atualiza.
export default function Routes({data,team,loading,persist,notify,undo}:Props){
 const [q,setQ]=useState(''),[day,setDay]=useState(today()),[kind,setKind]=useState<'all'|ResultKind>('all'),[page,setPage]=useState(1)
 const [view,setView]=useState<'summary'|'all'>('summary')
 const [removing,setRemoving]=useState<Route|null>(null),[busy,setBusy]=useState(false),[err,setErr]=useState('')
 const [paste,setPaste]=useState<{open:boolean,text:string}>({open:false,text:''})
 const dialog=useRef<HTMLDialogElement>(null)
 const routes=data.routes

 // Ctrl+V em qualquer lugar da aba (fora de campos de texto) abre a revisão já com o conteúdo colado.
 useEffect(()=>{
  const onPaste=(e:ClipboardEvent)=>{
   const t=e.target as HTMLElement|null
   if(removing||paste.open||document.querySelector('dialog[open]')||t?.closest('input,textarea,[contenteditable="true"]'))return
   const text=e.clipboardData?.getData('text/plain')||''
   if(!text.includes('\t'))return
   e.preventDefault();setPaste({open:true,text})
  }
  document.addEventListener('paste',onPaste);return()=>document.removeEventListener('paste',onPaste)
 },[removing,paste.open])
 useEffect(()=>{if(removing)dialog.current?.showModal();else dialog.current?.close();setErr('')},[removing])
 useEffect(()=>{setPage(1)},[q,day,kind])

 async function importRows(rows:Route[],{added,updated}:{added:number,updated:number}){
  const before=routes,byId=new Map(rows.map(r=>[r.id,r]))
  const next=[...rows.filter(r=>!routes.some(x=>x.id===r.id)),...routes.map(r=>byId.get(r.id)||r)]
  setBusy(true)
  try{
   await persist({...data,routes:next})
   setPaste({open:false,text:''})
   const days=[...new Set(rows.map(r=>r.dataSessao))]
   setDay(days.length===1?days[0]:'');setKind('all');setQ('')
   notify('Importados: '+[added&&plural(added,'novo','novos'),updated&&plural(updated,'atualizado','atualizados')].filter(Boolean).join(' e ')+'.',{label:'Desfazer',run:()=>undo(d=>({...d,routes:before.concat(d.routes.filter(r=>!byId.has(r.id)&&!before.some(b=>b.id===r.id)))}),'Importação desfeita.')})
  }catch(e){notify((e as Error).message)}finally{setBusy(false)}
 }
 async function remove(){
  const gone=removing;if(!gone)return
  setBusy(true)
  try{await persist({...data,routes:routes.filter(r=>r.id!==gone.id)});setRemoving(null)
   notify('Transporte '+gone.transporte+' excluído.',{label:'Desfazer',run:()=>undo(d=>({...d,routes:d.routes.some(r=>r.id===gone.id)?d.routes:[gone,...d.routes]}))})}
  catch(e){setErr((e as Error).message)}finally{setBusy(false)}
 }

 const ofDay=useMemo(()=>routes.filter(r=>!day||r.dataSessao===day),[routes,day])
 const filtered=ofDay.filter(r=>(kind==='all'||routeResult(r).kind===kind)&&norm([r.transporte,r.idRota,r.motorista,r.auxiliar,r.destino,r.cidade,r.origem].join(' ')).includes(norm(q)))
  .sort((a,b)=>(b.dataSessao+b.horaSaida).localeCompare(a.dataSessao+a.horaSaida))
 const pages=Math.max(1,Math.ceil(filtered.length/PAGE)),pg=Math.min(page,pages),shown=filtered.slice((pg-1)*PAGE,pg*PAGE)
 const count=(k:ResultKind)=>ofDay.filter(r=>routeResult(r).kind===k).length
 const del=(r:Route)=><button className="action" title={'Excluir transporte '+r.transporte} onClick={()=>setRemoving(r)}><Icon n="trash" size={15}/></button>

 const cards:[string,string,number,string][]=[
  ['Transportes','list',ofDay.length,day?'Na data selecionada':'Em todas as datas'],
  ['No prazo ou antecipados','check',count('early')+count('exact'),'Chegaram dentro do tempo de rota'],
  ['Fora do planejado','warn',count('late'),'Chegaram depois do previsto'],
  ['Aguardando chegada','timer',count('waiting'),'Sem hora de chegada'],
 ]
 return <>
  <section className="cards">{cards.map(([name,icon,value,note],i)=><div className={'card c'+i} key={name}><div className="cardtop"><span>{name}</span><i><Icon n={icon} size={17}/></i></div><strong>{loading?<span className="skel skelnum"/>:<CountUp value={value}/>}</strong><small>{note}</small></div>)}</section>
  <section className="panel">
   <div className="paneltitle"><div><small className="sectionlabel"><i/>CONTROLE DE ROTAS</small><h2>Transportes</h2><p className="panelsub">Copie as linhas no Excel e cole aqui (<kbd>Ctrl</kbd>+<kbd>V</kbd>). Para corrigir um transporte, cole a linha de novo.</p></div>
    <div className="panelactions"><div className="segments compact" role="group" aria-label="Colunas">{(['summary','all'] as const).map(v=><button key={v} className={view===v?'sel':''} onClick={()=>setView(v)}><Icon n={v==='summary'?'list':'grid'} size={14}/>{v==='summary'?'Resumo':'Todas as colunas'}</button>)}</div>
     <button className="primary" onClick={()=>setPaste({open:true,text:''})}><Icon n="list" size={16}/>Colar da planilha</button></div></div>
   <div className="toolbar"><label className="search"><Icon n="search" size={17}/><input aria-label="Buscar" placeholder="Buscar transporte, rota, motorista ou destino..." value={q} onChange={e=>setQ(e.target.value)}/></label>
    <label className="datebox"><Icon n="calendar" size={16}/><span>{day?dateText(day):'Todas as datas'}</span><input type="date" aria-label="Filtrar pela data da sessão" value={day} onChange={e=>setDay(e.target.value)} onClick={e=>{try{e.currentTarget.showPicker()}catch{}}}/></label>
    {day&&<button className="outline" onClick={()=>setDay('')}>Todas as datas</button>}
    <select className="outline" aria-label="Filtrar pelo resultado" value={kind} onChange={e=>setKind(e.target.value as 'all'|ResultKind)}><option value="all">Todos os resultados</option>{KINDS.map(k=><option key={k} value={k}>{RESULT_LABEL[k]}</option>)}</select>
   </div>
   <div className="tablewrap">{view==='summary'
    ?<table><thead><tr>{['Transporte','Motorista','Destino','Saída','Chegada','Tempo de rota','Tempo real','Resultado','Registrado por',''].map((h,i)=><th key={i}>{h}</th>)}</tr></thead>
     <tbody>{loading&&Array.from({length:4},(_,i)=><tr key={'s'+i} className="skelrow" aria-hidden="true">{Array.from({length:10},(_,j)=><td key={j}><span className="skel" style={{width:40+((i*13+j*17)%45)}}/></td>)}</tr>)}
      {shown.map(r=>{const res=routeResult(r),t=travel(r)
       return <tr key={r.id}>
        <td className="cellname"><div className="routeid"><b>{r.transporte}</b><small>{[r.idRota,dateText(r.dataSessao)].filter(Boolean).join(' · ')}</small></div></td>
        <td data-label="Motorista">{r.motorista||'—'}{r.auxiliar&&<small className="sub">+ {r.auxiliar}</small>}</td>
        <td data-label="Destino">{r.destino||'—'}{r.cidade&&<small className="sub">{r.cidade}</small>}</td>
        <td data-label="Saída" className="num">{r.horaSaida||'—'}</td>
        <td data-label="Chegada" className="num">{r.horaChegada||'—'}</td>
        <td data-label="Tempo de rota" className="num">{r.tempoRota||'—'}</td>
        <td data-label="Tempo real" className="num">{t==null?'—':hms(t)}</td>
        <td data-label="Resultado" className="cellwide"><span className={'badge '+badgeClass[res.kind]}><i/>{res.text}</span></td>
        <td data-label="Registrado por" className="cellwho"><WhoCell row={r} team={team}/></td>
        <td className="cellactions"><div className="actions">{del(r)}</div></td>
       </tr>})}</tbody></table>
    :<table className="allcols"><thead><tr>{FIELDS.map(f=><th key={f.key}><span className="colletter">{f.col}</span>{f.label}</th>)}<th><span className="colletter">AH</span>Resultado</th><th/></tr></thead>
     <tbody>{shown.map(r=>{const res=routeResult(r)
      return <tr key={r.id}>{FIELDS.map((f,i)=><td key={f.key} className={i===0?'cellname':f.type==='number'||f.type==='time'?'num':''} data-label={f.col+' · '+f.label}>{show(r,f.key)}</td>)}
       <td data-label="AH · Resultado" className="cellwide"><span className={'badge '+badgeClass[res.kind]}><i/>{res.text}</span></td>
       <td className="cellactions"><div className="actions">{del(r)}</div></td></tr>})}</tbody></table>}
    {!loading&&!filtered.length&&(routes.length
     ?<div className="empty">Nenhum transporte encontrado com esses filtros.</div>
     :<div className="pasteempty"><Icon n="list" size={28}/><b>Nenhum transporte ainda</b><span>No Excel, selecione as linhas com o cabeçalho e copie (<kbd>Ctrl</kbd>+<kbd>C</kbd>). Depois volte aqui e cole (<kbd>Ctrl</kbd>+<kbd>V</kbd>).</span><button className="primary" onClick={()=>setPaste({open:true,text:''})}>Colar da planilha</button></div>)}
   </div>
   <footer><span>{filtered.length?'Exibindo '+((pg-1)*PAGE+1)+'–'+Math.min(pg*PAGE,filtered.length)+' de '+plural(filtered.length,'transporte','transportes'):'Nenhum transporte'}</span><div><button aria-label="Página anterior" disabled={pg<=1} onClick={()=>setPage(pg-1)}><Icon n="left" size={14}/></button><span>{pg}</span><button aria-label="Próxima página" disabled={pg>=pages} onClick={()=>setPage(pg+1)}><Icon n="right" size={14}/></button></div></footer>
  </section>

  <dialog ref={dialog} onCancel={e=>{e.preventDefault();if(!busy)setRemoving(null)}}>
   <div className="dialogtitle"><h2>Excluir transporte</h2><button type="button" className="action" aria-label="Fechar" onClick={()=>setRemoving(null)}><Icon n="close"/></button></div>
   <p>Excluir o transporte <b>{removing?.transporte}</b>{removing?.destino?' para '+removing.destino:''}, da sessão de {removing&&dateText(removing.dataSessao)}?</p>
   {err&&<p role="alert" className="error">{err}</p>}
   <div className="formfoot"><button type="button" className="outline" onClick={()=>setRemoving(null)}>Cancelar</button><button type="button" className="primary danger" disabled={busy||loading} onClick={remove}>{busy?'Excluindo...':'Excluir'}</button></div>
  </dialog>
  <RoutePaste open={paste.open} initialText={paste.text} routes={routes} fallbackDate={day||today()} busy={busy} onClose={()=>setPaste({open:false,text:''})} onImport={importRows}/>
 </>
}
