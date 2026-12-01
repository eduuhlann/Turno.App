import {useState,useEffect,useRef} from 'react'
import Icon from './Icon'
import {initials} from './model'
import {Brand} from './Logo'

export type User={id:string,name:string,username:string,avatar:string|null,hasRecovery:boolean}
const MAX_BYTES=4*1024*1024
const ACCEPT='image/png,image/jpeg,image/gif,image/webp'

async function call(path:string,init?:RequestInit){
 const r=await fetch(path,init)
 const body=await r.json().catch(()=>({}))
 if(!r.ok)throw Error(body.error||'Não foi possível concluir. Tente novamente.')
 return body
}
const postJson=(path:string,data:unknown)=>call(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})

export async function uploadAvatar(file:File):Promise<User>{
 if(file.size>MAX_BYTES)throw Error('A imagem deve ter no máximo 4 MB.')
 return (await call('/api/auth/avatar',{method:'PUT',headers:{'Content-Type':file.type||'application/octet-stream'},body:file})).user
}

export function Avatar({user,size=32,className=''}:{user:Pick<User,'name'|'avatar'>,size?:number,className?:string}){
 return <span className={'useravatar '+className} style={{width:size,height:size,fontSize:Math.round(size*.36)}}>
  {user.avatar?<img src={user.avatar} alt=""/>:initials(user.name||'?')}
 </span>
}

// Escolha de arquivo com pré-visualização; GIFs animados continuam animados.
function PhotoPicker({file,setFile,current,name}:{file:File|null,setFile:(f:File|null)=>void,current?:string|null,name:string}){
 const [preview,setPreview]=useState<string|null>(null)
 const input=useRef<HTMLInputElement>(null)
 useEffect(()=>{if(!file){setPreview(null);return}const u=URL.createObjectURL(file);setPreview(u);return()=>URL.revokeObjectURL(u)},[file])
 return <div className="photopicker">
  <Avatar user={{name,avatar:preview||current||null}} size={76}/>
  <div>
   <button type="button" className="outline" onClick={()=>input.current?.click()}><Icon n="edit" size={15}/>{preview||current?'Trocar foto':'Escolher foto'}</button>
   <small>PNG, JPG, WEBP ou GIF animado · até 4 MB</small>
  </div>
  <input ref={input} hidden type="file" accept={ACCEPT} onChange={e=>{setFile(e.target.files?.[0]||null);e.target.value=''}}/>
 </div>
}

// Mostra o código de recuperação uma única vez, com opções para copiar e baixar.
function RecoveryCode({code,username,onDone,doneLabel='Continuar'}:{code:string,username:string,onDone:()=>void,doneLabel?:string}){
 const [saved,setSaved]=useState(false),[copied,setCopied]=useState(false)
 async function copy(){try{await navigator.clipboard.writeText(code);setCopied(true);setTimeout(()=>setCopied(false),2000)}catch{}}
 function download(){
  const text='Turno - código de recuperação\n\nUsuário: '+username+'\nCódigo: '+code+'\n\nUse este código em "Esqueci minha senha" para criar uma nova senha.\nCada código funciona uma vez; depois de usado, o sistema mostra um novo.\n'
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}))
  a.download='turno-recuperacao-'+username+'.txt'
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
 }
 return <div className="recovery">
  <p>Guarde este <b>código de recuperação</b> em um lugar seguro. Se você esquecer a senha, ele permite criar uma nova. <b>Ele não será mostrado de novo.</b></p>
  <div className="recoverycode"><code>{code}</code></div>
  <div className="recoveryactions">
   <button type="button" className="outline" onClick={copy}><Icon n={copied?'check':'list'} size={15}/>{copied?'Copiado':'Copiar'}</button>
   <button type="button" className="outline" onClick={download}><Icon n="down" size={15}/>Baixar .txt</button>
  </div>
  <label className="check"><input type="checkbox" checked={saved} onChange={e=>setSaved(e.target.checked)}/>Guardei meu código</label>
  <button type="button" className="primary wide" disabled={!saved} onClick={onDone}>{doneLabel}</button>
 </div>
}

type Mode='login'|'register'|'reset'
const titles:Record<Mode,[string,string]>={
 login:['Entrar','Acesse o painel operacional com seu usuário.'],
 register:['Criar conta','Cadastre-se para acessar o painel operacional.'],
 reset:['Recuperar senha','Informe seu usuário, o código de recuperação e a nova senha.']
}

