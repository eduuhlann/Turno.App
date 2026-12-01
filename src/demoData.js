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
 return {staff,clients,lunch,windows}
}

const GROUPS=['staff','clients','lunch','windows']
export function withoutDemo(data){
 return Object.fromEntries(GROUPS.map(k=>[k,data[k].filter(r=>!isDemo(r.id)&&!isDemo(r.person))]))
}
export function withDemo(data,today=new Date()){
 const base=withoutDemo(data),demo=buildDemo(today)
 return Object.fromEntries(GROUPS.map(k=>[k,[...demo[k],...base[k]]]))
}
export const hasDemo=data=>data.staff.some(r=>isDemo(r.id))
