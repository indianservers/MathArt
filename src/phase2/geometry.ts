import type {Geometry,Point} from '../math.ts'
import type {Params} from '../registry.ts'
import {nature} from './nature.ts'
import {numbers} from './numbers.ts'
import {waves} from './waves.ts'
import {symmetry} from './symmetry.ts'
import {frame} from './primitives.ts'
export function phase2Geometry(id:number,p:Params,t:number,sketch:Point[]):Geometry{
 if(id<39)return nature(id,p,t)
 if(id===39)return {paths:[frame()],stats:[]}
 if(id<48)return numbers(id,p,t)
 if(id<56)return waves(id,p,t,sketch)
 return symmetry(id,p,t,sketch)
}
