import fs from 'node:fs'
const assets={}
for(const name of fs.readdirSync('dist/assets'))assets['/assets/'+name]=[name.endsWith('.js')?'text/javascript':'text/css',fs.readFileSync('dist/assets/'+name,'utf8')]
assets['/']=['text/html',fs.readFileSync('dist/index.html','utf8')]
const code=fs.readFileSync('server/storage.mjs','utf8')+'\n'+fs.readFileSync('server/auth.mjs','utf8')+'\n'+fs.readFileSync('server/api.mjs','utf8')+'\nconst assets='+JSON.stringify(assets)+';\nexport default {async fetch(request,env){const path=new URL(request.url).pathname;if(path==="/api/data"||path.startsWith("/api/auth/"))return api(request,env);const a=assets[path];return a?new Response(a[1],{headers:{"Content-Type":a[0]+"; charset=utf-8"}}):new Response("Não encontrado",{status:404})}}'
fs.mkdirSync('dist/server',{recursive:true});fs.writeFileSync('dist/server/index.js',code)
