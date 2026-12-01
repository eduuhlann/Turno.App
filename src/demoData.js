// Gerador de dados fictícios para demonstração (usado pelo botão do site e pelo "npm run demo").
// Tudo o que ele cria tem id começando com "demo-", então dá para remover sem tocar nos dados reais.

export const isDemo=id=>typeof id==='string'&&id.startsWith('demo-')

const NAMES=['Ana Beatriz Costa','Bruno Henrique Alves','Camila Ferreira','Diego Martins','Eduarda Ribeiro','Felipe Santana','Gabriela Moura','Henrique Barbosa','Isabela Nunes','João Pedro Lima','Karina Duarte','Lucas Carvalho','Mariana Teixeira','Nicolas Prado','Olívia Mendes','Paulo Roberto Dias','Rafaela Gomes','Rodrigo Azevedo','Sabrina Lopes','Thiago Correia','Úrsula Campos','Vinícius Rocha','Wesley Pinto','Yasmin Cardoso','Leonardo Batista','Patrícia Vieira','Matheus Freitas','Larissa Monteiro','Gustavo Araújo','Fernanda Siqueira']
const ROLES=['Motorista','Ajudante','Conferente','Separador','Operador de empilhadeira','Auxiliar de logística']
// Perfil de cada pessoa: média e variação da duração do almoço (min).
const PROFILES=[[55,3],[56,5],[58,6],[62,7],[50,5],[54,4]]
const CLIENTS=[['Mercado Bom Preço','MBP01'],['Padaria Pão Dourado','PPD02'],['Farmácia Saúde Já','FSJ03'],['Atacadão Central','ATC04'],['Hortifruti Verde Vale','HVV05'],['Restaurante Sabor Caseiro','RSC06'],['Distribuidora Norte','DNT07'],['Loja Casa & Cia','LCC08'],['Açougue Boi Nobre','ABN09'],['Conveniência 24h Rota','CVR10']]

const pad=n=>String(n).padStart(2,'0')
const hm=m=>pad(Math.floor(m/60))+':'+pad(m%60)
const iso=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())

