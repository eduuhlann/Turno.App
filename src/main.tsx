import {useState,useEffect,useLayoutEffect,useRef} from 'react'
import {createRoot} from 'react-dom/client'
import {PhoneFields,ClientLookup,PeriodFields} from './WindowFields'
import Icon from './Icon'
import {AuthGate,Profile,Avatar,type User} from './Auth'
import {CountUp,WhoCell,History,type Team} from './ui'
import Report from './Report'
import {Brand} from './Logo'
import {withDemo,withoutDemo,hasDemo} from './demoData'
import DemoDialog from './DemoDialog'
import Calendar from './Calendar'
import Routes from './Routes'
import {initial,normalizeData,today,dateText,initials,duration,state,minutes,periodList,contactsOf,plural,type Data,type Entry,type Person} from './model'
import './style.css'

// Tema: segue o sistema até a pessoa escolher manualmente.
const THEME_KEY='turno-tema'
function storedTheme(){try{return localStorage.getItem(THEME_KEY)||(localStorage.getItem('turno-theme')==='dark'?'dark':null)}catch{return null}}
const systemDark=()=>matchMedia('(prefers-color-scheme: dark)').matches
let themeTimer=0
function applyTheme(dark:boolean,animate=false){
 const root=document.documentElement
 if(animate){root.classList.add('theming');clearTimeout(themeTimer);themeTimer=window.setTimeout(()=>root.classList.remove('theming'),500)}
 root.dataset.theme=dark?'dark':'light'
}
applyTheme(storedTheme()?storedTheme()==='dark':systemDark())

type Tab='lunch'|'windows'|'routes'|'people'|'report'
type Modal={kind:'record'|'person'|'delete',id?:string}
type Col={label:string,cls?:string,cell:(item:Entry&Person)=>React.ReactNode}
const tabs=[['lunch','fork','Monitor de almoço','Almoço'],['windows','calendar','Janela de atendimento','Janelas'],['routes','truck','Tempo de rota','Rotas'],['people','users','Cadastros','Cadastros'],['report','chart','Relatórios','Relatórios']] as const
const heroes:Record<Tab,[string,string]>={
 lunch:['Monitor de almoço','Acompanhe os horários e a duração das pausas da equipe.'],
 windows:['Janela de atendimento','Organize os horários de recebimento e acompanhe cada tarefa.'],
 people:['Cadastros','Gerencie os colaboradores e clientes da operação.'],
 routes:['Relatório Tempo De Rota','Compare o tempo real de cada transporte com o tempo de rota planejado.'],
 report:['Relatórios','Gráficos da semana ou do mês, com PDF pronto para baixar.'],
}
const PAGE=6

