import {duration,dateText,plural,state,type Data,type Person} from './model'
import {periodLabel,periodName,weekday,shortDate,windowStatus,fileStamp,WINDOW_STATUS,type Period,type Stats,type WindowStatus,type PersonRow} from './stats'
import type {Team} from './ui'
import {MARK_SVG} from './Logo'

type RGB=[number,number,number]
type Cell={section:string,column:{index:number},row:{index:number},cell:{x:number,y:number,width:number,height:number,raw:unknown,text:string[],styles:{textColor:unknown,fontStyle:string,fillColor:unknown}}}

// Desenha a logo (símbolo + "turno.") numa imagem, com a mesma fonte do site.
async function logoImage(){
 const scale=3,markSize=40,gap=13,fontSize=30,font='800 '+fontSize*scale+'px "Plus Jakarta Sans", Inter, Arial, sans-serif'
 try{await document.fonts?.load(font)}catch{/* usa a fonte reserva */}
 const img=new Image();img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(MARK_SVG);await img.decode()
 const c=document.createElement('canvas'),ctx=c.getContext('2d')!
 ctx.font=font
 const spacing=-fontSize*scale*.035,word=ctx.measureText('turno').width+spacing*5,dot=ctx.measureText('.').width
 c.width=Math.ceil((markSize+gap)*scale+word+dot+4*scale);c.height=markSize*scale
 ctx.drawImage(img,0,0,markSize*scale,markSize*scale)
 ctx.font=font;ctx.textBaseline='middle'
 ;(ctx as unknown as {letterSpacing:string}).letterSpacing=spacing+'px'
 ctx.fillStyle='#ffffff';ctx.fillText('turno',(markSize+gap)*scale,c.height/2+1.5*scale)
 ctx.fillStyle='#f03c40';ctx.fillText('.',(markSize+gap)*scale+word,c.height/2+1.5*scale)
 return {data:c.toDataURL('image/png'),ratio:c.width/c.height}
}

// Cores (RGB) do PDF, as mesmas do site.
const INK:RGB=[33,34,38],MUTED:RGB=[104,106,114],LINE:RGB=[226,226,229],WHITE:RGB=[255,255,255]
const RED:RGB=[220,45,52],DARK:RGB=[23,23,25],SHADE:RGB=[247,247,248]
const BLUE:RGB=[37,125,224],META:RGB=[224,244,228],GOOD_TXT:RGB=[40,120,71],BAD_TXT:RGB=[181,45,50]
const GOOD:RGB=[47,154,90],MID:RGB=[224,145,42],LOW:RGB=[220,45,52]
const STATUS_RGB:Record<WindowStatus,RGB>={'Concluída':[10,172,35],'Em andamento':[251,179,21],'Pendente':[107,107,115],'Atrasada':[220,60,61]}
const BUCKETS:[string,number,number][]=[['< 45',0,44],['45-49',45,49],['50-55',50,55],['56-60',56,60],['61-65',61,65],['66-70',66,70],['> 70',71,9999]]

const min=(v:number)=>Math.round(v)+' min'
const meterColor=(pct:number)=>pct>=80?GOOD:pct>=50?MID:LOW

