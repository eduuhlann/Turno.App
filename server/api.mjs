async function api(request,env){
 const bucket=env.BUCKET
 const httpMetadata={contentType:'application/json; charset=utf-8'}
 const store={
  async read(key){const obj=await bucket.get(key);return obj?{etag:obj.etag,value:await obj.json()}:null},
  write:(key,value)=>bucket.put(key,value,{httpMetadata}),
  publish:(key,value,etag)=>bucket.put(key,value,{httpMetadata,onlyIf:etag?{etagMatches:etag}:{etagDoesNotMatch:'*'}}),
  async readBytes(key){const obj=await bucket.get(key);return obj?new Uint8Array(await obj.arrayBuffer()):null},
  async remove(keys){for(let i=0;i<keys.length;i+=500)await bucket.delete(keys.slice(i,i+500))}
 }
 if(new URL(request.url).pathname.startsWith('/api/auth/'))return authApi(request,store)
 const user=await sessionUser(request,store)
 if(!user)return Response.json({error:'Faça login para continuar.'},{status:401})
 return dataApi(request,store,async()=>{
  const row=await env.DB.prepare('SELECT rev,data FROM operacao WHERE id=1').first()
  if(!row)return null
  const data=JSON.parse(row.data)
  const demo=row.rev===1&&['staff','clients','lunch','windows'].every((key,i)=>{
   const prefix=['s','c','l','w'][i],count=[8,3,8,3][i]
   return data[key].length===count&&data[key].every((r,j)=>r.id===prefix+j)
  })
  return {rev:row.rev,data:demo?null:data}
 },user)
}
