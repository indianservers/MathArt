import {formulaModel,type FormulaProject} from './formula.ts'
self.onmessage=(event:MessageEvent<FormulaProject>)=>{
 try{self.postMessage({scene:formulaModel(event.data)})}
 catch(error){self.postMessage({error:error instanceof Error?error.message:'The equation could not be evaluated.'})}
}
