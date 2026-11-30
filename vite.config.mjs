import {defineConfig} from 'vite'
import fs from 'node:fs'
import path from 'node:path'
import {dataApi} from './server/storage.mjs'

const localStore={
 async read(key){
  if(!fs.existsSync(key))return null
  const value=JSON.parse(fs.readFileSync(key,'utf8'))
  return {etag:String(value.rev),value}
 },
 async write(key,body){
  fs.mkdirSync(path.dirname(key),{recursive:true})
  fs.writeFileSync(key,body,{flag:'wx'})
 },
 async publish(key,body,etag){
  fs.mkdirSync(path.dirname(key),{recursive:true})
  const lock=key+'.lock'
  let fd
  try{fd=fs.openSync(lock,'wx')}catch(err){if(err.code==='EEXIST')return false;throw err}
  try{
   const current=fs.existsSync(key)?String(JSON.parse(fs.readFileSync(key,'utf8')).rev):undefined
   if(current!==etag)return false
   fs.writeFileSync(key+'.tmp',body)
   fs.renameSync(key+'.tmp',key)
   return true
  }finally{fs.closeSync(fd);fs.unlinkSync(lock)}
 },
 async remove(keys){for(const key of keys)fs.rmSync(key,{force:true})}
}
export default defineConfig({
 server:{fs:{deny:['**/dados/**','**/.preview-data.json','.env','.env.*','*.{crt,pem}','**/.git/**']},watch:{ignored:['**/dados/**']}},
 plugins:[{name:'dados-locais',configureServer(server){
  server.middlewares.use('/api/data',async(req,res,next)=>{
   try{
    let body=''
    for await(const part of req)body+=part
    const request=new Request('http://'+req.headers.host+'/api/data',{method:req.method,headers:req.headers,body:body||undefined})
    const response=await dataApi(request,localStore,async()=>fs.existsSync('.preview-data.json')?JSON.parse(fs.readFileSync('.preview-data.json','utf8')):null)
    res.writeHead(response.status,Object.fromEntries(response.headers))
    res.end(await response.text())
   }catch(err){next(err)}
  })
 }}]
})
