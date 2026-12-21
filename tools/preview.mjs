import {createServer} from 'node:http'
import {readFileSync} from 'node:fs'
import {join,extname} from 'node:path'
import {files,output} from './build.mjs'
const types={'.html':'text/html; charset=utf-8','.txt':'text/plain; charset=utf-8','.json':'application/json; charset=utf-8','.jpg':'image/jpeg','.webp':'image/webp','.xml':'application/xml','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.woff2':'font/woff2','.ico':'image/x-icon','.svg':'image/svg+xml'}
export const server=createServer((req,res)=>{
  const url = new URL(req.url,'http://127.0.0.1')
  let name=url.pathname.slice(1)
  if(/^kineziolog-novosibirsk\/?$/.test(name)||name==='index.html') {
    res.writeHead(301,{Location:'/'+url.search});res.end();return
  }
  if(name && !name.endsWith('/')&&files.includes(name+'/index.html')){
    res.writeHead(301,{Location:'/'+name+'/'+url.search});res.end();return
  }
  if(!name||name.endsWith('/'))name+='index.html'
  const found=files.includes(name)
  if(!found)name='404.html'
  const data=readFileSync(join(output,name))
  res.writeHead(found?200:404,{'Content-Type':types[extname(name)]||'application/octet-stream','Cache-Control':'no-store'})
  res.end(req.method==='HEAD'?undefined:data)
})
if(process.argv[1]?.endsWith('preview.mjs')){
  server.listen(8053,'127.0.0.1',()=>console.log('http://127.0.0.1:8053/'))
}
