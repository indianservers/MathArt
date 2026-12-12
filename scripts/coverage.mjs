import {writeFile} from 'node:fs/promises'
import {experiments,groups,experimentPath} from '../src/registry.ts'
const webglFractal=[24,25,31],field=[39,48,49,50,51,53]
const escape=text=>text.replaceAll('|','\\|').replaceAll('\n',' ')
const mesh=e=>e.id>=72&&e.dimension===3
const renderer=e=>mesh(e)?'Three.js WebGL and projected Canvas':webglFractal.includes(e.id)||field.includes(e.id)?'WebGL and numerical Canvas fallback':'Canvas'
const formats=e=>['PNG','JSON','WebM*',...(e.vector?['SVG','transparent PNG']:[]),...(e.id>=32&&e.vector?['CSV']:[]),...(e.id>=48&&e.id<=55&&e.id!==53?['WAV']:[]),...(e.id===70?['RLE']:[]),...(mesh(e)?['GLB','GLTF','OBJ','STL*']:[])].join(', ')
const lines=[
 '# Experiment coverage',
 '',
 'The registry contains '+experiments.length+' mathematical experiments and '+experiments.reduce((sum,e)=>sum+e.presets.length,0)+' presets. Every row has a real mathematical model and the shared responsive workspace. “Core implemented” describes the working route and algorithm. Detailed acceptance for ancillary features and individual hardware remains in the implementation reports.',
 '',
 'The mathematical suite checks all factory configurations for valid parameter bounds and finite vector geometry. Route automation checks the default visualization, factory preset buttons and KaTeX output offline. Workflow tests cover representative editors and export formats.',
 '',
 '* WebM depends on browser encoding support. STL appears only for triangle-bearing meshes and carries no printability guarantee. GLB, glTF and OBJ are available for mesh modes that expose vertices.',
 '',
]
for(const group of groups){
 lines.push('## '+group.name,'','| Experiment | Status, model and renderer | Parameters | Presets and runtime | Exports |','| --- | --- | --- | --- | --- |')
 for(const e of experiments.filter(e=>e.category===group)){
  const params=e.controls.filter(c=>!c.hidden).map(c=>c.label).join(', ')
  lines.push('| ['+e.name+']('+experimentPath(e)+') | Core implemented. '+escape(e.description)+' '+renderer(e)+'. | '+escape(params)+' | '+e.presets.length+' · timeline · responsive · offline build | '+formats(e)+' |')
 }
 lines.push('')
}
await writeFile(new URL('../EXPERIMENT-COVERAGE.md',import.meta.url),lines.join('\n'))
