import {defineConfig} from 'vite'
import fs from 'node:fs'
import {dataApi} from './server/storage.mjs'
import {authApi,sessionUser} from './server/auth.mjs'
import {localStore} from './server/localStore.mjs'

const legacy=async()=>fs.existsSync('.preview-data.json')?JSON.parse(fs.readFileSync('.preview-data.json','utf8')):null

async function route(request){
 const pathname=new URL(request.url).pathname
 if(pathname.startsWith('/api/auth/'))return authApi(request,localStore)
 if(pathname!=='/api/data')return null
 const user=await sessionUser(request,localStore)
 if(!user)return Response.json({error:'Faça login para continuar.'},{status:401})
 return dataApi(request,localStore,legacy,user)
}

export default defineConfig({
 server:{fs:{deny:['**/dados/**','**/.preview-data.json','.env','.env.*','*.{crt,pem}','**/.git/**']},watch:{ignored:['**/dados/**']}},
 plugins:[{name:'dados-locais',configureServer(server){
  server.middlewares.use(async(req,res,next)=>{
   if(!req.url.startsWith('/api/'))return next()
   try{
    const chunks=[]
    let size=0
    for await(const part of req){
     size+=part.length
     if(size>6*1024*1024){res.writeHead(413).end();return}
     chunks.push(part)
    }
    const hasBody=chunks.length&&req.method!=='GET'&&req.method!=='HEAD'
    const request=new Request('http://'+req.headers.host+req.url,{method:req.method,headers:req.headers,body:hasBody?Buffer.concat(chunks):undefined})
    const response=await route(request)
    if(!response)return next()
    const headers=Object.fromEntries(response.headers)
    const cookies=response.headers.getSetCookie()
    if(cookies.length)headers['set-cookie']=cookies
    res.writeHead(response.status,headers)
    res.end(Buffer.from(await response.arrayBuffer()))
   }catch(err){next(err)}
  })
 }}]
})
