import {fileURLToPath} from 'node:url'
import {join, dirname} from 'node:path'
import {copyFileSync, mkdirSync, readdirSync, readFileSync} from 'node:fs'
const root = fileURLToPath(new URL('../', import.meta.url))
const output = join(root, 'dist')
const files = ['index.html','CNAME','.nojekyll','_redirects','404.html','robots.txt','sitemap.xml',
  'site.js','metrics.js','reviews.js','style.css','favicon.ico','mark.svg','waves.svg','privacy/index.html','otzyv/index.html',
  'kineziolog-novosibirsk/index.html',
  ...['spina-sheya','online','ladanie','p-dtr'].map(x => 'uslugi/'+x+'/index.html'),
  ...['ne-mogu-rasslabitsya','napryazhenie-v-plechah','bol-v-shee-pri-povorote','bol-v-pleche-pri-podyome-ruki','napryazhenie-v-tele','poyasnica-pri-sidenii-i-naklone'].map(x => 'problemy/'+x+'/index.html'),
  ...readdirSync(join(root,'assets')).filter(n=>/^[\w-]+\.(?:jpg|webp|css|woff2|txt|json)$/.test(n)).map(n=>'assets/'+n)]
if(readFileSync(join(root,'CNAME'),'utf8').trim()!=='zdravidar.ru')throw Error('Проверьте CNAME')
for (const name of files) {
  const target=join(output,name)
  mkdirSync(dirname(target),{recursive:true})
  copyFileSync(join(root,name),target)
}
console.log('Готово. Файлов в сборке: '+files.length)
export {files, root, output}
