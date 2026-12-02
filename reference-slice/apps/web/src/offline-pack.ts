// Whole-pack validation for a trusted build-time descriptor. The byte budget
// is a provisional prototype boundary, not measured regional/device capacity.
export type PackIdentity={size:number;sha256:string};
export const MAX_WHOLE_PACK_BYTES=64*1024*1024;
export async function verifiedPackBytes(response:Response,expected:PackIdentity):Promise<Uint8Array<ArrayBuffer>|null>{
  if(!Number.isSafeInteger(expected.size)||expected.size<=0||expected.size>MAX_WHOLE_PACK_BYTES||! /^[a-f0-9]{64}$/.test(expected.sha256))throw new Error("Invalid pack identity");
  if(response.status!==200||!response.body)return null;
  const declared=response.headers.get("content-length");
  if(declared!==null&&(!/^\d+$/.test(declared)||Number(declared)!==expected.size)){
    await response.body.cancel();return null;
  }
  const result=new Uint8Array(expected.size),reader=response.body.getReader();
  let offset=0;
  try{
    for(;;){
      const {done,value}=await reader.read();
      if(done)break;
      if(value.byteLength>result.length-offset){await reader.cancel();return null;}
      result.set(value,offset);offset+=value.byteLength;
    }
  }finally{reader.releaseLock();}
  if(offset!==result.length)return null;
  const digest=await crypto.subtle.digest("SHA-256",result);
  const hex=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,"0")).join("");
  return hex===expected.sha256?result:null;
}
