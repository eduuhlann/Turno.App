// Armazenamento em arquivos na pasta dados/ (usado no "npm run dev" e nos scripts de demonstração).
import fs from 'node:fs'
import path from 'node:path'

export const localStore={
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
 async readBytes(key){return fs.existsSync(key)?new Uint8Array(fs.readFileSync(key)):null},
 async remove(keys){for(const key of keys)fs.rmSync(key,{force:true})}
}
