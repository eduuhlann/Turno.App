import {useState,useMemo} from 'react'
import Icon from './Icon'
import {CountUp,type Team} from './ui'
import {DailyChart,StatusBar,STATUS_CLASS} from './Charts'
import {dateText,initials,today,type Data,type Person} from './model'
import {buildStats,periodOf,shiftPeriod,periodLabel,isCurrent,weekday,shortDate,windowStatus,type Kind,type Period} from './stats'

// Relatórios: escolha de semana/mês, gráficos, tabelas e relatório detalhado em PDF.
export default function Report({data,team,author,notify,demoOn,demoBusy,onDemo,onAskDemo}:{data:Data,team:Team,author:string,notify:(t:string)=>void,demoOn:boolean,demoBusy:boolean,onDemo:(mode:'add'|'remove')=>Promise<void>,onAskDemo:()=>void}){
 const [period,setPeriod]=useState<Period>(()=>periodOf('month'))
 const [view,setView]=useState<'chart'|'table'>('chart')
 const [making,setMaking]=useState<string|null>(null) // 'team' ou o id do colaborador
 const stats=useMemo(()=>buildStats(data,period),[data,period])
 const clientName=(id:string)=>data.clients.find(p=>p.id===id)?.name||'Cadastro removido'
 const late=stats.windows.filter(w=>windowStatus(w)==='Atrasada')

 async function pdf(person?:Person){
  setMaking(person?.id||'team')
  try{const {generatePdf}=await import('./pdf');await generatePdf({data,stats,period,team,author,person});notify(person?'Relatório de '+person.name+' baixado.':'PDF gerado e baixado.')}
  catch(e){console.error(e);notify('Não foi possível gerar o PDF. Tente novamente.')}
  finally{setMaking(null)}
 }
 const pick=(value:string)=>{if(value)setPeriod(periodOf(period.kind,period.kind==='month'?value+'-01':value))}

 const cards:[string,string,React.ReactNode,string][]=[
  ['Almoços no período','list',<CountUp value={stats.total}/>,stats.open?stats.open+' ainda em andamento':'Almoços finalizados'],
  ['No intervalo','check',<CountUp value={stats.pct} pad={1} suffix="%"/>,stats.inside+' de '+stats.total+' almoços'],
  ['Fora do intervalo','warn',<CountUp value={stats.outside}/>,'Abaixo de 50 ou acima de 60 min'],
  ['Duração média','timer',<CountUp value={stats.avg} decimals={stats.avg?1:0} suffix=" min"/>,'Meta: entre 50 e 60 min'],
 ]
 return <>
  <section className="reportbar">
   <div className="segments compact" role="group" aria-label="Tipo de período">{(['week','month'] as Kind[]).map(k=><button key={k} className={period.kind===k?'sel':''} onClick={()=>setPeriod(periodOf(k,period.kind===k?period.start:isCurrent(period)?today():period.start))}>{k==='week'?'Semana':'Mês'}</button>)}</div>
   <div className="monthpick">
    <button className="outline" aria-label="Período anterior" onClick={()=>setPeriod(shiftPeriod(period,-1))}><Icon n="left" size={15}/></button>
    <label className="datebox"><Icon n="calendar" size={16}/><span>{periodLabel(period)}</span>
     {period.kind==='month'
      ?<input type="month" aria-label="Escolher mês" value={period.start.slice(0,7)} onChange={e=>pick(e.target.value)} onClick={e=>{try{e.currentTarget.showPicker()}catch{}}}/>
      :<input type="date" aria-label="Escolher um dia da semana" value={period.start} onChange={e=>pick(e.target.value)} onClick={e=>{try{e.currentTarget.showPicker()}catch{}}}/>}
    </label>
    <button className="outline" aria-label="Próximo período" onClick={()=>setPeriod(shiftPeriod(period,1))}><Icon n="right" size={15}/></button>
    {!isCurrent(period)&&<button className="outline" onClick={()=>setPeriod(periodOf(period.kind))}>{period.kind==='week'?'Esta semana':'Este mês'}</button>}
   </div>
   <div className="exports">
    {demoOn
     ?<button className="outline" disabled={demoBusy} onClick={()=>onDemo('remove')}><Icon n="trash" size={15}/>{demoBusy?'Removendo...':'Remover dados fictícios'}</button>
     :<button className="outline demo" disabled={demoBusy} onClick={onAskDemo}><Icon n="users" size={15}/>Gerar dados fictícios</button>}
    <button className="primary" disabled={!!making} onClick={()=>pdf()}><Icon n="list" size={16}/>{making==='team'?'Gerando PDF...':'Baixar relatório em PDF'}</button>
   </div>
  </section>

  <section className="cards">{cards.map(([name,icon,value,note],i)=><div className={'card c'+i} key={name}><div className="cardtop"><span>{name}</span><i><Icon n={icon} size={17}/></i></div><strong>{value}</strong><small>{note}</small></div>)}</section>

  <section className="panel">
   <div className="paneltitle"><div><small className="sectionlabel"><i/>GRÁFICO</small><h2>Duração média do almoço por dia</h2><p className="panelsub">{periodLabel(period)} · a faixa verde marca a meta de 50 a 60 minutos</p></div>
    <div className="segments compact" role="group" aria-label="Forma de exibição">{(['chart','table'] as const).map(v=><button key={v} className={view===v?'sel':''} onClick={()=>setView(v)}>{v==='chart'?'Gráfico':'Tabela'}</button>)}</div></div>
   {view==='chart'?<div className="chartwrap">{stats.total?<DailyChart days={stats.days}/>:<div className="empty">Nenhum almoço finalizado neste período.</div>}</div>
    :<div className="tablewrap"><table><thead><tr>{['Dia','Almoços','Média','No intervalo','Fora'].map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>
     {stats.days.filter(d=>d.count).map(d=><tr key={d.date}><td className="cellname"><b>{weekday(d.date)}, {shortDate(d.date)}</b></td><td data-label="Almoços" className="num">{d.count}</td><td data-label="Média" className="num"><b>{Math.round(d.avg!)} min</b></td><td data-label="No intervalo" className="num">{d.inside}</td><td data-label="Fora" className="num">{d.count-d.inside}</td></tr>)}
    </tbody></table>{!stats.total&&<div className="empty">Nenhum almoço finalizado neste período.</div>}</div>}
  </section>

  <section className="panel">
   <div className="paneltitle"><div><small className="sectionlabel"><i/>ATENDIMENTO</small><h2>Janelas de atendimento</h2><p className="panelsub">{stats.windows.length===1?'1 janela criada':stats.windows.length+' janelas criadas'} no período</p></div></div>
   <div className="panelbody"><StatusBar counts={stats.windowCounts}/></div>
   {late.length>0&&<><h3 className="subhead"><span className={'dot '+STATUS_CLASS['Atrasada']}/>Atrasadas ({late.length})</h3>
    <div className="tablewrap"><table><thead><tr>{['Cliente','Código','Criação','Prazo','Status'].map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>
     {late.map(w=><tr key={w.id}><td className="cellname"><b>{clientName(w.person)}</b></td><td data-label="Código"><code>{w.code}</code></td><td data-label="Criação">{dateText(w.date)}</td><td data-label="Prazo"><b>{dateText(w.deadline)}</b></td><td data-label="Status"><span className="badge red"><i/>Atrasada</span></td></tr>)}
    </tbody></table></div></>}
  </section>

  <section className="panel">
   <div className="paneltitle"><div><small className="sectionlabel"><i/>DESEMPENHO DA EQUIPE</small><h2>Almoço por colaborador</h2><p className="panelsub">Use o botão PDF de cada linha para baixar o relatório individual do período.</p></div></div>
   <div className="tablewrap"><table className="report"><thead><tr>{['Colaborador','Almoços','Média','Menor','Maior','No intervalo','Fora','Aproveitamento',''].map((h,i)=><th key={i}>{h}</th>)}</tr></thead>
    <tbody>{stats.people.map(r=><tr key={r.p.id}>
     <td className="cellname"><div className="name"><span className={'avatar a'+(r.p.name.charCodeAt(0)%4)}>{initials(r.p.name)}</span>{r.p.name}{r.p.removed&&<small className="muted"> (removido)</small>}</div></td>
     <td data-label="Almoços" className="num">{r.count}</td>
     <td data-label="Média" className="num"><b>{r.count?r.avg.toFixed(0)+' min':'—'}</b></td>
     <td data-label="Menor" className="num">{r.count?r.min+' min':'—'}</td>
     <td data-label="Maior" className="num">{r.count?r.max+' min':'—'}</td>
     <td data-label="No intervalo" className="num">{r.inside}</td>
     <td data-label="Fora" className="num">{r.outside?<span className="badge red">{r.outside}</span>:r.count?0:'—'}</td>
     <td data-label="Aproveitamento" className="cellwide">{r.count?<div className="meter"><div className="bar"><i style={{width:r.pct+'%'}} className={r.pct>=80?'good':r.pct>=50?'mid':'low'}/></div><span>{r.pct}%</span></div>:'—'}</td>
     <td className="cellactions"><button className="pdfbtn" disabled={!!making} title={'Baixar relatório individual de '+r.p.name} aria-label={'Baixar relatório individual de '+r.p.name} onClick={()=>pdf(r.p)}>{making===r.p.id?<span className="spinner"/>:<Icon n="down" size={14}/>}PDF</button></td>
    </tr>)}</tbody></table>
    {!stats.people.length&&<div className="empty">Nenhum colaborador cadastrado.</div>}
   </div>
   <footer><span>{stats.people.length===1?'1 colaborador':stats.people.length+' colaboradores'}</span><span>Considera apenas almoços finalizados</span></footer>
  </section>
 </>
}
