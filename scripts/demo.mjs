// Dados fictícios para testar relatórios (o mesmo que o botão "Gerar dados fictícios" do site).
//   npm run demo          → cria/recria 30 colaboradores, 10 clientes, almoços e janelas (mês anterior + mês atual)
//   npm run demo:remover  → apaga só os dados fictícios (ids que começam com "demo-")
// Os seus dados reais não são alterados.
import fs from 'node:fs'
import {dataApi} from '../server/storage.mjs'
import {localStore} from '../server/localStore.mjs'
import {withDemo,withoutDemo,isDemo} from '../src/demoData.js'

const remove=process.argv.includes('remover')
const request=(method,body)=>new Request('http://localhost/api/data',{method,headers:{'content-type':'application/json'},body:body&&JSON.stringify(body)})
const users=fs.existsSync('dados/usuarios.json')?JSON.parse(fs.readFileSync('dados/usuarios.json','utf8')).users:[]
const author=users[0]||null
const legacy=async()=>null

const current=await (await dataApi(request('GET'),localStore,legacy)).json()
const data=remove?withoutDemo(current.data):withDemo(current.data)
const kept=Object.fromEntries(Object.entries(withoutDemo(current.data)).map(([k,v])=>[k,v.length]))
const res=await dataApi(request('PUT',{rev:current.rev,data}),localStore,legacy,author)
if(!res.ok){console.error('Não foi possível gravar (código '+res.status+'). Tente de novo.');process.exit(1)}
const count=k=>data[k].filter(r=>isDemo(r.id)).length
console.log(remove
 ?'Dados fictícios removidos. Seus dados reais continuam: '+JSON.stringify(kept)
 :'Pronto! Criados '+count('staff')+' colaboradores, '+count('clients')+' clientes, '+count('lunch')+' almoços e '+count('windows')+' janelas.\nSeus dados reais foram mantidos: '+JSON.stringify(kept)+'\nPara apagar só os fictícios: npm run demo:remover')