// Cria colaboradores, clientes, almoços e janelas do 1º dia do mês anterior até hoje.
export function buildDemo(today=new Date()){
 let seed=20261130
 const rnd=()=>(seed=(seed*48271)%2147483647)/2147483647
 const pick=list=>list[Math.floor(rnd()*list.length)]
 const normal=(mean,sd)=>{const u=1-rnd(),v=rnd();return mean+sd*Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v)}
 const staff=NAMES.map((name,i)=>({id:'demo-s'+pad(i+1),name,code:'',extra:ROLES[i%ROLES.length]}))
 const profile=Object.fromEntries(staff.map((s,i)=>[s.id,PROFILES[(i*7)%PROFILES.length]]))
 const clients=CLIENTS.map(([name,code],i)=>({id:'demo-c'+pad(i+1),name,code,extra:'',phones:['(11) 9'+(4000+i*137)+'-'+(1000+i*311)]}))
 const lunch=[],windows=[]
 const end=iso(today)
 for(let d=new Date(today.getFullYear(),today.getMonth()-1,1);iso(d)<=end;d.setDate(d.getDate()+1)){
  const dow=d.getDay();if(dow===0||dow===6)continue
  const date=iso(d),isToday=date===end
  staff.forEach((s,i)=>{
   if(rnd()<.07)return // falta / folga
   const [mean,sd]=profile[s.id]
   const begin=11*60+(i%4)*30+Math.floor(rnd()*20)
   const dur=Math.max(30,Math.min(95,Math.round(normal(mean,sd))))
   const open=isToday&&i%9===0
   lunch.push({id:'demo-l'+date.replace(/-/g,'')+'-'+pad(i+1),person:s.id,code:'R'+(100+((i*13+d.getDate())%60)),date,start:hm(begin),end:open?'':hm(begin+dur),deadline:'',status:''})
  })
  const n=1+Math.floor(rnd()*3) // 1 a 3 janelas por dia útil
  for(let k=0;k<n;k++){
   const c=pick(clients),deadline=new Date(d);deadline.setDate(deadline.getDate()+Math.floor(rnd()*5))
   const past=iso(deadline)<end
   const status=past?(rnd()<.86?'Concluída':pick(['Pendente','Em andamento'])):pick(['Pendente','Pendente','Em andamento','Concluída'])
   const s1=7*60+Math.floor(rnd()*6)*30,periods=[{start:hm(s1),end:hm(s1+60+Math.floor(rnd()*3)*30)}]
   if(rnd()<.3)periods.push({start:hm(s1+240),end:hm(s1+300)})
   windows.push({id:'demo-w'+date.replace(/-/g,'')+'-'+k,person:c.id,code:c.code,date,deadline:iso(deadline),start:periods[0].start,end:periods[0].end,status,periods})
  }
 }
 // Relatório Tempo De Rota: 6 a 9 transportes por dia útil, do mês anterior até hoje
 const routes=[],drivers=staff.filter((_,i)=>i%6===0||i%6===4),helpers=staff.filter((_,i)=>i%6===1)
 const CITIES=['São Paulo','Guarulhos','Osasco','Barueri','Santo André','São Bernardo do Campo','Diadema','Mogi das Cruzes','Jundiaí','Campinas']
 const FLEET=[['Truck','VUC'],['Toco','Truck'],['Carreta','Carreta'],['Van','Utilitário'],['3/4','VUC']]
 let seq=0
 for(let d=new Date(today.getFullYear(),today.getMonth()-1,1);iso(d)<=end;d.setDate(d.getDate()+1)){
  const dow=d.getDay();if(dow===0||dow===6)continue
  const date=iso(d),isToday=date===end,n=6+Math.floor(rnd()*4)
  for(let k=0;k<n;k++){
   seq++
   const [frota,tipo]=pick(FLEET),cap=frota==='Carreta'?28000:frota==='Truck'?14000:frota==='Toco'?8000:frota==='Van'?1500:4000
   const kg=Math.round(cap*(.45+rnd()*.5)),dist=20+Math.floor(rnd()*140)
   const plan=Math.round((dist/38)*60+20+rnd()*25) // minutos planejados
   const out=5*60+Math.floor(rnd()*14)*30+Math.floor(rnd()*20)
   const drift=Math.round(normal(plan>120?6:2,plan>120?18:9)) // atraso(+)/adiantamento(−) em minutos
   const arrived=!(isToday&&k>=n-3)
   const sec=()=>pad(Math.floor(rnd()*60))
   const c=pick(clients),city=pick(CITIES)
   routes.push({id:'demo-r'+date.replace(/-/g,'')+'-'+pad(k+1),
    diretoria:'Diretoria Sudeste',operacao:'Distribuição',unidade:'CD Guarulhos',sessao:'S'+(1+(k%3)),dataSessao:date,
    transporte:String(700000+seq*37),idRota:'RT-'+date.slice(5).replace('-','')+'-'+pad(k+1),frota,
    qtd1:String(5+Math.floor(rnd()*30)),qtd2:String(1+Math.floor(rnd()*12)),qtd3:String(Math.floor(rnd()*6)),
    cubos:(kg/310).toFixed(1),kg:String(kg),capacidade:String(cap),ocupacao:Math.round(kg/cap*100)+'%',
    prioridade:pick(['Alta','Normal','Normal','Baixa']),distancia:String(dist),
    motorista:pick(drivers).name,auxiliar:rnd()<.7?pick(helpers).name:'',terceiro:rnd()<.15?'Transportadora Rota Sul':'',
    descricao:'Entrega '+c.name,tipoFrota:tipo,caixasFisicas:String(20+Math.floor(rnd()*180)),caixasUnitarias:String(100+Math.floor(rnd()*900)),
    origem:'CD Guarulhos',destino:c.name,tipoTransporte:pick(['Entrega','Entrega','Transferência','Coleta']),
    criacaoTransporte:date+'T'+hm(out-60-Math.floor(rnd()*90)),
    tempoRota:hm(plan)+':00',horario:hm(out-10),cidade:city,
    horaSaida:hm(out)+':'+sec(),horaChegada:arrived?hm((out+plan+drift+1440)%1440)+':'+sec():''})
  }
 }
 return {staff,clients,lunch,windows,routes}
}

const GROUPS=['staff','clients','lunch','windows','routes']
export function withoutDemo(data){
 return Object.fromEntries(GROUPS.map(k=>[k,(data[k]||[]).filter(r=>!isDemo(r.id)&&!isDemo(r.person))]))
}
export function withDemo(data,today=new Date()){
 const base=withoutDemo(data),demo=buildDemo(today)
 return Object.fromEntries(GROUPS.map(k=>[k,[...demo[k],...base[k]]]))
}
export const hasDemo=data=>data.staff.some(r=>isDemo(r.id))
