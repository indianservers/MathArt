import {useEffect,useRef,useState} from 'react'
import {Volume2,VolumeX,Square} from 'lucide-react'
import type {Point} from '../math.ts'
import type {Params} from '../registry.ts'
import {fourierData,harmonicCoefficients,tones} from './waves.ts'
import {range,TAU} from './primitives.ts'

export const supportsAudio=(id:number)=>id>=48&&id<=55&&id!==53
export function makeWaveFile(id:number,p:Params,sketch:Point[],original=false){
 const rate=44100,size=rate*3,buffer=new ArrayBuffer(44+size*2),view=new DataView(buffer)
 const word=(i:number,s:string)=>{for(let j=0;j<s.length;j++)view.setUint8(i+j,s.charCodeAt(j))}
 word(0,'RIFF');view.setUint32(4,36+size*2,true);word(8,'WAVE');word(12,'fmt ')
 view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,1,true)
 view.setUint32(24,rate,true);view.setUint32(28,rate*2,true);view.setUint16(32,2,true);view.setUint16(34,16,true)
 word(36,'data');view.setUint32(40,size*2,true)
 const list=tones(id,p),series=id===52?fourierData(p,sketch):null
 const max=Math.max(1,list.reduce((sum,v)=>sum+v.amplitude,0))
 for(let i=0;i<size;i++){
  const t=i/rate,v=series?(original?series.original:series.value)(t*p.f*TAU)/Math.max(1,p.amp):list.reduce((a,b)=>a+b.amplitude*Math.sin(TAU*b.frequency*t+b.phase),0)/max
  const gain=.22*Math.min(1,i/1323,(size-i)/1323)
  view.setInt16(44+i*2,Math.floor(Math.max(-1,Math.min(1,v*gain))*32767),true)
 }
 return new Blob([buffer],{type:'audio/wav'})
}
type AudioState={context:AudioContext;gain:GainNode;mix:GainNode;analyser:AnalyserNode;oscillators:OscillatorNode[]}
export function SoundPanel({id,p,sketch,waveLab=false}:{id:number;p:Params;sketch:Point[];waveLab?:boolean}){
 const state=useRef<AudioState|null>(null),canvas=useRef<HTMLCanvasElement>(null)
 const [active,setActive]=useState(false),[muted,setMuted]=useState(false),[gain,setGain]=useState(.15),[original,setOriginal]=useState(false),[message,setMessage]=useState('')
 const [spectrum,setSpectrum]=useState(false)
 const dispose=()=>{
  const a=state.current
  if(!a)return
  state.current=null
  const now=a.context.currentTime
  a.gain.gain.setTargetAtTime(0,now,.014)
  for(const osc of a.oscillators){try{osc.stop(now+.06)}catch{/* Already stopped. */}}
  window.setTimeout(()=>void a.context.close().catch(()=>undefined),75)
 }
 useEffect(()=>dispose,[])
 useEffect(()=>{
  const stopHidden=()=>{if(document.hidden){dispose();setActive(false)}}
  document.addEventListener('visibilitychange',stopHidden)
  return ()=>document.removeEventListener('visibilitychange',stopHidden)
 },[])
 const start=async()=>{
  if(state.current)return
  try{
   const context=new AudioContext(),master=context.createGain(),mix=context.createGain(),analyser=context.createAnalyser()
   analyser.fftSize=1024;master.gain.value=0;mix.connect(master).connect(analyser).connect(context.destination)
   const a={context,gain:master,mix,analyser,oscillators:[]}
   state.current=a;await context.resume()
   if(state.current!==a)return
   setMuted(false);setActive(true);setMessage('')
  }catch{dispose();setMessage('Audio is unavailable in this browser.')}
 }
 useEffect(()=>{
  const a=state.current;if(!a||!active)return
  a.gain.gain.setTargetAtTime(muted?0:gain*.15,a.context.currentTime,.026)
 },[active,muted,gain])
 useEffect(()=>{
  const a=state.current;if(!a||!active)return
  const now=a.context.currentTime,old=a.oscillators
  const list=tones(id,p)
  const bus=a.context.createGain()
  bus.gain.setValueAtTime(0,now);bus.gain.setTargetAtTime(1,now,.025);bus.connect(a.mix)
  const rms=Math.max(1,list.reduce((sum,tone)=>sum+tone.amplitude,0))
  a.oscillators=list.map(tone=>{
   const node=a.context.createOscillator(),weight=a.context.createGain()
   node.frequency.value=Math.min(3000,tone.frequency)
   if(id===52){
    const series=fourierData(p,sketch),data=original?harmonicCoefficients(range(512).map(i=>series.original(i*TAU/512)),64):series.cs
    node.setPeriodicWave(a.context.createPeriodicWave(Float32Array.from(data,c=>c.a),Float32Array.from(data,c=>c.b)))
   }else if(tone.phase)node.setPeriodicWave(a.context.createPeriodicWave(new Float32Array([0,Math.sin(tone.phase)]),new Float32Array([0,Math.cos(tone.phase)]),{disableNormalization:true}))
   weight.gain.value=tone.amplitude/rms;node.connect(weight).connect(bus);node.start(now);return node
  })
  for(const osc of old){try{osc.stop(now+.075)}catch{/* Already stopped. */}}
  return ()=>{
   if(a.context.state==='closed')return
   bus.gain.setTargetAtTime(0,a.context.currentTime,.022)
   window.setTimeout(()=>bus.disconnect(),90)
  }
 },[id,active,p,sketch,original])
 useEffect(()=>{
  if(!active)return
  let frame=0
  const draw=()=>{
   const a=state.current,c=canvas.current;if(!a||!c)return
   const ctx=c.getContext('2d')!,data=new Uint8Array(a.analyser.frequencyBinCount)
   ctx.fillStyle='#151334';ctx.fillRect(0,0,c.width,c.height)
   ctx.strokeStyle='#97dfff';ctx.fillStyle='#c087ff';ctx.lineWidth=1.6
   if(spectrum){
    a.analyser.getByteFrequencyData(data)
    for(let i=0;i<60;i++){const x=i*c.width/60,h=data[i]/255*c.height;ctx.fillRect(x,c.height-h,c.width/60-1,h)}
   }else{
    a.analyser.getByteTimeDomainData(data);ctx.beginPath()
    for(let i=0;i<data.length;i++){const x=i*c.width/(data.length-1),y=(1-data[i]/255)*c.height;i?ctx.lineTo(x,y):ctx.moveTo(x,y)}
    ctx.stroke()
   }
   frame=requestAnimationFrame(draw)
  }
  draw();return ()=>cancelAnimationFrame(frame)
 },[active,spectrum])
 return <section className={waveLab?"audio-panel wave-excitation":"audio-panel"} aria-label="Generated audio">
   <div className="eyebrow">{waveLab?'Excitation (Audio)':'GENERATED AUDIO'}</div>
   <div className="actions">
     {!active?<button className="button small" onClick={()=>void start()}><Volume2 size={14}/> Listen</button>:<>
       <button className="button small" onClick={()=>setMuted(!muted)}>{muted?<Volume2 size={14}/>:<VolumeX size={14}/>} {muted?'Unmute':'Mute'}</button>
       <button className="button small" onClick={()=>{dispose();setActive(false)}}><Square size={13}/> Stop audio</button>
     </>}
   </div>
   {message&&<p role="status">{message}</p>}
   {active&&<>
     <label>Volume <input aria-label="Audio volume" type="range" min="0" max="1" step=".01" value={gain} onChange={ev=>setGain(+ev.target.value)}/></label>
     {id===52&&<label>Compare original <input type="checkbox" checked={original} onChange={ev=>setOriginal(ev.target.checked)}/></label>}
     <button className="button small" onClick={()=>setSpectrum(!spectrum)}>{spectrum?'Show waveform':'Show spectrum'}</button>
     <canvas ref={canvas} width={230} height={48} aria-label={spectrum?'Measured frequency spectrum':'Measured time-domain waveform'}/>
   </>}
 </section>
}
