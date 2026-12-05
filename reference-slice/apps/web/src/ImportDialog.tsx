import { useEffect, useRef, useState } from "react";
import { importPersonalItems } from "./repo.ts";
import type { GreenCoreDB, LocalItem } from "./local-db.ts";
import { previewGeoJSON, previewMapXML, MAX_IMPORT_BYTES } from "./import-preview.ts";
import { DialogHead, useBackdropClose } from "./ui/CloseButton.tsx";
import { t } from "./i18n.ts";
import { HelpHint } from "./HelpHint.tsx";
import { FileChoice } from "./ui/FileChoice.tsx";
export function ImportDialog({db,onClose,onImported,format="geojson"}:{db:GreenCoreDB;onClose:()=>void;onImported:(rows:LocalItem[])=>void;format?:"geojson"|"xml"}) {
  const dialog=useRef<HTMLDialogElement>(null), lock=useRef(false);
  const [preview,setPreview]=useState<ReturnType<typeof previewGeoJSON>|null>(null);
  const [busy,setBusy]=useState(false),[message,setMessage]=useState(""),[error,setError]=useState(false);
  useEffect(()=>{dialog.current?.showModal();},[]);
  const read=async(file:File|undefined)=>{
    if(lock.current)return;
    lock.current=true;setBusy(true);setPreview(null);setMessage("");setError(false);
    try { if(!file||file.size>MAX_IMPORT_BYTES)throw new Error("size");const text=await file.text();setPreview(format==="xml"?previewMapXML(text,file.name):previewGeoJSON(text)); }
    catch {setError(true);setMessage(format==="xml"?t.importXmlReadError:t.importReadError);}
    finally{lock.current=false;setBusy(false);}
  };
  const commit=async()=>{
    if(lock.current||!preview?.fields.length)return;
    lock.current=true;setBusy(true);setError(false);setMessage("");
    try{
      const rows=await importPersonalItems(db,preview.fields);
      setPreview(null);setMessage(t.importDone(rows.length));onImported(rows);
    }catch{setError(true);setMessage(t.importWriteError);}
    finally{lock.current=false;setBusy(false);}
  };
  const backdrop=useBackdropClose(onClose,()=>!lock.current);
  return <dialog ref={dialog} className="archive-dialog" aria-labelledby="import-title" {...backdrop} onCancel={e=>{e.preventDefault();if(!lock.current)onClose();}}>
    {/* What import does and its limits are behind (i); the preview below shows what will actually be added. */}
    <DialogHead id="import-title" title={format==="xml"?t.importXml:t.importGeoJSON} onClose={onClose} isDisabled={busy}>
      <HelpHint label={format==="xml"?t.importXml:t.importGeoJSON} text={[t.importDisclosure,t.importLimits,format==="xml"?t.importXmlDisclosure:""].filter(Boolean).join(" ")}/></DialogHead>
    <FileChoice label={format==="xml"?t.importXmlFile:t.importFile} accept={format==="xml"?".kml,.gpx,application/vnd.google-earth.kml+xml,application/gpx+xml":".geojson,.json,application/geo+json,application/json"} disabled={busy}
      onFile={(file,input)=>{input.value="";if(file)void read(file);}}/>
    {preview&&<section aria-label={t.importPreview}>
      <h3>{t.importPreview}</h3><p>{t.importCount(preview.fields.length,preview.skipped.length)}</p>
      {preview.unresolvedLinks>0&&<p>{t.importLinksLost(preview.unresolvedLinks)}</p>}
      <ul>{preview.fields.slice(0,20).map((item,index)=><li key={index}>{t.kindName(item.kind)}: {item.title||t.untitled(item.kind)}</li>)}</ul>
      {preview.fields.length>20&&<p>{t.importMore(preview.fields.length-20)}</p>}
      {preview.skipped.length>0&&<ul>{preview.skipped.slice(0,20).map(n=><li key={n}>{t.importSkipped(n)}</li>)}</ul>}
      {preview.skipped.length>20&&<p>{t.importMore(preview.skipped.length-20)}</p>}
      <button disabled={busy||!preview.fields.length} onClick={()=>void commit()}>{t.importConfirm}</button>
    </section>}
    <p role={error?"alert":"status"}>{busy?t.archiveBusy:message}</p>
  </dialog>;
}
