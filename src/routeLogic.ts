import type {Meta} from './model'

// Relatório Tempo De Rota: as 34 colunas da planilha (A até AH).
export type FieldType='text'|'number'|'date'|'datetime'|'time'
export type Field={key:keyof RouteData,col:string,label:string,type:FieldType,group:string,required?:boolean,hint?:string}
export const FIELDS:Field[]=[
 {key:'diretoria',col:'A',label:'Diretoria',type:'text',group:'Identificação'},
 {key:'operacao',col:'B',label:'Operação',type:'text',group:'Identificação'},
 {key:'unidade',col:'C',label:'Unidade',type:'text',group:'Identificação'},
 {key:'sessao',col:'D',label:'Sessão',type:'text',group:'Identificação'},
 {key:'dataSessao',col:'E',label:'Data da sessão',type:'date',group:'Identificação',required:true},
 {key:'transporte',col:'F',label:'Nº transporte',type:'text',group:'Identificação',required:true},
 {key:'idRota',col:'G',label:'ID da rota',type:'text',group:'Identificação'},
 {key:'frota',col:'H',label:'Frota',type:'text',group:'Frota e carga'},
 {key:'qtd1',col:'I',label:'Qtd. 1',type:'number',group:'Frota e carga'},
 {key:'qtd2',col:'J',label:'Qtd. 2',type:'number',group:'Frota e carga'},
 {key:'qtd3',col:'K',label:'Qtd. 3',type:'number',group:'Frota e carga'},
 {key:'cubos',col:'L',label:'Cubos',type:'number',group:'Frota e carga'},
 {key:'kg',col:'M',label:'KG',type:'number',group:'Frota e carga'},
 {key:'capacidade',col:'N',label:'Capacidade',type:'number',group:'Frota e carga'},
 {key:'ocupacao',col:'O',label:'Ocupação',type:'text',group:'Frota e carga',hint:'Ex.: 85%'},
 {key:'prioridade',col:'P',label:'Prioridade',type:'text',group:'Frota e carga'},
 {key:'distancia',col:'Q',label:'Distância',type:'number',group:'Rota',hint:'km'},
 {key:'motorista',col:'R',label:'Motorista',type:'text',group:'Equipe'},
 {key:'auxiliar',col:'S',label:'Auxiliar',type:'text',group:'Equipe'},
 {key:'terceiro',col:'T',label:'Terceiro',type:'text',group:'Equipe'},
 {key:'descricao',col:'U',label:'Descrição',type:'text',group:'Rota'},
 {key:'tipoFrota',col:'V',label:'Tipo da frota',type:'text',group:'Frota e carga'},
 {key:'caixasFisicas',col:'W',label:'Caixas físicas',type:'number',group:'Frota e carga'},
 {key:'caixasUnitarias',col:'X',label:'Caixas unitárias',type:'number',group:'Frota e carga'},
 {key:'origem',col:'Y',label:'Origem',type:'text',group:'Rota'},
 {key:'destino',col:'Z',label:'Destino',type:'text',group:'Rota'},
 {key:'tipoTransporte',col:'AA',label:'Tipo de transporte',type:'text',group:'Rota'},
 {key:'criacaoTransporte',col:'AB',label:'Criação do transporte',type:'datetime',group:'Rota'},
 {key:'tempoRota',col:'AC',label:'Tempo de rota (planejado)',type:'time',group:'Horários',hint:'Duração prevista'},
 {key:'horario',col:'AD',label:'Horário programado',type:'time',group:'Horários'},
 {key:'cidade',col:'AE',label:'Cidade',type:'text',group:'Rota'},
 {key:'horaChegada',col:'AF',label:'Hora de chegada',type:'time',group:'Horários',hint:'Deixe vazio enquanto não chegar'},
 {key:'horaSaida',col:'AG',label:'Hora de saída',type:'time',group:'Horários'},
]
export const GROUPS=['Identificação','Frota e carga','Equipe','Rota','Horários']

export type RouteData={diretoria:string,operacao:string,unidade:string,sessao:string,dataSessao:string,transporte:string,idRota:string,frota:string,qtd1:string,qtd2:string,qtd3:string,cubos:string,kg:string,capacidade:string,ocupacao:string,prioridade:string,distancia:string,motorista:string,auxiliar:string,terceiro:string,descricao:string,tipoFrota:string,caixasFisicas:string,caixasUnitarias:string,origem:string,destino:string,tipoTransporte:string,criacaoTransporte:string,tempoRota:string,horario:string,cidade:string,horaChegada:string,horaSaida:string}
export type Route=Meta&RouteData&{id:string}

// "hh:mm" ou "hh:mm:ss" → segundos (vazio conta como 0, igual ao Excel).
export function seconds(t?:string){
 if(!t)return 0
 const [h=0,m=0,s=0]=t.split(':').map(Number)
 return h*3600+m*60+s
}
export function hms(total:number){
 const t=Math.round(Math.abs(total))
 return [Math.floor(t/3600),Math.floor(t%3600/60),t%60].map(n=>String(n).padStart(2,'0')).join(':')
}

export type ResultKind='waiting'|'late'|'early'|'exact'
// Coluna AH (Resultado), mesma lógica da fórmula:
// =SE(AF2="";"Aguardando chegada";SE((AF2-AG2-AC2)>0;"Fora do planejado: "&TEXTO(AF2-AG2-AC2;"hh:mm:ss");
//   SE((AF2-AG2-AC2)<0;"Antecipado: "&TEXTO(ABS(AF2-AG2-AC2);"hh:mm:ss");"No prazo exato")))
// Diferença do Excel: se a chegada for menor que a saída, entende que chegou no dia seguinte (passou da meia-noite).
export function routeResult(r:Pick<RouteData,'horaChegada'|'horaSaida'|'tempoRota'>):{kind:ResultKind,text:string,diff:number|null}{
 if(!r.horaChegada)return {kind:'waiting',text:'Aguardando chegada',diff:null}
 let travel=seconds(r.horaChegada)-seconds(r.horaSaida)
 if(r.horaSaida&&travel<0)travel+=24*3600
 const diff=travel-seconds(r.tempoRota)
 if(diff>0)return {kind:'late',text:'Fora do planejado: '+hms(diff),diff}
 if(diff<0)return {kind:'early',text:'Antecipado: '+hms(diff),diff}
 return {kind:'exact',text:'No prazo exato',diff}
}
export const RESULT_LABEL:Record<ResultKind,string>={waiting:'Aguardando chegada',late:'Fora do planejado',early:'Antecipado',exact:'No prazo exato'}

export const emptyRoute=():RouteData=>Object.fromEntries(FIELDS.map(f=>[f.key,''])) as RouteData
