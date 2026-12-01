import {FIELDS,emptyRoute,type RouteData} from './routeLogic'

// Lê o texto copiado do Excel/Google Sheets (colunas separadas por TAB, linhas por quebra de linha).
// Células com quebra de linha ou TAB vêm entre aspas — tratamos isso também.
export function parseTable(text:string):string[][]{
 const rows:string[][]=[];let row:string[]=[],cell='',quoted=false
 const src=text.replace(/\r\n?/g,'\n')
 for(let i=0;i<src.length;i++){
  const c=src[i]
  if(quoted){
   if(c==='"'){if(src[i+1]==='"'){cell+='"';i++}else quoted=false}
   else cell+=c
  }else if(c==='"'&&cell==='')quoted=true
  else if(c==='\t'){row.push(cell);cell=''}
  else if(c==='\n'){row.push(cell);rows.push(row);row=[];cell=''}
  else cell+=c
 }
 if(cell!==''||row.length){row.push(cell);rows.push(row)}
 // Se não houver TAB em nenhuma linha, tenta ";" (CSV do Excel em português).
 if(rows.every(r=>r.length===1)&&rows.some(r=>r[0].includes(';')))return rows.map(r=>r[0].split(';'))
 return rows.map(r=>r.map(c=>c.trim())).filter(r=>r.some(c=>c!==''))
}

const key=(s:string)=>s.normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'')

// Nomes aceitos no cabeçalho para cada campo (sem acento, sem espaço). Prefixos terminam com "*".
const ALIASES:Partial<Record<keyof RouteData,string[]>>={
 diretoria:['diretoria'],operacao:['operacao'],unidade:['unidade'],sessao:['sessao'],
 dataSessao:['datadasessao','datasessao','dtsessao','data'],
 transporte:['ntransporte','notransporte','numerotransporte','ndotransporte','transporte','ntransp*','numtransp*'],
 idRota:['iddarota','idrota','id','rota'],frota:['frota'],
 cubos:['cubos','cubagem','cubo'],kg:['kg','peso','pesokg'],capacidade:['capacidade','capac*'],ocupacao:['ocupacao','ocup*'],
 prioridade:['prioridade','priori*'],distancia:['distancia','distan*','km'],
 motorista:['motorista'],auxiliar:['auxiliar'],terceiro:['terceiro','terce*'],descricao:['descricao','descr*'],
 tipoFrota:['tipodafrota','tipofrota'],caixasFisicas:['caixasfisicas','caixasfis*'],caixasUnitarias:['caixasunitarias','caixasuni*'],
 origem:['origem'],destino:['destino'],tipoTransporte:['tipodetransporte','tipotransporte','tipodetrans*'],
 criacaoTransporte:['criacaotransporte','criacaodotransporte','criacao*'],tempoRota:['tempoderota','temporota','tempo*'],
 horario:['horario*'],cidade:['cidade'],horaChegada:['horadechegada','horachegada','chegada','horadec*'],
 horaSaida:['horadesaida','horasaida','saida','horades*'],
}
const IGNORE=['resultado']
const QTD_PREFIX='qt'

function fieldForHeader(h:string,taken:Set<string>):keyof RouteData|null{
 const k=key(h)
 if(!k||IGNORE.includes(k))return null
 const free=(f:keyof RouteData)=>!taken.has(f)
 for(const [f,list] of Object.entries(ALIASES) as [keyof RouteData,string[]][])if(free(f)&&list.some(a=>!a.endsWith('*')&&a===k))return f
 for(const [f,list] of Object.entries(ALIASES) as [keyof RouteData,string[]][])if(free(f)&&list.some(a=>a.endsWith('*')&&k.startsWith(a.slice(0,-1))))return f
 if(k.startsWith(QTD_PREFIX))return (['qtd1','qtd2','qtd3'] as const).find(free)||null
 return null
}

