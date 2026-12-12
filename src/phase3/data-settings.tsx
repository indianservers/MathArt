import {useState} from 'react'
import {Archive,Download,Trash2,Upload} from 'lucide-react'
import {bySlug} from '../registry.ts'
import {allCreations,download,putCreation,removeCreation,validate,writeLocal,type Creation} from '../storage.ts'
import {validateArtwork,validateFormula} from './creative-model.ts'
const prefix='mathverse-'
const image=(value:unknown)=>typeof value==='string'&&value.length<900000&&/^data:image\/(png|jpeg|webp);base64,[a-z\d+/=]+$/i.test(value)?value:''
const txt=(value:unknown,max=80)=>typeof value==='string'?value.trim().slice(0,max):''
const epoch=(value:unknown)=>typeof value==='number'&&Number.isFinite(value)&&value>=0?Math.min(Date.now(),value):Date.now()
function cleanLocal(key:string,value:unknown):unknown{
 if(key==='explore-bookmarks')return Array.isArray(value)?[...new Set(value.filter(slug=>typeof slug==='string'&&Object.hasOwn(bySlug,slug)))]:[]
 if(['favorites','recent','complete'].includes(key))return Array.isArray(value)?value.filter(slug=>typeof slug==='string'&&Object.hasOwn(bySlug,slug)).slice(0,80):[]
 if(key==='collections')return Array.isArray(value)?value.slice(0,80).map(item=>txt(item)).filter(Boolean):[]
 if(['sidebar','libraryList'].includes(key)||key.startsWith('challenge-')&&key!=='challenge-completion-v3')return value===true
 if(key==='preferences'){
  const v=value as {reduced?:boolean;display?:unknown}|null
  return {reduced:v?.reduced===true,display:validate({version:1,slug:'rose-curves',params:{},display:v?.display}).display}
 }
 if(key==='formula-project')return validateFormula(value)
 if(key==='art-project')return validateArtwork(value)
 if(key==='art-gallery'&&Array.isArray(value))return value.slice(0,30).flatMap(v=>{
  try{return [{id:txt(v.id,100)||crypto.randomUUID(),updated:epoch(v.updated),project:validateArtwork(v.project),thumb:image(v.thumb)}]}catch{return []}
 })
 if(key==='challenge-completion-v3'&&value&&typeof value==='object')return Object.fromEntries(Object.entries(value).filter(([k])=>/^[a-z0-9-]+-(formula|preset)$/.test(k)).slice(0,160).map(([k,v])=>[k,epoch(v)]))
 if(key.startsWith('phase2-presets-')&&Array.isArray(value)){
  if(key.endsWith('-favorites'))return value.slice(0,30).map(v=>txt(v)).filter(Boolean)
  return value.slice(0,40).flatMap(v=>{try{return [{id:txt(v.id,100)||crypto.randomUUID(),name:txt(v.name)||'Restored preset',config:validate(v.config)}]}catch{return []}})
 }
 if(key.startsWith('bookmarks-')&&Array.isArray(value)){
  const slug=key.slice(10)
  return value.slice(0,24).flatMap(v=>{try{const data=validate({version:1,slug,params:v.params,display:v.display});return [{id:txt(v.id,100)||crypto.randomUUID(),name:txt(v.name)||'Restored view',params:data.params,display:data.display}]}catch{return []}})
 }
 return undefined
}
function localEntries(){
 return Array.from({length:localStorage.length},(_,i)=>localStorage.key(i)).filter((key):key is string=>Boolean(key?.startsWith(prefix)))
}
export function DataSettings(){
 const [message,setMessage]=useState(''),[confirmation,setConfirmation]=useState(false)
 async function backup(){
  try{
   const settings=Object.fromEntries(localEntries().flatMap(key=>{try{return [[key.slice(prefix.length),JSON.parse(localStorage.getItem(key)??'null')]]}catch{return []}}))
   const creations=await allCreations()
   download(new Blob([JSON.stringify({version:1,settings,creations},null,2)],{type:'application/json'}),'mathverse-backup.json')
  }catch{setMessage('The browser could not read all local project data.')}
 }
 async function restore(file:File){
  try{
   if(file.size>22_000_000)throw new Error('Backup file exceeds 22 MB.')
   const data=JSON.parse(await file.text())
   if(data?.version!==1||!Array.isArray(data.creations)||!data.settings||typeof data.settings!=='object'||data.creations.length>280)throw new Error('Invalid MATHVERSE backup.')
   const settings=Object.entries(data.settings).slice(0,600).flatMap(([key,value])=>{try{const safe=cleanLocal(key,value);return safe===undefined?[]:[[key,safe] as const]}catch{return []}})
   const creations:Creation[]=data.creations.map((value:Creation)=>{
    const safe=validate(value)
    return {...safe,id:txt(value.id,100)||crypto.randomUUID(),updated:epoch(value.updated),name:txt(value.name)||'Restored creation',thumb:image(value.thumb),collection:txt(value.collection)}
   })
   for(const creation of creations)await putCreation(creation)
   for(const [key,value] of settings)writeLocal(key,value)
   setMessage('Backup restored. Reload to refresh preferences and the creation library.')
  }catch(error){setMessage(error instanceof Error?error.message:'Restore failed.')}
 }
 async function remove(){
  try{
   for(const item of await allCreations())await removeCreation(item.id)
   localEntries().forEach(key=>localStorage.removeItem(key))
   setConfirmation(false);setMessage('Local MATHVERSE data cleared. Reload to refresh the application.')
  }catch{setMessage('Some records could not be removed.')}
 }
 return <section className="panel settings-panel">
  <div className="section-heading"><h2><Archive/> Local data</h2></div><p>Save or restore creations, artwork, settings and learning progress on this device.</p>
  <div className="actions"><button className="button" onClick={()=>void backup()}><Download size={15}/> Download backup</button><label className="button import-preset"><Upload size={15}/> Restore backup<input aria-label="Restore backup" type="file" accept=".json" onChange={ev=>{const f=ev.target.files?.[0];ev.target.value='';if(f)void restore(f)}}/></label>
    <button className="button" onClick={()=>setConfirmation(!confirmation)}><Trash2 size={15}/> Clear local data</button></div>
  {confirmation&&<div className="challenge"><p>Remove all MATHVERSE creations, artwork, settings and learning progress from this browser?</p><button className="button" onClick={()=>setConfirmation(false)}>Cancel</button> <button className="button primary" onClick={()=>void remove()}>Confirm removal</button></div>}
  {message&&<p role="status">{message} <button className="button small" onClick={()=>location.reload()}>Reload</button></p>}
 </section>
}
