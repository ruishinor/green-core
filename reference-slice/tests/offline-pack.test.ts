import {test,expect} from "vitest";
import {verifiedPackBytes,MAX_WHOLE_PACK_BYTES} from "../apps/web/src/offline-pack.ts";
const bytes=new Uint8Array([1,2,3,4]);
const sha=async (v:Uint8Array<ArrayBuffer>)=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",v)),x=>x.toString(16).padStart(2,"0")).join("");
test("bounded whole pack checks decoded size and digest before use",async()=>{
 const expected={size:4,sha256:await sha(bytes)};
 expect(await verifiedPackBytes(new Response(bytes,{headers:{"content-length":"4"}}),expected)).toEqual(bytes);
 expect(await verifiedPackBytes(new Response(new Uint8Array([1,2,3,5])),expected)).toBeNull();
 expect(await verifiedPackBytes(new Response(bytes.slice(0,3)),expected)).toBeNull();
 expect(await verifiedPackBytes(new Response(bytes,{headers:{"content-length":"5"}}),expected)).toBeNull();
 expect(await verifiedPackBytes(new Response(bytes,{status:206}),expected)).toBeNull();
 await expect(verifiedPackBytes(new Response(bytes),{...expected,size:MAX_WHOLE_PACK_BYTES+1})).rejects.toThrow();
});
test("overlong unknown-length stream is cancelled before copying extra data",async()=>{
 let cancelled=false;
 const stream=new ReadableStream<Uint8Array>({start(c){c.enqueue(bytes);c.enqueue(new Uint8Array([5]));},cancel(){cancelled=true;}});
 expect(await verifiedPackBytes(new Response(stream),{size:4,sha256:await sha(bytes)})).toBeNull();
 expect(cancelled).toBe(true);
});
