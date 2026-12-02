import { useRef, useState } from "react";
import { Button } from "react-aria-components";
import type { Geometry } from "@gc/domain";
import { t } from "./i18n.ts";
import { MAX_EDITABLE_WAYPOINTS } from "./ordered-waypoints.ts";

type Line = Extract<Geometry, {type:"LineString"}>;
export function OrderedWaypoints({line, onMove}: {line:Line; onMove:(expected:Line, from:number,to:number)=>Promise<void>}) {
  const lock=useRef(false);
  const [busy,setBusy]=useState(false);
  const [status,setStatus]=useState<"idle"|"saved"|"failed">("idle");
  async function move(from:number,to:number) {
    if(lock.current)return;
    lock.current=true;setBusy(true);setStatus("idle");
    try {await onMove(line,from,to);setStatus("saved");}
    catch {setStatus("failed");}
    finally {lock.current=false;setBusy(false);}
  }
  return <details>
    <summary>{t.orderedWaypoints} ({line.coordinates.length})</summary>
    <p>{t.routeDisclosure}</p>
    {line.coordinates.length>MAX_EDITABLE_WAYPOINTS ? <p>{t.routeTooLong}</p> :
      <ol>{line.coordinates.map((point,index)=><li key={index}>
        <span>{point.slice(0,2).map(n=>n.toFixed(6)).join(", ")}</span>
        <div className="row-buttons">
          <Button aria-label={t.moveWaypointEarlier(index+1)} isDisabled={busy||index===0} onPress={()=>void move(index,index-1)}>{t.waypointEarlier}</Button>
          <Button aria-label={t.moveWaypointLater(index+1)} isDisabled={busy||index===line.coordinates.length-1} onPress={()=>void move(index,index+1)}>{t.waypointLater}</Button>
        </div>
      </li>)}</ol>}
    {status==="saved"&&<p role="status">{t.routeSaved}</p>}
    {status==="failed"&&<p role="alert">{t.routeFailed}</p>}
  </details>;
}