export function Login({canRegister,maxUsers,onDone}:{canRegister:boolean,maxUsers:number,onDone:(u:User)=>void}){
 const [mode,setMode]=useState<Mode>('login')
 const [busy,setBusy]=useState(false),[err,setErr]=useState(''),[file,setFile]=useState<File|null>(null),[name,setName]=useState('')
 const [pending,setPending]=useState<{user:User,code:string}|null>(null)
 const go=(m:Mode)=>{setMode(m);setErr('')}
 async function submit(ev:React.FormEvent<HTMLFormElement>){
  ev.preventDefault()
  const fd=new FormData(ev.currentTarget),v=(k:string)=>String(fd.get(k)||'')
  if(mode!=='login'&&v('password')!==v('confirm'))return setErr('As senhas não conferem.')
  if(file&&file.size>MAX_BYTES)return setErr('A imagem deve ter no máximo 4 MB.')
  setBusy(true);setErr('')
  try{
   if(mode==='login'){onDone((await postJson('/api/auth/login',{username:v('username'),password:v('password')})).user);return}
   let {user,recoveryCode}=mode==='register'
    ?await postJson('/api/auth/register',{name:v('name'),username:v('username'),password:v('password')})
    :await postJson('/api/auth/reset',{username:v('username'),code:v('code'),password:v('password')})
   if(mode==='register'&&file){try{user=await uploadAvatar(file)}catch{/* a conta já foi criada; a foto pode ser enviada pelo perfil */}}
   setPending({user,code:recoveryCode})
  }catch(e){setErr((e as Error).message)}finally{setBusy(false)}
 }
 const brand=<div className="authbrand"><Brand size={40}/></div>
 if(pending)return <div className="authpage"><div className="authcard">{brand}
  <h1>{mode==='reset'?'Senha alterada':'Conta criada'}</h1>
  <p className="authsub">{mode==='reset'?'Seu código anterior deixou de valer. Este é o seu novo código.':'Falta só um passo.'}</p>
  <RecoveryCode code={pending.code} username={pending.user.username} onDone={()=>onDone(pending.user)} doneLabel="Entrar no painel"/>
 </div></div>
 return <div className="authpage">
  <div className="authcard">
   {brand}
   <h1>{titles[mode][0]}</h1>
   <p className="authsub">{titles[mode][1]}</p>
   <form key={mode} onSubmit={submit} className="fields">
    {mode==='register'&&<>
     <PhotoPicker file={file} setFile={setFile} name={name}/>
     <label>Nome<input required name="name" autoComplete="name" maxLength={80} value={name} onChange={e=>setName(e.target.value)}/></label>
    </>}
    <label>Usuário<input required name="username" autoComplete="username" autoCapitalize="none" minLength={3} maxLength={30} pattern="[A-Za-z0-9._\-]+" title="Letras, números, ponto, hífen ou sublinhado"/></label>
    {mode==='reset'&&<label>Código de recuperação<input required name="code" autoComplete="off" autoCapitalize="characters" spellCheck={false} placeholder="XXXX-XXXX-XXXX-XXXX" className="codeinput"/></label>}
    <label>{mode==='reset'?'Nova senha':'Senha'}<input required type="password" name="password" minLength={mode==='login'?1:6} autoComplete={mode==='login'?'current-password':'new-password'}/></label>
    {mode!=='login'&&<label>Confirmar senha<input required type="password" name="confirm" minLength={6} autoComplete="new-password"/></label>}
    {mode==='login'&&<button type="button" className="linkbtn forgot" onClick={()=>go('reset')}>Esqueci minha senha</button>}
    {err&&<p role="alert" className="error">{err}</p>}
    <button className="primary" disabled={busy}>{busy?'Aguarde...':mode==='login'?'Entrar':mode==='register'?'Criar conta':'Criar nova senha'}</button>
   </form>
   {mode==='reset'&&<p className="authhint">Não tem o código? Peça a um colega para apagar sua conta em <code>dados/usuarios.json</code> e cadastre-se de novo.</p>}
   <div className="authswitch">
    {mode!=='login'
     ?<button type="button" onClick={()=>go('login')}>Voltar para entrar</button>
     :canRegister
      ?<button type="button" onClick={()=>go('register')}>Não tem conta? Cadastre-se</button>
      :<span>Limite de {maxUsers} contas atingido.</span>}
   </div>
  </div>
 </div>
}

