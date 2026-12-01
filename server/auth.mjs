// Autenticação simples: até AUTH_MAX_USERS contas, sessões por cookie e foto de perfil.
// Este arquivo não usa imports porque é concatenado em dist/server/index.js pelo build.
// O "banco" é o arquivo dados/usuarios.json; as fotos ficam em dados/avatares/<id>/.
const AUTH_USERS_KEY='dados/usuarios.json'
const AUTH_MAX_USERS=3
const AUTH_SESSION_DAYS=30
const AUTH_COOKIE='turno_sessao'
const AUTH_AVATAR_MAX=4*1024*1024
const AUTH_ITERATIONS=100000
const authEncoder=new TextEncoder()
const authJson=(value,status=200,headers={})=>Response.json(value,{status,headers:{'cache-control':'no-store',...headers}})
const authHex=bytes=>[...new Uint8Array(bytes)].map(b=>b.toString(16).padStart(2,'0')).join('')
const authFromHex=text=>new Uint8Array(text.match(/../g).map(h=>parseInt(h,16)))

function authSame(a,b){
 if(a.length!==b.length)return false
 let diff=0
 for(let i=0;i<a.length;i++)diff|=a.charCodeAt(i)^b.charCodeAt(i)
 return diff===0
}

async function authHashPassword(password,saltHex){
 const salt=saltHex?authFromHex(saltHex):crypto.getRandomValues(new Uint8Array(16))
 const key=await crypto.subtle.importKey('raw',authEncoder.encode(password),'PBKDF2',false,['deriveBits'])
 const bits=await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt,iterations:AUTH_ITERATIONS},key,256)
 return {salt:authHex(salt),hash:authHex(bits)}
}

// Código de recuperação: 16 caracteres (80 bits) sem letras ambíguas, ex.: K7QM-2XHP-9RTD-4WNB.
const AUTH_CODE_CHARS='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const authNewCode=()=>[...crypto.getRandomValues(new Uint8Array(16))].map(b=>AUTH_CODE_CHARS[b%32]).join('').match(/.{4}/g).join('-')
const authCodeHash=async code=>authTokenHash('recovery:'+String(code).toUpperCase().replace(/[^A-Z0-9]/g,''))

const authTokenHash=async token=>authHex(await crypto.subtle.digest('SHA-256',authEncoder.encode(token)))

function authImageType(bytes){
 const b=bytes,s=(i,t)=>[...t].every((c,j)=>b[i+j]===c.charCodeAt(0))
 if(b[0]===0x89&&s(1,'PNG'))return ['image/png','png']
 if(b[0]===0xff&&b[1]===0xd8&&b[2]===0xff)return ['image/jpeg','jpg']
 if(s(0,'GIF8'))return ['image/gif','gif']
 if(s(0,'RIFF')&&s(8,'WEBP'))return ['image/webp','webp']
 return null
}

async function authLoad(store){
 const found=await store.read(AUTH_USERS_KEY)
 return found||{etag:undefined,value:{rev:0,users:[],sessions:[]}}
}

// Lê, altera e grava o arquivo de usuários com controle de concorrência (repete se outro pedido gravou antes).
async function authMutate(store,change){
 for(let attempt=0;attempt<6;attempt++){
  const current=await authLoad(store)
  const value=structuredClone(current.value)
  const now=Date.now()
  value.sessions=value.sessions.filter(s=>s.expires>now)
  const result=await change(value)
  if(result instanceof Response)return result
  value.rev=current.value.rev+1
  if(await store.publish(AUTH_USERS_KEY,JSON.stringify(value,null,2)+'\n',current.etag))return result
 }
 return authJson({error:'O servidor está ocupado. Tente novamente.'},503)
}

const authPublic=user=>({id:user.id,name:user.name,username:user.username,avatar:user.avatar?'/api/auth/avatar/'+user.id+'?v='+user.avatar.v:null,hasRecovery:!!user.recovery})

function authToken(request){
 const cookie=request.headers.get('cookie')||''
 const match=cookie.match(new RegExp('(?:^|;\\s*)'+AUTH_COOKIE+'=([a-f0-9]{64})'))
 return match?.[1]||null
}

function authCookie(request,token,maxAge){
 const secure=new URL(request.url).protocol==='https:'?'; Secure':''
 return AUTH_COOKIE+'='+(token||'')+'; Path=/; HttpOnly; SameSite=Lax; Max-Age='+maxAge+secure
}