function App({user,setUser,logout}:{user:User,setUser:(u:User)=>void,logout:()=>void}){
 const [profile,setProfile]=useState(false),[team,setTeam]=useState<Team>([])
 const [winView,setWinView]=useState<'list'|'calendar'>(()=>{try{return localStorage.getItem('turno-janelas')==='calendar'?'calendar':'list'}catch{return 'list'}})
 useEffect(()=>{try{localStorage.setItem('turno-janelas',winView)}catch{}},[winView])
 const [data,D]=useState<Data>(initial),[rev,R]=useState(-1),[tab,T]=useState<Tab>('lunch'),[group,G]=useState<'staff'|'clients'>('staff'),[dark,H]=useState(()=>document.documentElement.dataset.theme==='dark'),[q,Q]=useState(''),[filter,F]=useState('Todos'),[day,Y]=useState(today()),[page,P]=useState(1),[modal,M]=useState<Modal|null>(null),[busy,B]=useState(false),[err,E]=useState(''),[filters,V]=useState(false),[from,A]=useState(''),[to,Z]=useState('')
 type Toast={text:string,key:number,action?:{label:string,run:()=>void}}
 const [toast,setToast]=useState<Toast>({text:'',key:0})
 const U=(text:string,action?:Toast['action'])=>setToast(t=>({text,key:t.key+1,action}))
 const dialog=useRef<HTMLDialogElement>(null),nav=useRef<HTMLElement>(null)
 const [line,setLine]=useState<{left:number,width:number}|null>(null)

 // quiet=true: atualização automática em segundo plano (sem mensagens de erro).
 const live=useRef({rev:-1,paused:false,ticks:0})
 live.current.rev=rev
 live.current.paused=!!modal||busy
 async function load(quiet=false){
  try{
   // A lista da equipe muda pouco: no modo automático, só é buscada a cada ~5 minutos.
   const withTeam=!quiet||++live.current.ticks%10===0
   const [r,t]=await Promise.all([fetch('/api/data',{cache:'no-store'}),withTeam?fetch('/api/auth/team',{cache:'no-store'}):Promise.resolve(null)])
   if(r.status===401)return logout()
   if(!r.ok)throw Error()
   const v=await r.json()
   if(t?.ok)setTeam((await t.json()).users)
   if(quiet&&(v.rev===live.current.rev||live.current.paused))return
   const changed=quiet&&live.current.rev>=0
   D(normalizeData(v.data));R(v.rev)
   if(changed)U('Dados atualizados com as alterações da equipe.')
  }catch{if(!quiet)U('Falha ao carregar os dados. Recarregue a página para tentar novamente.')}
 }
 useEffect(()=>{load()},[])
 // Atualização automática: a cada 30 s com a aba visível, e ao voltar para a aba.
 useEffect(()=>{
  const tick=()=>{if(document.visibilityState==='visible'&&!live.current.paused)load(true)}
  const timer=setInterval(tick,30000)
  document.addEventListener('visibilitychange',tick);window.addEventListener('focus',tick)
  return()=>{clearInterval(timer);document.removeEventListener('visibilitychange',tick);window.removeEventListener('focus',tick)}
 },[])
 useEffect(()=>{
  const mq=matchMedia('(prefers-color-scheme: dark)')
  const follow=(e:MediaQueryListEvent)=>{if(!storedTheme()){applyTheme(e.matches,true);H(e.matches)}}
  mq.addEventListener('change',follow);return()=>mq.removeEventListener('change',follow)
 },[])
 function toggleTheme(){const next=!dark;H(next);applyTheme(next,true);try{localStorage.setItem(THEME_KEY,next?'dark':'light')}catch{}}
 useEffect(()=>{if(modal)dialog.current?.showModal();else dialog.current?.close();E('')},[modal])
 useEffect(()=>{P(1)},[tab,group,q,filter,day,from,to])
 useEffect(()=>{if(!toast.text)return;const t=setTimeout(()=>setToast(s=>({...s,text:''})),toast.action?8000:5500);return()=>clearTimeout(t)},[toast.key])
 // Sublinhado da aba ativa que desliza entre as abas.
 useLayoutEffect(()=>{
  const place=()=>{const b=nav.current?.querySelector<HTMLElement>('button.active');if(b)setLine({left:b.offsetLeft,width:b.offsetWidth})}
  place()
  const ro=new ResizeObserver(place);if(nav.current)ro.observe(nav.current)
  document.fonts?.ready.then(place)
  return()=>ro.disconnect()
 },[tab])

 // Mantém o conteúdo do diálogo durante a animação de fechamento.
 const lastModal=useRef<Modal|null>(null)
 if(modal)lastModal.current=modal
 const view=modal||lastModal.current

 const lunch=tab==='lunch',people=tab==='people',records=lunch?data.lunch:data.windows, persons=lunch?data.staff:people?data[group]:data.clients
 const who=(id:string)=>persons.find(x=>x.id===id)
 const rows=records.filter(e=>!day||e.date===day)
 const status=(e:Entry)=>lunch?state(e):e.status
 const opts=lunch?['No intervalo','Fora do intervalo','Em andamento']:['Pendente','Em andamento','Concluída']
 const norm=(s:string)=>s.normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase()
 const filtered=(people?persons.filter(p=>!p.removed):rows.filter(e=>(filter==='Todos'||status(e)===filter)&&periodList(e).some(p=>(!from||p.start>=from)&&(!to||p.start<=to)))).filter(x=>norm(('name'in x?x.name:who(x.person)?.name||'')+' '+x.code).includes(norm(q)))
 const pages=Math.max(1,Math.ceil(filtered.length/PAGE)),pg=Math.min(page,pages),shown=filtered.slice((pg-1)*PAGE,pg*PAGE)
 function switchTab(t:Tab){T(t);Q('');F('Todos');V(false);A('');Z('');Y(t==='windows'?'':today())}
 const entry=records.find(e=>e.id===view?.id),person=persons.find(e=>e.id===view?.id)

 // Grava os dados no servidor; lança erro com mensagem amigável se algo der errado.
 const latest=useRef({data,rev});latest.current={data,rev}
 async function persist(next:Data){
  const r=await fetch('/api/data',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({data:next,rev:latest.current.rev})})
  if(r.status===401){logout();throw Error('Sua sessão expirou. Entre novamente.')}
  if(r.status===409){await load();throw Error('Os dados foram atualizados em outra sessão. Confira e tente novamente.')}
  if(!r.ok)throw Error('Não foi possível salvar. Tente novamente.')
  const v=await r.json();R(v.rev);D(normalizeData(v.data??next))
 }
 async function save(next:Data,undo?:{text:string,restore:(d:Data)=>Data}){B(true);try{await persist(next);M(null);if(undo)U(undo.text,{label:'Desfazer',run:()=>runUndo(undo.restore)});else U('Alterações salvas.')}catch(e){E((e as Error).message)}finally{B(false)}}
 // Desfazer uma exclusão: recoloca o item nos dados mais recentes (não apaga o que a equipe fez nesse meio-tempo).
 async function runUndo(restore:(d:Data)=>Data,done='Exclusão desfeita.'){
  try{await persist(restore(structuredClone(latest.current.data)));U(done)}
  catch(e){U((e as Error).message)}
 }
 // Dados fictícios para demonstração (ids "demo-"); os dados reais não são tocados.
 const [demoBusy,setDemoBusy]=useState(false),[askDemo,setAskDemo]=useState(false)
 async function demo(mode:'add'|'remove'){
  setDemoBusy(true)
  try{await persist(mode==='add'?withDemo(data):withoutDemo(data));setAskDemo(false);U(mode==='add'?'Dados fictícios gerados: 30 colaboradores, 10 clientes, almoços, janelas e transportes.':'Dados fictícios removidos. Seus dados reais continuam.')}
  catch(e){U((e as Error).message)}
  finally{setDemoBusy(false)}
 }
 const demoOn=hasDemo(data)
 function submit(ev:React.FormEvent<HTMLFormElement>){ev.preventDefault();const fd=new FormData(ev.currentTarget),v=(k:string)=>String(fd.get(k)||'').trim(),next=structuredClone(data),id=modal?.id||crypto.randomUUID()
  if(modal?.kind==='delete'&&!people){const key=lunch?'lunch':'windows',gone=data[key].find(w=>w.id===id)!;next[key]=next[key].filter(w=>w.id!==id)
   return save(next,{text:lunch?'Registro de almoço excluído.':'Janela excluída.',restore:d=>({...d,[key]:d[key].some(w=>w.id===gone.id)?d[key]:[gone,...d[key]]})})}
  else if(modal?.kind==='delete'){const p=next[group].find(p=>p.id===id),g=group;if(p)p.removed=true
   return save(next,{text:(g==='staff'?'Colaborador':'Cliente')+' removido.',restore:d=>({...d,[g]:d[g].map(x=>x.id===id?{...x,removed:false}:x)})})}
  else if(people){if(!v('name'))return E('Informe o nome.');if(group==='clients'&&!v('code'))return E('Informe o código do cliente.');if(group==='clients'&&next.clients.some(p=>p.code.toLowerCase()===v('code').toLowerCase()&&!p.removed&&p.id!==id))return E('Este código já está cadastrado.');const p={...person,id,name:v('name'),code:group==='clients'?v('code'):person?.code||'',extra:v('extra'),...(group==='clients'?{phones:fd.getAll('phone').map(String).filter(Boolean)}:{})};next[group]=person?next[group].map(a=>a.id===id?p:a):[p,...next[group]]}
  else{if(!v('person'))return E('Selecione um cadastro.');if(v('end')&&minutes(v('end'))<=minutes(v('start')))return E('O horário final deve ser posterior ao inicial.');if(!lunch&&v('deadline')<v('date'))return E('O prazo deve ser igual ou posterior à data de criação.');const ends=fd.getAll('end').map(String)
   const periods=fd.getAll('start').map((start,i)=>({start:String(start),end:ends[i]})).sort((a,b)=>a.start.localeCompare(b.start))
   if(!lunch&&periods.some((p,i)=>p.end<=p.start||(i>0&&p.start<periods[i-1].end)))return E('Confira os períodos. O fim deve ser posterior ao início e os horários não podem se sobrepor.')
   const e={...(entry?{createdBy:entry.createdBy,createdAt:entry.createdAt,updatedBy:entry.updatedBy,updatedAt:entry.updatedAt}:{}),...(lunch?{}:{periods}),id,person:v('person'),code:lunch?v('code'):who(v('person'))!.code,date:v('date'),start:periods[0].start,end:periods[0].end,deadline:v('deadline'),status:v('status')};if(!e.code)return E('Informe o código da rota.');const key=lunch?'lunch':'windows';next[key]=entry?next[key].map(a=>a.id===id?e:a):[e,...next[key]]}
  save(next)}

 const object=group==='staff'?'colaborador':'cliente',btn=people?'Cadastrar '+object:lunch?'Novo registro':'Nova janela'
 const cardNames=lunch?['Registros do dia','No intervalo','Fora do intervalo','Em andamento']:['Janelas cadastradas','Concluídas','Pendentes','Em andamento']
 const cardIcons=lunch?['list','check','warn','timer']:['calendar','check','list','timer']
 const cardCounts=[rows.length,...(lunch?[opts[0],opts[1],opts[2]]:['Concluída','Pendente','Em andamento']).map(s=>rows.filter(e=>status(e)===s).length)]
 const noun:[string,string]=people?['cadastro','cadastros']:lunch?['registro','registros']:['janela','janelas']
 const first=(pg-1)*PAGE+1,last=Math.min(pg*PAGE,filtered.length)

 // Colunas da tabela; o rótulo também aparece nos cartões do celular.
 const nameCol:Col={label:people?'Nome':lunch?'Colaborador':'Cliente',cls:'cellname',cell:item=>{const p=people?item:who(item.person);return <div className="name"><span className={'avatar a'+((p?.name.charCodeAt(0)||0)%4)}>{initials(p?.name||'?')}</span>{p?.name||'Cadastro removido'}</div>}}
 const codeCol:Col={label:people?'Cód. do cliente':lunch?'Cód. da rota':'Código',cell:item=><code>{item.code}</code>}
 const statusCol:Col={label:'Status',cell:e=>{const s=status(e);return <span className={'badge '+(s===opts[0]&&lunch||s==='Concluída'?'green':s==='Fora do intervalo'?'red':'gray')+(s==='Em andamento'?' live':'')}><i/>{s}</span>}}
 const actionsCol:Col={label:'',cls:'cellactions',cell:item=>{const p=people?item:who(item.person)
  return <div className="actions">
   <button className="action" title={people?'Editar cadastro':'Editar registro de '+p?.name} onClick={()=>M({kind:people?'person':'record',id:item.id})}><Icon n="edit" size={15}/></button>
   <button className="action" title={people?'Remover cadastro':(lunch?'Excluir almoço de ':'Excluir janela de ')+p?.name} onClick={()=>M({kind:'delete',id:item.id})}><Icon n="trash" size={15}/></button></div>}}
 const whoCol:Col={label:'Registrado por',cls:'cellwho',cell:item=><WhoCell row={item} team={team}/>}
 const cols:Col[]=people
  ?[nameCol,...(group==='clients'?[codeCol]:[]),{label:group==='staff'?'Função':'Contato',cell:p=>(group==='clients'?contactsOf(p):p.extra)||'—'},whoCol,actionsCol]
  :lunch
   ?[nameCol,codeCol,{label:'Data',cell:e=>dateText(e.date)},{label:'Início',cls:'num',cell:e=>e.start},{label:'Fim',cls:'num',cell:e=>e.end||'—'},{label:'Duração',cls:'num',cell:e=><b>{e.end?duration(e)+' min':'—'}</b>},statusCol,whoCol,actionsCol]
   :[nameCol,codeCol,{label:'Criação',cell:e=>dateText(e.date)},{label:'Prazo',cell:e=>dateText(e.deadline)},{label:'Horários de atendimento',cls:'num',cell:e=>periodList(e).map((p,i)=><span className="periodvalue" key={i}>{p.start} às {p.end}</span>)},statusCol,whoCol,actionsCol]

 const deleting=view?.kind==='delete'
 const dialogTitle=deleting?(people?'Remover '+object:lunch?'Excluir registro':'Excluir janela'):view?.id?'Editar '+(people?object:'registro'):btn

 return <><header><div className="navwrap"><a className="brand" href="#" aria-label="Turno, ir para o início" onClick={e=>{e.preventDefault();switchTab('lunch')}}><Brand size={36}/></a>
  <nav ref={nav}>{tabs.map(([k,ic,label,short])=><button key={k} className={k===tab?'active':''} onClick={()=>switchTab(k)}><Icon n={ic}/><span className="long">{label}</span><span className="short">{short}</span></button>)}{line&&<span className="tabline" style={{transform:'translateX('+line.left+'px)',width:line.width}}/>}</nav>
  <div className="navend"><button className="theme" aria-label={dark?'Ativar modo claro':'Ativar modo escuro'} title={dark?'Modo claro':'Modo escuro'} onClick={toggleTheme}><span className="themeicon" key={String(dark)}><Icon n={dark?'sun':'moon'}/></span></button><button className="profile" title={user.name+' · Meu perfil'} aria-label="Meu perfil" onClick={()=>setProfile(true)}><Avatar user={user} size={32}/>{!user.hasRecovery&&<i className="alertdot" title="Gere seu código de recuperação"/>}</button></div></div></header>
 <main><div className="context"><span><Icon n="grid" size={14}/> Operação <Icon n="right" size={12}/> <b>{tabs.find(t=>t[0]===tab)?.[2]}</b></span><span className="contextend">{!demoOn&&<button className="demobtn" disabled={demoBusy||rev<0} onClick={()=>setAskDemo(true)}><Icon n="users" size={14}/><span className="demolong">Gerar dados fictícios</span><span className="demoshort">Dados demo</span></button>}<span className="today"><Icon n="calendar" size={15}/>{new Date().toLocaleDateString('pt-BR',{day:'numeric',month:'long',year:'numeric'})}</span></span></div>
 {demoOn&&<div className="demobanner" role="status"><Icon n="warn" size={16}/><span><b>Modo demonstração:</b> há dados fictícios no sistema (30 colaboradores, clientes, almoços, janelas e transportes).</span><button className="outline" disabled={demoBusy} onClick={()=>demo('remove')}>{demoBusy?'Removendo...':'Remover dados fictícios'}</button></div>}
 <section className="hero"><div className="racing" aria-hidden="true">{[0,1,2,3,4,5].map(i=><i key={i}/>)}</div><div className="herotext" key={tab}><small><i/> PAINEL OPERACIONAL</small><h1>{heroes[tab][0]}</h1><p>{heroes[tab][1]}</p></div></section>
 {tab==='routes'?<Routes data={data} team={team} loading={rev<0} persist={persist} notify={U} undo={runUndo}/>:tab==='report'?<Report data={data} team={team} author={user.name} notify={U} demoOn={demoOn} demoBusy={demoBusy} onDemo={demo} onAskDemo={()=>setAskDemo(true)}/>:<>
 {!people&&<section className="cards">{cardNames.map((name,i)=><div className={'card c'+i} key={i}><div className="cardtop"><span>{name}</span><i><Icon n={cardIcons[i]} size={17}/></i></div><strong>{rev<0?<span className="skel skelnum"/>:<CountUp value={cardCounts[i]}/>}</strong><small>{(lunch?['Almoços registrados','Entre 50 e 60 minutos','Abaixo de 50 ou acima de 60 min','Aguardando finalização']:['No período selecionado','Atendimentos concluídos','Aguardando atendimento','Tarefas em execução'])[i]}</small></div>)}</section>}
 <section className="panel"><div className="paneltitle"><div><small className="sectionlabel"><i/>{people?'DIRETÓRIO':'CONTROLE DE '+(lunch?'PAUSAS':'ATENDIMENTO')}</small><h2>{people?'Gerenciar cadastros':lunch?'Registros de almoço':'Janelas cadastradas'}</h2></div><div className="panelactions">{tab==='windows'&&<div className="segments compact" role="group" aria-label="Forma de exibição">{(['list','calendar'] as const).map(v=><button key={v} className={winView===v?'sel':''} onClick={()=>setWinView(v)}><Icon n={v==='list'?'list':'calendar'} size={14}/>{v==='list'?'Lista':'Calendário'}</button>)}</div>}<button className="primary" onClick={()=>M({kind:people?'person':'record'})}><Icon n="plus"/>{btn}</button></div></div>
 {people&&<div className="segments">{(['staff','clients'] as const).map(k=><button className={group===k?'sel':''} onClick={()=>{G(k);Q('')}} key={k}>{k==='staff'?'Colaboradores':'Clientes'}</button>)}</div>}
 {tab==='windows'&&winView==='calendar'?<Calendar windows={data.windows} clients={data.clients} onOpen={id=>M({kind:'record',id})}/>:<>
 <div className="toolbar"><label className="search"><Icon n="search" size={17}/><input aria-label="Buscar" placeholder={lunch?'Buscar colaborador ou rota...':people?(group==='staff'?'Buscar colaborador por nome...':'Buscar por nome ou código...'):'Buscar cliente ou código...'} value={q} onChange={e=>Q(e.target.value)}/></label>{!people&&<><label className="datebox"><Icon n="calendar" size={16}/><span>{day?dateText(day):'Todas as datas'}</span><input type="date" aria-label="Filtrar por data" value={day} onChange={e=>Y(e.target.value)} onClick={e=>{try{e.currentTarget.showPicker()}catch{}}}/></label><button className={'outline '+(filters?'selected':'')} onClick={()=>V(!filters)}><Icon n="filter" size={16}/>Filtros{(filter!=='Todos'||from||to)?' •':''}</button></>}</div>
 {filters&&!people&&<div className="filterrow"><label>Status<select value={filter} onChange={e=>F(e.target.value)}>{['Todos',...opts].map(s=><option key={s}>{s}</option>)}</select></label><label>Início a partir de<input type="time" value={from} onChange={e=>A(e.target.value)}/></label><label>Início até<input type="time" value={to} onChange={e=>Z(e.target.value)}/></label><button className="outline" onClick={()=>{F('Todos');A('');Z('');Y('');Q('')}}>Limpar filtros</button></div>}
 <div className="tablewrap"><table><thead><tr>{cols.map((c,i)=><th key={i}>{c.label}</th>)}</tr></thead><tbody>{rev<0&&Array.from({length:5},(_,r)=><tr key={'sk'+r} className="skelrow" aria-hidden="true">{cols.map((c,i)=><td key={i} className={c.cls}>{i===0?<div className="name"><span className="skel skelava"/><span className="skel" style={{width:90+((r*37)%60)}}/></div>:<span className="skel" style={{width:i===cols.length-1?44:36+((r*13+i*17)%40)}}/>}</td>)}</tr>)}{shown.map(item=><tr key={item.id}>{cols.map((c,i)=><td key={i} className={c.cls} data-label={c.label}>{c.cell(item as Entry&Person)}</td>)}</tr>)}</tbody></table>
  {rev>=0&&!filtered.length&&<div className="empty">Nenhum resultado encontrado.</div>}</div>
 <footer><span>{filtered.length?'Exibindo '+first+(first===last?'':'–'+last)+' de '+plural(filtered.length,...noun):'Nenhum '+noun[0]}</span><div><button aria-label="Página anterior" disabled={pg<=1} onClick={()=>P(pg-1)}><Icon n="left" size={14}/></button><span>{pg}</span><button aria-label="Próxima página" disabled={pg>=pages} onClick={()=>P(pg+1)}><Icon n="right" size={14}/></button></div></footer></>}</section></>}</main>
 <dialog ref={dialog} onCancel={e=>{e.preventDefault();if(!busy)M(null)}}><form key={view?.kind+(view?.id||'')} onSubmit={submit}><div className="dialogtitle"><h2>{dialogTitle}</h2><button type="button" className="action" aria-label="Fechar" onClick={()=>M(null)}><Icon n="close"/></button></div>
 {deleting?(people?<p>Remover {person?.name} do cadastro? Os registros anteriores serão preservados.</p>:lunch?<p>Excluir o registro de almoço de <b>{entry&&who(entry.person)?.name}</b> do dia {entry&&dateText(entry.date)} ({entry?.start}{entry?.end?' às '+entry.end:''})? Essa ação não pode ser desfeita.</p>:<p>Excluir a janela de atendimento de <b>{entry&&who(entry.person)?.name}</b>, criada em {entry&&dateText(entry.date)}?</p>):people?<div className="fields"><label>Nome<input required name="name" defaultValue={person?.name}/></label>{group==='clients'&&<label>Cód. do cliente<input required name="code" defaultValue={person?.code}/></label>}{group==='staff'?<label>Função<input name="extra" defaultValue={person?.extra}/></label>:<PhoneFields person={person}/>}</div>:<div className="fields">{lunch?<><label>Colaborador<select name="person" required defaultValue={entry?.person||''}><option value="" disabled>Selecionar colaborador</option>{persons.filter(p=>!p.removed||p.id===entry?.person).map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label><label>Cód. da rota<input required name="code" defaultValue={entry?.code}/></label></>:<ClientLookup clients={data.clients} entry={entry}/>}<label>{lunch?'Data':'Data da criação'}<input required type="date" name="date" defaultValue={entry?.date||day||today()}/></label>{!lunch&&<label>Prazo<input required type="date" name="deadline" defaultValue={entry?.deadline||today()}/></label>}{lunch?<div className="twocol"><label>Início do almoço<input required type="time" name="start" defaultValue={entry?.start}/></label><label>Fim do almoço<input type="time" name="end" defaultValue={entry?.end}/></label></div>:<PeriodFields entry={entry}/>} {lunch?<small>O intervalo previsto é de 50 a 60 minutos. Deixe o fim em branco enquanto o almoço estiver em andamento.</small>:<label>Status da tarefa<select name="status" defaultValue={entry?.status||'Pendente'}>{opts.map(s=><option key={s}>{s}</option>)}</select></label>}</div>}
 {view?.id&&<History row={people?person:entry} team={team}/>}
 {err&&<p role="alert" className="error">{err}</p>}<div className="formfoot"><button type="button" className="outline" onClick={()=>M(null)}>Cancelar</button><button className={'primary'+(deleting?' danger':'')} disabled={busy||rev<0}>{busy?'Salvando...':deleting?(people?'Remover':'Excluir'):'Salvar'}</button></div></form></dialog>
 <DemoDialog open={askDemo} busy={demoBusy} onClose={()=>setAskDemo(false)} onConfirm={()=>demo('add')}/>
 <Profile user={user} open={profile} onClose={()=>setProfile(false)} onUser={u=>{setUser(u);setTeam(t=>t.map(x=>x.id===u.id?{...x,name:u.name,avatar:u.avatar}:x));U('Perfil atualizado.')}} onLogout={logout}/>
 {toast.text&&<div className={'toast'+(toast.action?' withaction':'')} key={toast.key} role="status"><span>{toast.text}</span>{toast.action&&<button className="toastaction" onClick={()=>{const a=toast.action!;setToast(t=>({...t,text:''}));a.run()}}><Icon n="history" size={14}/>{toast.action.label}</button>}</div>}</>
}
createRoot(document.getElementById('root')!).render(<AuthGate>{(user,setUser,logout)=><App user={user} setUser={setUser} logout={logout}/>}</AuthGate>)
