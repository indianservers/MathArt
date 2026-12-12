import {readFile,readdir,writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {relative,sep} from 'node:path'
import {fileURLToPath} from 'node:url'

const dir=new URL('../dist/',import.meta.url),root=fileURLToPath(dir)
const entries=(await readdir(dir,{recursive:true,withFileTypes:true}))
 .filter(entry=>entry.isFile()&&entry.name!=='sw.js')
 .map(entry=>'/'+[relative(root,entry.parentPath),entry.name].filter(Boolean).join(sep).split(sep).join('/'))
 .sort()
const template=await readFile(new URL('./service-worker.js',import.meta.url),'utf8')
const signature=createHash('sha256').update(template)
for(const entry of entries)signature.update(await readFile(new URL(entry.slice(1),dir)))
const worker=template.replace('__CACHE_VERSION__',signature.digest('hex').slice(0,16)).replace('__PRECACHE__',JSON.stringify(entries))
await writeFile(new URL('sw.js',dir),worker)
