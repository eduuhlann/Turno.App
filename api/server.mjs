// Função de servidor da Vercel: recebe todas as chamadas /api/* (veja vercel.json)
// e usa o mesmo código de login e dados do "npm run dev", guardando tudo no Redis (Upstash).
import {dataApi} from '../server/storage.mjs'
import {authApi,sessionUser} from '../server/auth.mjs'
import {redisStore,redisConfigured} from '../server/redisStore.mjs'

const json=(value,status)=>Response.json(value,{status,headers:{'cache-control':'no-store'}})

async function handle(request){
 // Reconstrói o endereço público original (o vercel.json manda o caminho em ?route=).
 const incoming=new URL(request.url)
 const route=incoming.searchParams.get('route')
 incoming.searchParams.delete('route')
 const host=request.headers.get('x-forwarded-host')||request.headers.get('host')||incoming.host
 const proto=(request.headers.get('x-forwarded-proto')||'https').split(',')[0]
 const url=new URL((route!==null?'/api/'+route:incoming.pathname)+incoming.search,proto+'://'+host)
 if(!redisConfigured())return json({error:'O banco de dados ainda não foi conectado na Vercel. Crie um banco "Upstash for Redis" em Storage e conecte ao projeto.'},503)
 const body=request.method==='GET'||request.method==='HEAD'?undefined:await request.arrayBuffer()
 const req=new Request(url,{method:request.method,headers:request.headers,body})
 const store=redisStore()
 try{
  if(url.pathname.startsWith('/api/auth/'))return await authApi(req,store)
  if(url.pathname==='/api/data'){
   const user=await sessionUser(req,store)
   if(!user)return json({error:'Faça login para continuar.'},401)
   return await dataApi(req,store,async()=>null,user)
  }
  return json({error:'Endereço não encontrado.'},404)
 }catch(error){
  console.error(error)
  return json({error:'Erro no servidor. Tente novamente em instantes.'},500)
 }
}

export const GET=handle,POST=handle,PUT=handle,DELETE=handle
