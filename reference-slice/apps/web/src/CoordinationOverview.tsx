import type {LocalItem} from "./local-db.ts";
import {coordinationCounts} from "./coordination-projection.ts";
import {t} from "./i18n.ts";
import {HelpHint} from "./HelpHint.tsx";

export function CoordinationOverview({workspaceId,items}:{workspaceId:string;items:readonly LocalItem[]}){
 let counts;
 try{counts=coordinationCounts(workspaceId,items);}
 catch{return <p role="alert">{t.coordinationUnavailable}</p>;}
 return <details className="task-counts">
   <summary>{t.coordinationOverview}</summary>
   <HelpHint label={t.coordinationOverview} text={t.coordinationDisclosure}>
   {/* One vocabulary (GC-UX-306): Not done includes Started; Started is listed only when present. */}
   <dl>{([["open",counts.open+counts.in_progress],["in_progress",counts.in_progress],["done",counts.done],["cancelled",counts.cancelled],["none",counts.none]] as const)
     .filter(([status,count])=>status!=="in_progress"||count>0).map(([status,count])=>
     <div key={status}><dt>{status==="none"?t.unclassifiedTask:t.workStatuses[status]}</dt><dd>{count}</dd></div>)}</dl>
   </HelpHint>
 </details>;
}
