export function nonOverlapping(task:()=>Promise<unknown>,onError:()=>void){
 let busy=false
 return async()=>{if(busy)return;busy=true;try{await task()}catch{onError()}finally{busy=false}}
}