// ---- Conversão de valores (formato brasileiro do Excel → formato do site) ----
const pad=(n:number)=>String(n).padStart(2,'0')
function toDate(v:string){
 let m=v.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/)
 if(m){const y=m[3].length===2?'20'+m[3]:m[3];return y+'-'+pad(+m[2])+'-'+pad(+m[1])}
 m=v.match(/^(\d{4})-(\d{2})-(\d{2})/)
 if(m)return m[1]+'-'+m[2]+'-'+m[3]
 const n=Number(v.replace(',','.'))
 if(n>20000&&n<80000){const d=new Date(Date.UTC(1899,11,30)+Math.floor(n)*86400000);return d.toISOString().slice(0,10)} // número de série do Excel
 return ''
}
function toTime(v:string,allowLong=false){
 const m=v.match(/(\d{1,3}):(\d{2})(?::(\d{2}))?(?!.*\d{1,2}:\d{2})/) // último hh:mm(:ss) do texto
 if(m){const h=+m[1];if(!allowLong&&h>23)return '';return pad(h)+':'+m[2]+':'+(m[3]||'00')}
 const n=Number(v.replace(',','.'))
 if(v&&!isNaN(n)&&n>=0&&n<(allowLong?10:1)){const s=Math.round(n*86400);return pad(Math.floor(s/3600))+':'+pad(Math.floor(s%3600/60))+':'+pad(s%60)} // fração de dia do Excel
 return ''
}
function toNumber(v:string){
 const s=v.replace(/\s|kg|km|%/gi,'')
 if(!s)return ''
 const normalized=/,\d{1,3}$/.test(s)||(s.includes(',')&&!s.includes('.'))?s.replace(/\./g,'').replace(',','.'):s.replace(/,/g,'')
 return isNaN(Number(normalized))?v:normalized
}
export function convert(field:keyof RouteData,raw:string){
 const v=raw.trim()
 if(!v)return ''
 const f=FIELDS.find(x=>x.key===field)!
 if(f.type==='date')return toDate(v)
 if(f.type==='time')return toTime(v,field==='tempoRota')
 if(f.type==='datetime'){const d=toDate(v),t=toTime(v);return d?d+'T'+(t||'00:00:00').slice(0,5):''}
 if(f.type==='number')return toNumber(v)
 return v
}

export type ImportPlan={
 rows:RouteData[],          // linhas reconhecidas, já convertidas
 mapping:{col:number,header:string,field:keyof RouteData|null}[],
 hasHeader:boolean,
 skipped:number,            // linhas sem Nº transporte ou sem data
 warnings:string[],
}

// Decide o que é cada coluna (pelo cabeçalho ou pela posição A…AG) e converte as linhas.
export function planImport(text:string,fallbackDate:string):ImportPlan{
 const table=parseTable(text)
 const warnings:string[]=[]
 if(!table.length)return {rows:[],mapping:[],hasHeader:false,skipped:0,warnings:['Nada para importar. Copie as linhas da planilha e cole aqui.']}
 if(table.every(r=>r.length<3))return {rows:[],mapping:[],hasHeader:false,skipped:0,warnings:['Isso não parece uma tabela copiada da planilha. No Excel, selecione as células (com o cabeçalho) e copie com Ctrl+C.']}
 const taken=new Set<string>()
 const guess=table[0].map(h=>{const f=fieldForHeader(h,taken);if(f)taken.add(f);return f})
 const hasHeader=guess.filter(Boolean).length>=4
 let mapping:ImportPlan['mapping']
 if(hasHeader)mapping=table[0].map((header,col)=>({col,header,field:guess[col]}))
 else{
  mapping=table[0].map((_,col)=>({col,header:'Coluna '+colName(col),field:FIELDS[col]?.key||null}))
  if(table[0].length<FIELDS.length-1)warnings.push('Sem cabeçalho e com só '+table[0].length+' colunas: as colunas foram lidas pela posição (A, B, C…). Se o resultado não bater, copie também a linha do cabeçalho.')
 }
 const body=hasHeader?table.slice(1):table
 let skipped=0
 const rows:RouteData[]=[]
 for(const line of body){
  const r=emptyRoute()
  for(const m of mapping)if(m.field)r[m.field]=convert(m.field,line[m.col]||'')
  if(!r.dataSessao&&fallbackDate)r.dataSessao=fallbackDate
  if(!r.transporte){skipped++;continue}
  rows.push(r)
 }
 if(!mapping.some(m=>m.field==='transporte'))warnings.push('Não encontrei a coluna "Nº transporte". Copie também a linha do cabeçalho.')
 if(!mapping.some(m=>m.field==='dataSessao'))warnings.push('Não encontrei a coluna "Data da sessão"; usei a data selecionada ('+fallbackDate.split('-').reverse().join('/')+').')
 const ignored=mapping.filter(m=>!m.field&&key(m.header)&&!IGNORE.includes(key(m.header))).map(m=>'"'+m.header+'"')
 if(ignored.length)warnings.push('Colunas ignoradas (não reconhecidas): '+ignored.join(', ')+'.')
 return {rows,mapping,hasHeader,skipped,warnings}
}
export const colName=(i:number)=>i<26?String.fromCharCode(65+i):String.fromCharCode(64+Math.floor(i/26))+String.fromCharCode(65+i%26)
