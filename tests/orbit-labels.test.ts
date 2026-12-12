import assert from 'node:assert/strict'
import {test} from 'node:test'
import {drawOrbitLabels} from '../src/orbit-labels.ts'

test('clustered orbit labels stay in bounds and avoid overlapping when there is room',()=>{
  const rectangles:{x:number;y:number;w:number;h:number}[]=[]
  const drawn:string[]=[]
  const canvas={
    save(){},restore(){},setLineDash(){},beginPath(){},moveTo(){},lineTo(){},stroke(){},strokeRect(){},
    measureText(text:string){return {width:text.length*7}},
    fillRect(x:number,y:number,w:number,h:number){rectangles.push({x,y,w,h})},
    fillText(text:string){drawn.push(text)},
  } as unknown as CanvasRenderingContext2D
  const names=['Mercury','Venus','Earth','Mars','Jupiter','Saturn','Uranus','Neptune','Sun']
  drawOrbitLabels(canvas,320,280,names.map((text,i)=>({point:[292+i%3,130+i%2],text,radius:9})),48,42)
  assert.deepEqual(drawn,names)
  for(const [i,a] of rectangles.entries()){
    assert.ok(a.x>=5&&a.x+a.w<=315&&a.y>=48&&a.y+a.h<=238)
    assert.ok(rectangles.slice(i+1).every(b=>a.x+a.w<=b.x||b.x+b.w<=a.x||a.y+a.h<=b.y||b.y+b.h<=a.y))
  }
})
