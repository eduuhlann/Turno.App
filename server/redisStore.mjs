// Armazenamento no Redis da Upstash (usado quando o site roda na Vercel), com a biblioteca oficial @upstash/redis.
// Ao conectar um banco "Upstash for Redis" ao projeto na Vercel, as chaves de acesso são criadas sozinhas
// (UPSTASH_REDIS_REST_URL/TOKEN ou KV_REST_API_URL/TOKEN — também aceitamos nomes com prefixo personalizado).
//
// O que fica guardado:
// - dados/indice.json e dados/usuarios.json: JSON completo + uma "etag" para evitar gravações simultâneas;
// - fotos de perfil: em pedaços de ~600 KB (o plano grátis limita cada requisição a 1 MB).
// As cópias individuais de cada linha (usadas só como backup na versão em arquivos) não são necessárias aqui,
// porque o índice já contém todos os dados.
import {Redis} from '@upstash/redis'

const PREFIX='turno:'
const CHUNK=600*1024

// Procura as chaves de acesso, inclusive quando a Vercel adiciona um prefixo (ex.: STORAGE_KV_REST_API_URL).
function credentials(){
 const env=process.env
 const find=suffixes=>{for(const s of suffixes){if(env[s])return env[s];const k=Object.keys(env).find(k=>k.endsWith('_'+s));if(k&&env[k])return env[k]}return ''}
 return {url:find(['UPSTASH_REDIS_REST_URL','KV_REST_API_URL']),token:find(['UPSTASH_REDIS_REST_TOKEN','KV_REST_API_TOKEN'])}
}
export const redisConfigured=()=>{const c=credentials();return !!(c.url&&c.token)}

let client=null
function redis(){
 // automaticDeserialization:false → os valores voltam exatamente como foram gravados (texto).
 if(!client)client=new Redis({...credentials(),automaticDeserialization:false})
 return client
}

// Grava só se ninguém tiver gravado depois da nossa leitura (compara a etag dentro do Redis, de forma atômica).
const PUBLISH=`local cur=redis.call('GET',KEYS[2])
if (cur or '')~=ARGV[2] then return 0 end
redis.call('SET',KEYS[1],ARGV[1])
redis.call('SET',KEYS[2],ARGV[3])
return 1`

const isAvatar=key=>key.startsWith('dados/avatares/')

export function redisStore(){
 const r=redis()
 return {
  async read(key){
   const [value,etag]=await r.mget(PREFIX+key,PREFIX+key+':etag')
   return value?{etag:etag||'',value:JSON.parse(value)}:null
  },
  async publish(key,body,etag){
   const compact=JSON.stringify(JSON.parse(body))
   const ok=await r.eval(PUBLISH,[PREFIX+key,PREFIX+key+':etag'],[compact,etag||'',crypto.randomUUID()])
   return Number(ok)===1
  },
  async write(key,body){
   if(!isAvatar(key))return
   const b64=Buffer.from(body).toString('base64')
   const parts=Math.ceil(b64.length/CHUNK)
   for(let i=0;i<parts;i++)await r.set(PREFIX+key+':'+i,b64.slice(i*CHUNK,(i+1)*CHUNK))
   await r.set(PREFIX+key+':n',String(parts))
  },
  async readBytes(key){
   const n=Number(await r.get(PREFIX+key+':n'))
   if(!n)return null
   let b64=''
   for(let i=0;i<n;i++)b64+=(await r.get(PREFIX+key+':'+i))||''
   return new Uint8Array(Buffer.from(b64,'base64'))
  },
  async remove(keys){
   for(const key of keys){
    if(!isAvatar(key))continue
    const n=Number(await r.get(PREFIX+key+':n'))||0
    await r.del(PREFIX+key+':n',...Array.from({length:n},(_,i)=>PREFIX+key+':'+i))
   }
  }
 }
}
