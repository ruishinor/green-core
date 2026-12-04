import { useEffect, useRef, useState } from "react";
import type { LocalItem } from "./local-db.ts";
import { DialogHead, useBackdropClose } from "./ui/CloseButton.tsx";
import { toGPX, toKML } from "./io.ts";
import { t } from "./i18n.ts";

export function ExportXmlDialog({items,workspaceName,onClose}:{items:LocalItem[];workspaceName:string;onClose:()=>void}) {
  const dialog=useRef<HTMLDialogElement>(null);
  const [format,setFormat]=useState<"kml"|"gpx">("kml");
  const [failed,setFailed]=useState(false);
  useEffect(()=>{dialog.current?.showModal();},[]);
  const live=items.filter(item=>!item.deleted);
  const supported=live.filter(item=>item.geometry&&(format==="kml"||item.geometry.type==="Point"||item.geometry.type==="LineString"));
  const download=()=>{
    try {
      const text=format==="kml"?toKML(supported,workspaceName):toGPX(supported,workspaceName);
      const url=URL.createObjectURL(new Blob([text],{type:format==="kml"?"application/vnd.google-earth.kml+xml":"application/gpx+xml"}));
      const link=document.createElement("a");link.href=url;link.download="green-core."+format;link.click();
      setTimeout(()=>URL.revokeObjectURL(url),1000);
      setFailed(false);
    } catch { setFailed(true); }
  };
  const backdrop=useBackdropClose(onClose);
  return <dialog ref={dialog} className="archive-dialog" aria-labelledby="export-xml-title" {...backdrop} onCancel={e=>{e.preventDefault();onClose();}}>
    <DialogHead id="export-xml-title" title={t.exportXml} onClose={onClose}/>
    <p>{t.exportXmlDisclosure}</p>
    {supported.some(item=>item.waypointNames?.length)&&<p role="status">{t.waypointXmlLoss}</p>}
    <label>{t.exportXmlFormat}<select value={format} onChange={e=>{setFormat(e.target.value==="gpx"?"gpx":"kml");setFailed(false);}}>
      <option value="kml">KML</option><option value="gpx">GPX</option>
    </select></label>
    <p role="status">{t.exportXmlCount(supported.length,live.length-supported.length)}</p>
    {failed&&<p role="alert">{t.exportXmlFailed}</p>}
    <div className="row-buttons"><button disabled={!supported.length} onClick={download}>{t.exportXmlConfirm}</button></div>
  </dialog>;
}