export function Profile({user,open,onClose,onUser,onLogout}:{user:User,open:boolean,onClose:()=>void,onUser:(u:User)=>void,onLogout:()=>void}){
 const dialog=useRef<HTMLDialogElement>(null)
 const [file,setFile]=useState<File|null>(null),[busy,setBusy]=useState(false),[err,setErr]=useState('')
 const [asking,setAsking]=useState(false),[code,setCode]=useState(''),[name,setName]=useState(user.name)
 useEffect(()=>{if(open)dialog.current?.showModal();else dialog.current?.close();setFile(null);setErr('');setAsking(false);setCode('');setName(user.name)},[open])
 const trimmed=name.trim(),nameChanged=trimmed!==user.name
 async function run(task:()=>Promise<void>){setBusy(true);setErr('');try{await task()}catch(e){setErr((e as Error).message)}finally{setBusy(false)}}
 const save=()=>run(async()=>{
  if(!trimmed)throw Error('Informe o nome.')
  let next=user
  if(nameChanged)next=(await call('/api/auth/profile',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:trimmed})})).user
  if(file)next=await uploadAvatar(file)
  onUser(next);setFile(null);onClose()
 })
 const remove=()=>run(async()=>{onUser((await call('/api/auth/avatar',{method:'DELETE'})).user)})
 const logout=()=>run(async()=>{await call('/api/auth/logout',{method:'POST'});onLogout()})
 function newCode(ev:React.FormEvent<HTMLFormElement>){
  ev.preventDefault()
  const password=String(new FormData(ev.currentTarget).get('password')||'')
  run(async()=>{const r=await postJson('/api/auth/recovery',{password});setCode(r.recoveryCode);setAsking(false);onUser(r.user)})
 }
 return <dialog ref={dialog} onCancel={e=>{if(busy||code)e.preventDefault();else onClose()}}>
  <div className="dialogtitle"><h2>{code?'Novo código':'Meu perfil'}</h2>{!code&&<button type="button" className="action" aria-label="Fechar" onClick={onClose}><Icon n="close"/></button>}</div>
  {code?<RecoveryCode code={code} username={user.username} onDone={()=>setCode('')} doneLabel="Concluir"/>:<>
   <div className="fields">
    <PhotoPicker file={file} setFile={setFile} current={user.avatar} name={trimmed||user.name}/>
    <label>Nome<input name="name" required maxLength={80} autoComplete="name" value={name} onChange={e=>setName(e.target.value)}/></label>
    <div className="profileinfo"><span>Usuário: @{user.username}</span></div>
    {user.avatar&&!file&&<button type="button" className="linkbtn" disabled={busy} onClick={remove}><Icon n="trash" size={14}/>Remover foto</button>}
   </div>
   <div className={'recoverybox'+(user.hasRecovery?'':' warn')}>
    <b>Código de recuperação</b>
    <span>{user.hasRecovery?'Seu código está ativo. Gere um novo se perdeu o anterior; o antigo deixa de valer.':'Você ainda não tem um código. Sem ele, não será possível recuperar a senha se você esquecê-la.'}</span>
    {asking
     ?<form className="inputline" onSubmit={newCode}><label>Confirme sua senha atual<input required type="password" name="password" autoComplete="current-password" autoFocus/></label><button className="primary" disabled={busy}>Gerar</button></form>
     :<button type="button" className="outline" disabled={busy} onClick={()=>setAsking(true)}>{user.hasRecovery?'Gerar novo código':'Gerar meu código'}</button>}
   </div>
   {err&&<p role="alert" className="error">{err}</p>}
   <div className="formfoot">
    <button type="button" className="outline logout" disabled={busy} onClick={logout}>Sair</button>
    <button type="button" className="primary" disabled={busy||(!file&&!nameChanged)} onClick={save}>{busy?'Salvando...':'Salvar alterações'}</button>
   </div>
  </>}
 </dialog>
}

// Decide entre a tela de login e o aplicativo.
export function AuthGate({children}:{children:(user:User,setUser:(u:User)=>void,logout:()=>void)=>React.ReactNode}){
 const [state,setState]=useState<{user:User|null,canRegister:boolean,maxUsers:number}|null>(null)
 const [failed,setFailed]=useState('')
 async function refresh(){setFailed('');try{setState(await call('/api/auth/me'))}catch(e){setFailed((e as Error).message)}}
 useEffect(()=>{refresh()},[])
 if(failed)return <div className="authpage"><div className="authcard"><div className="authbrand"><Brand size={40}/></div><h1>Não foi possível conectar</h1><p className="authsub">{failed==='Não foi possível concluir. Tente novamente.'?'O servidor do site não respondeu. Verifique sua internet e tente de novo.':failed}</p><button className="primary wide" style={{marginTop:20}} onClick={()=>{setState(null);refresh()}}>Tentar novamente</button></div></div>
 if(!state)return <div className="authpage" aria-busy="true"><div className="bootlogo"><Brand size={44}/></div></div>
 if(!state.user)return <Login canRegister={state.canRegister} maxUsers={state.maxUsers} onDone={user=>setState({...state,user})}/>
 return <>{children(state.user,user=>setState({...state,user}),()=>{setState(null);refresh()})}</>
}
