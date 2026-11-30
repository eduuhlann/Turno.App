export const folders={staff:'colaboradores',clients:'clientes',windows:'janelas-de-atendimento',lunch:'almocos'}
const indexKey='dados/indice.json'
const empty=()=>({staff:[],clients:[],windows:[],lunch:[]})
const serialize=value=>JSON.stringify(value,null,2)+'\n'
const json=(value,status=200)=>Response.json(value,{status,headers:{'cache-control':'no-store'}})

function validData(data){
 return Object.keys(folders).every(group=>{
  const rows=data?.[group]
  return Array.isArray(rows)&&rows.every(row=>row&&typeof row.id==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(row.id))&&new Set(rows.map(row=>row.id)).size===rows.length
 })
}

async function commit(store,previous,data,rev){
 const paths={},newFiles=[],obsolete=[]
 const batch=crypto.randomUUID()
 for(const [group,folder] of Object.entries(folders)){
  const prior=new Map((previous?.value.data[group]||[]).map(row=>[row.id,row]))
  paths[group]=Object.create(null)
  for(const row of data[group]){
   const old=previous?.value.paths[group][row.id]
   if(old&&JSON.stringify(prior.get(row.id))===JSON.stringify(row)){
    paths[group][row.id]=old
   }else{
    const path='dados/'+folder+'/'+row.id+'/'+batch+'.json'
    paths[group][row.id]=path
    newFiles.push([path,serialize(row)])
   }
  }
  for(const [id,path] of Object.entries(previous?.value.paths[group]||{})){
   if(paths[group][id]!==path)obsolete.push(path)
  }
 }
 const inserted=[]
 try{
  for(const [key,contents] of newFiles){await store.write(key,contents);inserted.push(key)}
 }catch(error){await store.remove(inserted);throw error}
 const value={rev,data,paths}
 const saved=await store.publish(indexKey,serialize(value),previous?.etag)
 if(!saved){await store.remove(inserted);return null}
 // The published index is authoritative even if cleanup needs to be retried.
 await store.remove(obsolete).catch(()=>{})
 return value
}

export async function dataApi(request,store,legacy){
 const method=request.method
 if(method!=='GET'&&method!=='PUT')return json({},405)
 if(method==='PUT'&&request.headers.get('origin')&&request.headers.get('origin')!==new URL(request.url).origin)return json({},403)
 let current=await store.read(indexKey)
 if(!current){
  const old=await legacy()
  const data=old?.data||empty()
  if(!validData(data))return json({error:'Dados anteriores inválidos.'},500)
  await commit(store,null,data,old?.rev||0)
  current=await store.read(indexKey)
 }
 const {rev,data}=current.value
 if(method==='GET')return json({rev,data})
 const input=await request.json()
 if(!validData(input.data)||!Number.isSafeInteger(input.rev))return json({},400)
 if(input.rev!==rev)return json({},409)
 const saved=await commit(store,current,input.data,rev+1)
 return saved?json({rev:saved.rev}):json({},409)
}