export async function sessionUser(request,store){
 const token=authToken(request)
 if(!token)return null
 const hash=await authTokenHash(token)
 const {value}=await authLoad(store)
 const session=value.sessions.find(s=>authSame(s.hash,hash)&&s.expires>Date.now())
 return session?value.users.find(u=>u.id===session.user)||null:null
}

async function authStartSession(request,value,userId){
 const token=authHex(crypto.getRandomValues(new Uint8Array(32)))
 value.sessions.push({hash:await authTokenHash(token),user:userId,expires:Date.now()+AUTH_SESSION_DAYS*86400000})
 return authCookie(request,token,AUTH_SESSION_DAYS*86400)
}

async function authBody(request){
 try{const body=await request.json();return body&&typeof body==='object'?body:{}}catch{return {}}
}

export async function authApi(request,store){
 const url=new URL(request.url),path=url.pathname.replace(/\/+$/,''),method=request.method
 if(method!=='GET'&&request.headers.get('origin')&&request.headers.get('origin')!==url.origin)return authJson({},403)

 if(path==='/api/auth/me'&&method==='GET'){
  const {value}=await authLoad(store)
  const user=await sessionUser(request,store)
  return authJson({user:user&&authPublic(user),canRegister:value.users.length<AUTH_MAX_USERS,maxUsers:AUTH_MAX_USERS})
 }

 if(path==='/api/auth/register'&&method==='POST'){
  const body=await authBody(request)
  const name=String(body.name||'').trim().slice(0,80)
  const username=String(body.username||'').trim().toLowerCase()
  const password=String(body.password||'')
  if(!name)return authJson({error:'Informe o nome.'},400)
  if(!/^[a-z0-9._-]{3,30}$/.test(username))return authJson({error:'O usuário deve ter de 3 a 30 caracteres: letras, números, ponto, hífen ou sublinhado.'},400)
  if(password.length<6||password.length>200)return authJson({error:'A senha deve ter pelo menos 6 caracteres.'},400)
  const secret=await authHashPassword(password)
  const recoveryCode=authNewCode(),recovery=await authCodeHash(recoveryCode)
  let user
  return authMutate(store,async value=>{
   if(value.users.length>=AUTH_MAX_USERS)return authJson({error:'O limite de '+AUTH_MAX_USERS+' contas já foi atingido.'},403)
   if(value.users.some(u=>u.username===username))return authJson({error:'Este usuário já existe.'},409)
   user={id:crypto.randomUUID(),name,username,...secret,created:new Date().toISOString(),avatar:null,recovery}
   value.users.push(user)
   const cookie=await authStartSession(request,value,user.id)
   return {cookie}
  }).then(r=>r instanceof Response?r:authJson({user:authPublic(user),recoveryCode},201,{'set-cookie':r.cookie}))
 }

 if(path==='/api/auth/login'&&method==='POST'){
  const body=await authBody(request)
  const username=String(body.username||'').trim().toLowerCase()
  const password=String(body.password||'').slice(0,200)
  const {value}=await authLoad(store)
  const user=value.users.find(u=>u.username===username)
  const check=await authHashPassword(password,user?.salt||'00'.repeat(16))
  if(!user||!authSame(check.hash,user.hash))return authJson({error:'Usuário ou senha incorretos.'},401)
  return authMutate(store,async next=>({cookie:await authStartSession(request,next,user.id)}))
   .then(r=>r instanceof Response?r:authJson({user:authPublic(user)},200,{'set-cookie':r.cookie}))
 }

 if(path==='/api/auth/reset'&&method==='POST'){
  const body=await authBody(request)
  const username=String(body.username||'').trim().toLowerCase()
  const password=String(body.password||'')
  const codeHash=await authCodeHash(String(body.code||'').slice(0,40))
  if(password.length<6||password.length>200)return authJson({error:'A nova senha deve ter pelo menos 6 caracteres.'},400)
  const secret=await authHashPassword(password)
  const recoveryCode=authNewCode(),recovery=await authCodeHash(recoveryCode)
  let user
  return authMutate(store,async value=>{
   user=value.users.find(u=>u.username===username)
   if(!user||!user.recovery||!authSame(user.recovery,codeHash))return authJson({error:'Usuário ou código de recuperação incorretos.'},401)
   Object.assign(user,secret,{recovery})
   // A senha mudou: encerra todas as sessões antigas dessa pessoa.
   value.sessions=value.sessions.filter(s=>s.user!==user.id)
   return {cookie:await authStartSession(request,value,user.id)}
  }).then(r=>r instanceof Response?r:authJson({user:authPublic(user),recoveryCode},200,{'set-cookie':r.cookie}))
 }

 if(path==='/api/auth/logout'&&method==='POST'){
  const token=authToken(request)
  if(token){
   const hash=await authTokenHash(token)
   await authMutate(store,async value=>{value.sessions=value.sessions.filter(s=>!authSame(s.hash,hash))})
  }
  return authJson({ok:true},200,{'set-cookie':authCookie(request,'',0)})
 }

 const user=await sessionUser(request,store)
 if(!user)return authJson({error:'Faça login para continuar.'},401)

 if(path==='/api/auth/team'&&method==='GET'){
  const {value}=await authLoad(store)
  return authJson({users:value.users.map(authPublic).map(({hasRecovery,...u})=>u)})
 }

 if(path==='/api/auth/profile'&&method==='PUT'){
  const body=await authBody(request)
  const name=String(body.name||'').trim().slice(0,80)
  if(!name)return authJson({error:'Informe o nome.'},400)
  let updated=null
  const result=await authMutate(store,async value=>{
   const target=value.users.find(u=>u.id===user.id)
   if(!target)return authJson({},404)
   target.name=name
   updated=target
  })
  return result instanceof Response?result:authJson({user:authPublic(updated)})
 }

 if(path==='/api/auth/recovery'&&method==='POST'){
  const body=await authBody(request)
  const check=await authHashPassword(String(body.password||'').slice(0,200),user.salt)
  if(!authSame(check.hash,user.hash))return authJson({error:'Senha atual incorreta.'},401)
  const recoveryCode=authNewCode(),recovery=await authCodeHash(recoveryCode)
  let updated=null
  const result=await authMutate(store,async value=>{
   const target=value.users.find(u=>u.id===user.id)
   if(!target)return authJson({},404)
   target.recovery=recovery
   updated=target
  })
  return result instanceof Response?result:authJson({user:authPublic(updated),recoveryCode})
 }

 const avatarMatch=path.match(/^\/api\/auth\/avatar\/([0-9a-f-]{36})$/)
 if(avatarMatch&&method==='GET'){
  const {value}=await authLoad(store)
  const owner=value.users.find(u=>u.id===avatarMatch[1])
  const bytes=owner?.avatar&&await store.readBytes(owner.avatar.key)
  if(!bytes)return new Response('Não encontrado',{status:404})
  return new Response(bytes,{headers:{'content-type':owner.avatar.type,'cache-control':'private, max-age=31536000, immutable','x-content-type-options':'nosniff'}})
 }

 if(path==='/api/auth/avatar'&&method==='PUT'){
  const bytes=new Uint8Array(await request.arrayBuffer())
  if(!bytes.length)return authJson({error:'Escolha uma imagem.'},400)
  if(bytes.length>AUTH_AVATAR_MAX)return authJson({error:'A imagem deve ter no máximo 4 MB.'},413)
  const kind=authImageType(bytes)
  if(!kind)return authJson({error:'Formato não suportado. Use PNG, JPG, GIF ou WEBP.'},415)
  const key='dados/avatares/'+user.id+'/'+crypto.randomUUID()+'.'+kind[1]
  await store.write(key,bytes)
  let old=null,updated=null
  const result=await authMutate(store,async value=>{
   const target=value.users.find(u=>u.id===user.id)
   if(!target)return authJson({},404)
   old=target.avatar?.key||null
   target.avatar={key,type:kind[0],v:Date.now().toString(36)}
   updated=target
  })
  if(result instanceof Response){await store.remove([key]).catch(()=>{});return result}
  if(old)await store.remove([old]).catch(()=>{})
  return authJson({user:authPublic(updated)})
 }

 if(path==='/api/auth/avatar'&&method==='DELETE'){
  let old=null,updated=null
  const result=await authMutate(store,async value=>{
   const target=value.users.find(u=>u.id===user.id)
   if(!target)return authJson({},404)
   old=target.avatar?.key||null
   target.avatar=null
   updated=target
  })
  if(result instanceof Response)return result
  if(old)await store.remove([old]).catch(()=>{})
  return authJson({user:authPublic(updated)})
 }

 return authJson({},404)
}
