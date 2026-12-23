import {chooseMove} from './ai.js';
self.onmessage=({data})=>{const {state,level,id}=data;try{self.postMessage({id,move:chooseMove(state,level,level==='hard'?1300:450)});}catch(error){self.postMessage({id,error:error.message});}};
