import type {LocalItem} from "./local-db.ts";
import {coordinationCounts} from "./coordination-projection.ts";
import {t} from "./i18n.ts";

export function CoordinationOverview({workspaceId,items}:{workspaceId:string;items:readonly LocalItem[]}){
 let counts;
 try{counts=coordinationCounts(workspaceId,items);}
 catch{return <p role="alert">{t.coordinationUnavailable}</p>;}
 return <details className="task-counts">
   <summary>{t.coordinationOverview}</summary>
   <p>{t.coordinationDisclosure}</p>
   <dl>{(["open","in_progress","done","cancelled","none"] as const).map(status=>
     <div key={status}><dt>{status==="none"?t.unclassifiedTask:t.workStatuses[status]}</dt><dd>{counts[status]}</dd></div>)}</dl>
 </details>;
}
