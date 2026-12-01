import {useState,useLayoutEffect,useRef} from 'react'
import {weekday,shortDate,WINDOW_STATUS,type DayRow,type WindowStatus} from './stats'

function useWidth(){
 const ref=useRef<HTMLDivElement>(null),[width,setWidth]=useState(0)
 useLayoutEffect(()=>{
  const el=ref.current;if(!el)return
  const ro=new ResizeObserver(()=>setWidth(el.clientWidth));ro.observe(el);setWidth(el.clientWidth)
  return()=>ro.disconnect()
 },[])
 return [ref,width] as const
}

// Coluna com topo arredondado (4px) e base reta.
const column=(x:number,y:number,w:number,h:number)=>{const r=Math.min(4,h,w/2);return `M${x},${y+h}V${y+r}Q${x},${y} ${x+r},${y}H${x+w-r}Q${x+w},${y} ${x+w},${y+r}V${y+h}Z`}

// Duração média do almoço por dia, com a faixa da meta (50–60 min) ao fundo.
export function DailyChart({days}:{days:DayRow[]}){
 const [ref,width]=useWidth()
 const [hover,setHover]=useState<number|null>(null)
 const H=230,top=14,bottom=26,left=34,right=8
 const plotW=Math.max(0,width-left-right),plotH=H-top-bottom
 const peak=Math.max(70,...days.map(d=>d.avg||0))
 const max=Math.ceil(peak/10)*10
 const step=max<=80?10:20
 const y=(v:number)=>top+plotH-(v/max)*plotH
 const band=days.length?plotW/days.length:0,barW=Math.min(24,Math.max(3,band*.62))
 const every=Math.max(1,Math.ceil(34/Math.max(band,1)))
 const week=days.length<=7
 const ticks:number[]=[];for(let v=0;v<=max;v+=step)ticks.push(v)
 const d=hover!=null?days[hover]:null
 return <div className="chart" ref={ref}>
  {width>0&&<svg width={width} height={H} role="img" aria-label="Duração média do almoço por dia">
   {ticks.map(v=><g key={v}><line x1={left} x2={width-right} y1={y(v)} y2={y(v)} className={v?'grid':'axis'}/><text x={left-8} y={y(v)} className="tick" textAnchor="end" dominantBaseline="middle">{v}</text></g>)}
   <rect x={left} width={plotW} y={y(60)} height={y(50)-y(60)} className="metaband"/>
   <text x={width-right-6} y={y(60)-5} className="metalabel" textAnchor="end">Meta 50–60 min</text>
   {days.map((day,i)=>{
    const cx=left+band*i+band/2
    const showLabel=week||i%every===0
    return <g key={day.date}>
     {day.avg!=null&&<path d={column(cx-barW/2,y(day.avg),barW,y(0)-y(day.avg))} className={'bar'+(hover===i?' on':'')}/>}
     {day.avg==null&&<circle cx={cx} cy={y(0)} r={1.6} className="nodata"/>}
     {showLabel&&<text x={cx} y={H-8} className="tick" textAnchor="middle">{week?weekday(day.date)+' '+day.date.slice(8):String(+day.date.slice(8))}</text>}
     <rect x={left+band*i} y={top} width={band} height={plotH} fill="transparent" tabIndex={day.count?0:-1}
      aria-label={shortDate(day.date)+': '+(day.avg!=null?Math.round(day.avg)+' minutos em média, '+day.count+' almoços':'sem almoços')}
      onPointerEnter={()=>setHover(i)} onPointerLeave={()=>setHover(null)} onFocus={()=>setHover(i)} onBlur={()=>setHover(null)}/>
    </g>
   })}
  </svg>}
  {d&&<div className="charttip" style={{left:Math.min(Math.max(left+band*(hover!)+band/2,70),width-70),top:d.avg!=null?y(d.avg)-10:y(0)-10}}>
   <b>{d.avg!=null?Math.round(d.avg)+' min':'Sem almoços'}</b>
   <span>{weekday(d.date)}, {shortDate(d.date)}{d.count?' · '+d.count+(d.count===1?' almoço':' almoços'):''}</span>
   {d.count>0&&<span>{d.inside} no intervalo · {d.count-d.inside} fora</span>}
  </div>}
 </div>
}

// Barra segmentada: janelas por status. Status tem cor fixa + nome + número.
export const STATUS_CLASS:Record<WindowStatus,string>={'Concluída':'st-good','Em andamento':'st-warn','Pendente':'st-neutral','Atrasada':'st-bad'}
export function StatusBar({counts}:{counts:Record<WindowStatus,number>}){
 const [ref,width]=useWidth()
 const total=WINDOW_STATUS.reduce((a,s)=>a+counts[s],0)
 const parts=WINDOW_STATUS.filter(s=>counts[s]>0)
 const gaps=Math.max(0,parts.length-1)*2
 return <div className="statusbar">
  <div className="segbar" ref={ref} role="img" aria-label={WINDOW_STATUS.map(s=>s+': '+counts[s]).join(', ')}>
   {total?parts.map(s=>{const w=(width-gaps)*counts[s]/total
    return <span key={s} className={STATUS_CLASS[s]} style={{width:w}} title={s+': '+counts[s]+' ('+Math.round(counts[s]/total*100)+'%)'}>{w>=34?Math.round(counts[s]/total*100)+'%':''}</span>}):<span className="empty-seg">Nenhuma janela no período</span>}
  </div>
  <div className="legend">{WINDOW_STATUS.map(s=><span key={s}><i className={STATUS_CLASS[s]}/>{s}<b>{counts[s]}</b></span>)}</div>
 </div>
}