// person informado → relatório individual daquele colaborador; sem person → relatório da equipe.
export async function generatePdf({data,stats,period,team,author,person}:{data:Data,stats:Stats,period:Period,team:Team,author:string,person?:Person}){
 const [{jsPDF},{default:autoTable}]=await Promise.all([import('jspdf'),import('jspdf-autotable')])
 const doc=new jsPDF({unit:'mm',format:'a4'})
 const W=doc.internal.pageSize.getWidth(),H=doc.internal.pageSize.getHeight(),M=14,CW=W-2*M
 const staffName=(id:string)=>data.staff.find(p=>p.id===id)?.name||'Cadastro removido'
 const clientOf=(id:string)=>data.clients.find(p=>p.id===id)
 let y=0

 const text=(t:string,x:number,yy:number,o:{size?:number,bold?:boolean,color?:RGB,align?:'left'|'right'|'center'}={})=>{
  doc.setFont('helvetica',o.bold?'bold':'normal');doc.setFontSize(o.size||10);doc.setTextColor(...(o.color||INK));doc.text(t,x,yy,{align:o.align||'left'})
 }
 const ensure=(space:number)=>{if(y+space>H-18){doc.addPage();y=M+4}}
 const section=(title:string,kicker:string,sub?:string,need=0)=>{
  ensure((sub?34:28)+need)
  doc.setFillColor(...RED);doc.rect(M,y-3.2,1.2,3.6,'F')
  text(kicker.toUpperCase(),M+3,y,{size:7,bold:true,color:MUTED})
  text(title,M,y+7,{size:14,bold:true})
  y+=12
  if(sub){text(sub,M,y,{size:8,color:MUTED});y+=6}
 }
 const tiles=(items:[string,string,string][])=>{
  const gap=4,w=(CW-gap*(items.length-1))/items.length,h=22
  ensure(h+4)
  items.forEach(([label,value,note],i)=>{
   const x=M+i*(w+gap)
   doc.setDrawColor(...LINE);doc.setLineWidth(.25);doc.setFillColor(...WHITE);doc.roundedRect(x,y,w,h,2,2,'FD')
   text(label,x+4,y+6,{size:8,color:MUTED,bold:true})
   text(value,x+4,y+14.5,{size:16,bold:true})
   text(note,x+4,y+19.3,{size:6.5,color:MUTED})
  })
  y+=h+6
 }
 const table=(head:string[],body:(string|number)[][],opts:Record<string,unknown>={})=>{
  autoTable(doc,{head:[head],body,startY:y,margin:{left:M,right:M,bottom:18,top:M+4},theme:'plain',showHead:'everyPage',
   styles:{font:'helvetica',fontSize:8.2,textColor:INK,cellPadding:{top:2,bottom:2,left:2.5,right:2.5},lineColor:LINE,lineWidth:{bottom:.2}},
   headStyles:{fillColor:SHADE,textColor:MUTED,fontStyle:'bold',fontSize:7,lineWidth:{bottom:.2,top:.2}},
   ...opts})
  y=(doc as unknown as {lastAutoTable:{finalY:number}}).lastAutoTable.finalY+9
 }
 // Gráfico de colunas genérico (uma série, eixo a partir de zero).
 const columns=(items:{label:string,value:number|null,highlight?:boolean}[],o:{height:number,max:number,step:number,unit?:string,labels:'all'|'values'|'none',every?:number,band?:[number,number],bandLabel?:string,highlightBg?:boolean})=>{
  ensure(o.height+6)
  const left=M+8,plotW=W-M-left,plotTop=y+6,plotH=o.height-16
  const yy=(v:number)=>plotTop+plotH-(v/o.max)*plotH
  const band=plotW/items.length,bw=Math.min(o.labels==='values'?12:7,band*.62)
  if(o.band){doc.setFillColor(...META);doc.rect(left,yy(o.band[1]),plotW,yy(o.band[0])-yy(o.band[1]),'F');if(o.bandLabel)text(o.bandLabel,W-M-1,yy(o.band[1])-1.2,{size:6.5,color:GOOD_TXT,align:'right'})}
  if(o.highlightBg)items.forEach((it,i)=>{if(it.highlight){doc.setFillColor(...META);doc.rect(left+band*i,plotTop,band,plotH,'F')}})
  for(let v=0;v<=o.max;v+=o.step){
   doc.setDrawColor(...(v?LINE:[194,194,194] as RGB));doc.setLineWidth(v?.15:.3);doc.line(left,yy(v),W-M,yy(v))
   text(String(v),left-2,yy(v)+1,{size:6.5,color:MUTED,align:'right'})
  }
  if(o.unit)text(o.unit,M,plotTop-4,{size:6.5,color:MUTED})
  items.forEach((it,i)=>{
   const cx=left+band*i+band/2
   if(it.value){const r=Math.min(1,bw/2);doc.setFillColor(...BLUE);doc.roundedRect(cx-bw/2,yy(it.value),bw,yy(0)-yy(it.value),r,r,'F');doc.rect(cx-bw/2,yy(0)-r,bw,r,'F')}
   if(o.labels==='values'&&it.value!=null)text(o.unit==='Minutos'?min(it.value):String(it.value),cx,yy(it.value||0)-1.5,{size:6.8,bold:true,align:'center'})
   if(o.labels!=='none'&&(!o.every||i%o.every===0))text(it.label,cx,plotTop+plotH+4.5,{size:6.5,color:MUTED,align:'center'})
  })
  y+=o.height+6
 }
 // Barra de aproveitamento desenhada dentro de uma célula da tabela.
 const meterCell=(h:Cell,pct:number|null)=>{
  if(pct==null)return
  const x=h.cell.x+2.5,w=h.cell.width-15,cy=h.cell.y+h.cell.height/2
  doc.setFillColor(...LINE);doc.roundedRect(x,cy-1.1,w,2.2,1.1,1.1,'F')
  if(pct>0){doc.setFillColor(...meterColor(pct));doc.roundedRect(x,cy-1.1,Math.max(2.2,w*pct/100),2.2,1.1,1.1,'F')}
  text(pct+'%',h.cell.x+h.cell.width-2.5,cy+1.1,{size:7.5,bold:true,align:'right'})
 }

 const header=async(title:string)=>{
  doc.setFillColor(...DARK);doc.rect(0,0,W,30,'F')
  try{const logo=await logoImage(),h=11;doc.addImage(logo.data,'PNG',M,9.5,h*logo.ratio,h,'logo','FAST')}
  catch{text('turno.',M,18,{size:17,bold:true,color:WHITE})}
  text(title,W-M,14,{size:13,bold:true,color:WHITE,align:'right'})
  text(period.kind==='month'?periodLabel(period)+'  ·  '+dateText(period.start)+' a '+dateText(period.end):'Semana de '+dateText(period.start)+' a '+dateText(period.end),W-M,20,{size:9,color:[201,201,205],align:'right'})
 }
 const footer=(label:string)=>{
  const pages=doc.getNumberOfPages()
  for(let i=1;i<=pages;i++){
   doc.setPage(i)
   doc.setDrawColor(...LINE);doc.setLineWidth(.2);doc.line(M,H-12,W-M,H-12)
   text(label,M,H-7.5,{size:7,color:MUTED})
   text('Página '+i+' de '+pages,W-M,H-7.5,{size:7,color:MUTED,align:'right'})
  }
 }
 const generatedBy=()=>{const now=new Date();return 'Gerado por '+author+' em '+now.toLocaleDateString('pt-BR')+' às '+now.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})}
 const nameOf=(id?:string)=>id?team.find(u=>u.id===id)?.name||'Conta removida':'-'

 if(person){await individual(person);return}

 // ===================== PÁGINA 1: RESUMO EXECUTIVO =====================
 await header(periodName(period))
 text(generatedBy(),M,38,{size:8,color:MUTED})
 const active=stats.people.filter(r=>r.count)
 text(plural(active.length,'colaborador ativo','colaboradores ativos')+' · '+plural(stats.lunches.length,'almoço','almoços')+' · '+plural(stats.windows.length,'janela','janelas'),W-M,38,{size:8,color:MUTED,align:'right'})
 y=48

 section('Resumo do período','Visão geral')
 tiles([
  ['Almoços finalizados',''+stats.total,stats.open?stats.open+' em andamento (fora da conta)':'Nenhum em andamento'],
  ['No intervalo',stats.pct+'%',stats.inside+' de '+plural(stats.total,'almoço','almoços')],
  ['Fora do intervalo',''+stats.outside,'Abaixo de 50 ou acima de 60 min'],
  ['Duração média',stats.total?min(stats.avg):'-','Meta: 50 a 60 min'],
 ])
 const wc=stats.windowCounts
 tiles([
  ['Janelas',''+stats.windows.length,'Criadas no período'],
  ['Concluídas',''+wc['Concluída'],stats.windows.length?Math.round(wc['Concluída']/stats.windows.length*100)+'% do total':'-'],
  ['Em aberto',''+(wc['Pendente']+wc['Em andamento']),plural(wc['Pendente'],'pendente','pendentes')+', '+wc['Em andamento']+' em andamento'],
  ['Atrasadas',''+wc['Atrasada'],'Prazo vencido sem conclusão'],
 ])

 // Destaques + pontos de atenção (texto curto gerado a partir dos números)
 if(active.length){
  const best=[...active].sort((a,b)=>b.pct-a.pct||b.count-a.count)[0]
  const worst=[...active].sort((a,b)=>b.outside-a.outside||a.pct-b.pct)[0]
  const longest=stats.done.reduce((a,e)=>duration(e)>duration(a)?e:a,stats.done[0])
  const daysWith=stats.days.filter(d=>d.avg!=null)
  const peakDay=daysWith.reduce((a,d)=>d.avg!>a.avg!?d:a,daysWith[0])
  const items:[string,string,string][]=[
   ['Melhor aproveitamento',best.p.name,best.pct+'% no intervalo ('+best.inside+' de '+best.count+')'],
   ['Mais vezes fora do intervalo',worst.p.name,plural(worst.outside,'vez','vezes')+' · média '+min(worst.avg)],
   ['Almoço mais longo',staffName(longest.person),min(duration(longest))+' em '+shortDate(longest.date)],
   ['Dia com maior média',weekday(peakDay.date)+', '+shortDate(peakDay.date),min(peakDay.avg!)+' em '+plural(peakDay.count,'almoço','almoços')],
  ]
  const low=active.filter(r=>r.pct<50).sort((a,b)=>a.pct-b.pct)
  const long=stats.done.filter(e=>duration(e)>70).length
  const lateCount:Record<string,number>={}
  for(const w of stats.windows)if(windowStatus(w)==='Atrasada')lateCount[w.person]=(lateCount[w.person]||0)+1
  const topLate=Object.entries(lateCount).sort((a,b)=>b[1]-a[1])[0]
  const short=(n:string)=>{const p=n.split(' ');return p.length>1?p[0]+' '+p[p.length-1]:n}
  const names=(list:PersonRow[],n:number)=>list.slice(0,n).map(r=>short(r.p.name)).join(', ')+(list.length>n?' e mais '+(list.length-n):'')
  const notes=[
   stats.pct+'% dos almoços ficaram dentro da meta de 50 a 60 min; a média geral foi de '+min(stats.avg)+'.',
   low.length?plural(low.length,'colaborador','colaboradores')+' com aproveitamento abaixo de 50%: '+names(low,4)+'.':'Nenhum colaborador ficou abaixo de 50% de aproveitamento.',
   long?plural(long,'almoço passou','almoços passaram')+' de 70 minutos no período.':'Nenhum almoço passou de 70 minutos.',
   wc['Atrasada']?plural(wc['Atrasada'],'janela atrasada','janelas atrasadas')+(topLate?'; o cliente com mais atrasos foi '+(clientOf(topLate[0])?.name||'-')+' ('+topLate[1]+').':'.'):'Nenhuma janela atrasada.',
  ]
  ensure(62)
  const bw=(CW-4)/2,bh=11.5
  doc.setFillColor(...SHADE);doc.setDrawColor(...LINE);doc.setLineWidth(.25);doc.roundedRect(M,y,CW,bh*2+7,2,2,'FD')
  text('DESTAQUES',M+4,y+5,{size:6.8,bold:true,color:MUTED})
  items.forEach(([label,value,note],i)=>{
   const x=M+4+(i%2)*(bw+2),yy=y+10.5+Math.floor(i/2)*bh
   text(label,x,yy,{size:7,color:MUTED});text(value,x,yy+4.3,{size:9.5,bold:true});text(note,x+doc.getTextWidth(value)+3,yy+4.3,{size:7.5,color:MUTED})
  })
  y+=bh*2+12
  text('PONTOS DE ATENÇÃO',M,y,{size:6.8,bold:true,color:MUTED});y+=5
  for(const n of notes){
   doc.setFillColor(...RED);doc.circle(M+1.2,y-1.1,.7,'F')
   doc.setFont('helvetica','normal');doc.setFontSize(8.5)
   const lines=doc.splitTextToSize(n,CW-5) as string[]
   text(lines.join('\n'),M+4,y,{size:8.5});y+=lines.length*4+1.6
  }
  y+=4
 }

 // Gráfico da média por dia
 section('Duração média do almoço por dia','Gráfico',undefined,60)
 {
  const peak=Math.max(70,...stats.days.map(d=>d.avg||0)),max=Math.ceil(peak/10)*10
  const week=stats.days.length<=7
  columns(stats.days.map(d=>({label:week?weekday(d.date)+' '+shortDate(d.date):String(+d.date.slice(8)),value:d.avg})),
   {height:56,max,step:max<=80?10:20,unit:'Minutos',labels:week?'values':'all',every:week?1:2,band:[50,60],bandLabel:'Meta 50 a 60 min'})
 }

 // ===================== EQUIPE =====================
 const compact={styles:{font:'helvetica',fontSize:7.6,textColor:INK,cellPadding:{top:1.25,bottom:1.25,left:1.8,right:1.8},lineColor:LINE,lineWidth:{bottom:.15},overflow:'ellipsize'}}
 section('Distribuição da duração dos almoços','Equipe',undefined,52)
 {
  const counts=BUCKETS.map(([label,a,b])=>({label:label+' min',value:stats.done.filter(e=>{const d=duration(e);return d>=a&&d<=b}).length,highlight:a>=50&&b<=60}))
  const peak=Math.max(5,...counts.map(c=>c.value)),step=peak<=10?2:peak<=50?10:peak<=200?25:peak<=500?100:200,max=Math.ceil(peak*1.12/step)*step
  columns(counts,{height:48,max,step,unit:'Almoços',labels:'values',highlightBg:true})
 }
 {
  const ranked=[...active].sort((a,b)=>b.pct-a.pct||b.count-a.count||a.p.name.localeCompare(b.p.name))
  // Até 30 pessoas: ranking completo. Acima disso: 10 melhores e 10 que precisam de atenção (mantém o PDF curto).
  const full=ranked.length<=30
  const parts:[string,PersonRow[],number][]=full?[['Ranking da equipe',ranked,0]]:[['10 melhores aproveitamentos',ranked.slice(0,10),0],['10 que precisam de atenção',ranked.slice(-10),ranked.length-10]]
  for(const [title,rows,offset] of parts){
   section(title,full?'Ranking':'Destaque',full?'Ordenado pelo aproveitamento (% de almoços dentro da meta).':'Ordenado pelo aproveitamento; '+ranked.length+' colaboradores ativos no total.',30)
   table(['#','Colaborador','Função','Almoços','Média','Dentro','Fora','Aproveitamento'],
    rows.map((r,i)=>[offset+i+1,r.p.name,r.p.extra||'-',r.count,min(r.avg),r.inside,r.outside,'']),
    {...compact,columnStyles:{0:{cellWidth:8,textColor:MUTED,halign:'right'},1:{fontStyle:'bold'},2:{textColor:MUTED,fontSize:7,cellWidth:32},3:{halign:'right',cellWidth:15},4:{halign:'right',cellWidth:15},5:{halign:'right',cellWidth:13},6:{halign:'right',cellWidth:11},7:{cellWidth:34}},
     didParseCell:(h:Cell)=>{if(h.section==='body'&&h.column.index===6&&Number(h.cell.raw)>0){h.cell.styles.textColor=BAD_TXT;h.cell.styles.fontStyle='bold'}},
     didDrawCell:(h:Cell)=>{if(h.section==='body'&&h.column.index===7)meterCell(h,rows[h.row.index].pct)}})
  }
  const idle=stats.people.length-active.length
  if(idle){text(plural(idle,'colaborador sem almoço finalizado no período','colaboradores sem almoço finalizado no período')+'.',M,y-4,{size:7.5,color:MUTED});y+=2}
 }

 // ===================== JANELAS =====================
 section('Janelas de atendimento','Atendimento',undefined,40)
 {
  const total=stats.windows.length
  if(total){
   const parts=WINDOW_STATUS.filter(s=>wc[s]>0),barW=CW-(parts.length-1)*.8
   let x=M
   parts.forEach(s=>{const w=barW*wc[s]/total;doc.setFillColor(...STATUS_RGB[s]);doc.roundedRect(x,y,w,7,1,1,'F')
    if(w>12)text(Math.round(wc[s]/total*100)+'%',x+2,y+4.8,{size:7,bold:true,color:s==='Em andamento'?[11,11,11]:WHITE})
    x+=w+.8})
   let lx=M
   WINDOW_STATUS.forEach(s=>{doc.setFillColor(...STATUS_RGB[s]);doc.roundedRect(lx,y+10.2,2.6,2.6,.5,.5,'F');const label=s+': '+wc[s];text(label,lx+4,y+12.6,{size:7.5,color:MUTED});lx+=doc.getTextWidth(label)+11})
   y+=19
   const all=[...new Set(stats.windows.map(w=>w.person))].map(id=>{
    const list=stats.windows.filter(w=>w.person===id),n=(s:WindowStatus)=>list.filter(w=>windowStatus(w)===s).length
    return {name:clientOf(id)?.name||'Cadastro removido',total:list.length,done:n('Concluída'),open:n('Pendente')+n('Em andamento'),late:n('Atrasada')}
   }).sort((a,b)=>b.total-a.total||a.name.localeCompare(b.name))
   const shown=all.slice(0,10),rest=all.slice(10)
   if(rest.length)shown.push({name:'Outros '+rest.length+' clientes',total:rest.reduce((a,c)=>a+c.total,0),done:rest.reduce((a,c)=>a+c.done,0),open:rest.reduce((a,c)=>a+c.open,0),late:rest.reduce((a,c)=>a+c.late,0)})
   table(['Cliente','Janelas','Concluídas','Em aberto','Atrasadas','Conclusão'],
    shown.map(c=>[c.name,c.total,c.done,c.open,c.late,'']),
    {...compact,columnStyles:{0:{fontStyle:'bold'},1:{halign:'right',cellWidth:18},2:{halign:'right',cellWidth:20},3:{halign:'right',cellWidth:20},4:{halign:'right',cellWidth:20},5:{cellWidth:40}},
     didParseCell:(h:Cell)=>{if(h.section==='body'&&h.column.index===4&&Number(h.cell.raw)>0){h.cell.styles.textColor=BAD_TXT;h.cell.styles.fontStyle='bold'}},
     didDrawCell:(h:Cell)=>{if(h.section==='body'&&h.column.index===5){const c=shown[h.row.index];meterCell(h,Math.round(c.done/c.total*100))}}})
   const late=stats.windows.filter(w=>windowStatus(w)==='Atrasada').sort((a,b)=>a.deadline.localeCompare(b.deadline))
   if(late.length){
    const todayMs=new Date().setHours(0,0,0,0)
    ensure(24);text('Janelas atrasadas'+(late.length>10?' (10 mais antigas de '+late.length+')':''),M,y-2,{size:9.5,bold:true});y+=1
    table(['Cliente','Criação','Prazo','Dias de atraso','Status'],
     late.slice(0,10).map(w=>[clientOf(w.person)?.name||'Cadastro removido',dateText(w.date),dateText(w.deadline),Math.round((todayMs-new Date(w.deadline+'T00:00').getTime())/86400000),w.status||'Pendente']),
     {...compact,columnStyles:{0:{fontStyle:'bold'},3:{halign:'right',textColor:BAD_TXT,fontStyle:'bold'}}})
   }
  }else{text('Nenhuma janela criada neste período.',M,y+2,{size:9,color:MUTED});y+=12}
 }

 // Garantia: o resumo nunca passa de 5 páginas.
 while(doc.getNumberOfPages()>5)doc.deletePage(doc.getNumberOfPages())

 footer('Turno.App · '+periodName(period)+' · '+periodLabel(period))
 doc.save('turno-relatorio-'+fileStamp(period)+'.pdf')

 // ===================== RELATÓRIO INDIVIDUAL =====================
 async function individual(p:Person){
  const row=stats.people.find(r=>r.p.id===p.id)
  const list=stats.lunches.filter(e=>e.person===p.id)
  const done=list.filter(e=>e.end&&duration(e)>0)
  const ranked=stats.people.filter(r=>r.count).sort((a,b)=>b.pct-a.pct||b.count-a.count)
  const pos=ranked.findIndex(r=>r.p.id===p.id)
  await header('Relatório individual')
  text(generatedBy(),M,38,{size:8,color:MUTED})
  y=48
  // Nome e função
  doc.setFillColor(...SHADE);doc.setDrawColor(...LINE);doc.setLineWidth(.25);doc.roundedRect(M,y,CW,17,2,2,'FD')
  doc.setFillColor(...(row?.count?meterColor(row.pct):LINE));doc.rect(M,y,1.6,17,'F')
  text(p.name,M+5,y+7.5,{size:15,bold:true})
  text((p.extra||'Sem função cadastrada')+(p.removed?' · cadastro removido':''),M+5,y+13,{size:8.5,color:MUTED})
  if(row?.count&&pos>=0)text((pos+1)+'º de '+ranked.length+' no ranking da equipe',W-M-4,y+10,{size:9,bold:true,align:'right'})
  y+=25
  section('Resumo do período','Visão geral')
  const n=row?.count||0,diff=n?row!.avg-stats.avg:0
  tiles([
   ['Almoços finalizados',''+n,list.length>n?(list.length-n)+' em andamento':'No período'],
   ['No intervalo',n?row!.pct+'%':'-',n?row!.inside+' de '+plural(n,'almoço','almoços'):'Sem almoços'],
   ['Fora do intervalo',''+(row?.outside||0),'Abaixo de 50 ou acima de 60 min'],
   ['Duração média',n?min(row!.avg):'-',n?(Math.abs(diff)<.5?'Igual à média da equipe':min(Math.abs(diff))+(diff>0?' acima':' abaixo')+' da equipe ('+min(stats.avg)+')'):'Meta: 50 a 60 min'],
  ])
  if(n)tiles([
   ['Menor almoço',min(row!.min),'Mais curto do período'],
   ['Maior almoço',min(row!.max),'Mais longo do período'],
   ['Acima de 60 min',''+done.filter(e=>duration(e)>60).length,'Passou do limite'],
   ['Abaixo de 50 min',''+done.filter(e=>duration(e)<50).length,'Voltou antes do mínimo'],
  ])
  // Gráfico: duração de cada dia
  section('Duração do almoço por dia','Gráfico','Cada coluna é a duração do almoço no dia. A faixa verde marca a meta de 50 a 60 minutos.',62)
  {
   const byDay=stats.days.map(d=>{const e=done.find(x=>x.date===d.date);return {date:d.date,value:e?duration(e):null}})
   const peak=Math.max(70,...byDay.map(d=>d.value||0)),max=Math.ceil(peak/10)*10
   const week=byDay.length<=7
   columns(byDay.map(d=>({label:week?weekday(d.date)+' '+shortDate(d.date):String(+d.date.slice(8)),value:d.value})),
    {height:56,max,step:max<=80?10:20,unit:'Minutos',labels:week?'values':'all',every:week?1:2,band:[50,60],bandLabel:'Meta 50 a 60 min'})
  }
  // Lista de almoços
  section('Todos os almoços do período','Registros',undefined,24)
  if(list.length)table(['Data','Rota','Início','Fim','Duração','Diferença da meta','Status','Registrado por'],
   list.map(e=>{const d=e.end?duration(e):null;return [weekday(e.date)+' '+dateText(e.date),e.code,e.start,e.end||'-',d==null?'-':d+' min',d==null?'-':d<50?(d-50)+' min':d>60?'+'+(d-60)+' min':'dentro',state(e),nameOf(e.updatedBy||e.createdBy)]}),
   {columnStyles:{4:{halign:'right'},5:{halign:'right'}},
    didParseCell:(h:Cell)=>{if(h.section!=='body')return;const e=list[h.row.index],d=e.end?duration(e):null
     if(h.column.index===6)h.cell.styles.textColor=d==null?MUTED:d>=50&&d<=60?GOOD_TXT:BAD_TXT
     if(h.column.index===5&&d!=null&&(d<50||d>60)){h.cell.styles.textColor=BAD_TXT;h.cell.styles.fontStyle='bold'}}})
  else{text('Nenhum almoço registrado neste período.',M,y+2,{size:9,color:MUTED});y+=12}
  footer('Turno.App · Relatório individual · '+p.name+' · '+periodLabel(period))
  const slug=p.name.normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')
  doc.save('turno-'+slug+'-'+fileStamp(period)+'.pdf')
 }
}
