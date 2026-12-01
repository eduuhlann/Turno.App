// Armazenamento no Redis da Upstash (usado quando o site roda na Vercel).
// Conecte um banco "Upstash for Redis" ao projeto na Vercel: as variáveis de ambiente
// KV_REST_API_URL/KV_REST_API_TOKEN (ou UPSTASH_REDIS_REST_URL/UPSTASH_REDIS_REST_TOKEN) são criadas sozinhas.
//
// O que fica guardado:
// - dados/indice.json e dados/usuarios.json: JSON completo + uma "etag" para evitar gravações simultâneas;
// - fotos de perfil: em pedaços de ~600 KB (o plano grátis limita cada requisição a 1 MB).
// As cópias individuais de cada linha (usadas só como backup na versão em arquivos) não são necessárias aqui,
// porque o índice já contém todos os dados.

const PREFIX='turno:'
const CHUNK=600*1024
const env=()=>({
 url:(process.env.KV_REST_API_URL||process.env.UPSTASH_REDIS_REST_URL||'').replace(/\/+$/,''),
 token:process.env.KV_REST_API_TOKEN||process.env.UPSTASH_REDIS_REST_TOKEN||''
})
export const redisConfigured=()=>{const e=env();return !!(e.url&&e.token)}

async function cmd(...args){
 const {url,token}=env()
 const res=await fetch(url,{method:'POST',headers:{authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify(args)})
 const out=await res.json().catch(()=>({error:'Resposta inválida do Redis ('+res.status+')'}))
 if(!res.ok||out.error)throw Error('Redis: '+(out.error||res.status))
 return out.result
}

// Grava só se ninguém tiver gravado depois da nossa leitura (compara a etag dentro do Redis, de forma atômica).
const PUBLISH=`local cur=redis.call('GET',KEYS[2])
if (cur or '')~=ARGV[2] then return 0 end
redis.call('SET',KEYS[1],ARGV[1])
redis.call('SET',KEYS[2],ARGV[3])
return 1`

const isAvatar=key=>key.startsWith('dados/avatares/')

export function redisStore(){
 return {
  async read(key){
   const [value,etag]=await cmd('MGET',PREFIX+key,PREFIX+key+':etag')
   return value?{etag:etag||'',value:JSON.parse(value)}:null
  },
  async publish(key,body,etag){
   const compact=JSON.stringify(JSON.parse(body))
   const ok=await cmd('EVAL',PUBLISH,'2',PREFIX+key,PREFIX+key+':etag',compact,etag||'',crypto.randomUUID())
   return ok===1
  },
  async write(key,body){
   if(!isAvatar(key))return
   const b64=Buffer.from(body).toString('base64')
   const parts=Math.ceil(b64.length/CHUNK)
   for(let i=0;i<parts;i++)await cmd('SET',PREFIX+key+':'+i,b64.slice(i*CHUNK,(i+1)*CHUNK))
   await cmd('SET',PREFIX+key+':n',String(parts))
  },
  async readBytes(key){
   const n=Number(await cmd('GET',PREFIX+key+':n'))
   if(!n)return null
   let b64=''
   for(let i=0;i<n;i++)b64+=(await cmd('GET',PREFIX+key+':'+i))||''
   return new Uint8Array(Buffer.from(b64,'base64'))
  },
  async remove(keys){
   for(const key of keys){
    if(!isAvatar(key))continue
    const n=Number(await cmd('GET',PREFIX+key+':n'))||0
    await cmd('DEL',PREFIX+key+':n',...Array.from({length:n},(_,i)=>PREFIX+key+':'+i))
   }
  }
 }
}
