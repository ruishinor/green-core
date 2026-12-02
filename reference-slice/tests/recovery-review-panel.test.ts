import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { newItemFields, PERSONAL_WORKSPACE_ID } from "@gc/domain";
import { RecoveryReviewPanel } from "../apps/web/src/RecoveryReviewPanel.tsx";
import type { RecoveryReview } from "../apps/web/src/recovery-review.ts";

const ws="00000000-0000-4000-8000-000000000002", other="00000000-0000-4000-8000-000000000003";
const id="00000000-0000-4000-8000-000000000004", opId="00000000-0000-4000-8000-000000000005", conflictId="00000000-0000-4000-8000-000000000006";
const time="2026-12-02T00:00:00Z";
const review: RecoveryReview = {
  entry: {workspaceId:ws,opId,recordedAt:time,
    op:{type:"patch",itemId:id,opId,baseVersion:1,clientTime:time,fields:{note:"<script>synthetic</script>",title:"possibly applied title"}},
    result:{status:"conflict",opId,conflictId,conflictingFields:["note"],serverVersion:2}},
  pendingChanges:false,lastPulled:{version:2,deleted:false,fields:{...newItemFields("note",null),note:"last downloaded note"}},
};
const html=(workspaceId:string,reviews:RecoveryReview[],language:"nb"|"en"="en")=>renderToStaticMarkup(createElement(RecoveryReviewPanel,{workspaceId,reviews,language}));
describe("shared conflict review presentation",()=>{
  it("labels snapshot versus intent, escapes content, and does not present partially applied fields as failed",()=>{
    const s=html(ws,[review]);
    expect(s).toContain("Conflicting change");
    expect(s).toContain("Last downloaded value");
    expect(s).toContain("last downloaded note");
    expect(s).toContain("&lt;script&gt;synthetic&lt;/script&gt;");
    expect(s).not.toContain("<script>");
    expect(s).not.toContain("possibly applied title");
    expect(s).toContain("may already have been saved");
    expect(s).toContain("may have changed");
    expect(s).not.toContain("<button");
  });
  it("withholds other-workspace and personal records; pending data cannot masquerade as authoritative",()=>{
    expect(html(other,[review])).not.toContain("synthetic");
    expect(html(PERSONAL_WORKSPACE_ID,[review])).toBe("");
    const s=html(ws,[{...review,pendingChanges:true}],"nb");
    expect(s).toContain("Andre lokale endringer venter.");
    expect(s).toContain("Sist nedlastede verdi er ukjent");
    expect(s).not.toContain("last downloaded note");
  });
  it("only presents choices for a known eligible patch when the controller provides an action",()=>{
    const onChoice=async()=>({kind:"kept-local" as const,version:2});
    const render=(r:RecoveryReview)=>renderToStaticMarkup(createElement(RecoveryReviewPanel,{workspaceId:ws,reviews:[r],language:"en",onChoice}));
    const s=render(review);
    expect(s).toContain("Keep the last downloaded value");
    expect(s).toContain("Save the selected change as a new proposal");
    expect(s).not.toContain("possibly applied title");
    expect(render({...review,pendingChanges:true})).not.toContain("<button");
    expect(render({...review,choiceUnavailable:true})).not.toContain("<button");
    expect(render({...review,choice:{kind:"queued",version:2,operationId:opId}})).toContain("Check sync status");
  });
  it("labels rejected deletion and tombstone without introducing a replay action",()=>{
    const entry:RecoveryReview["entry"]={...review.entry,op:{type:"delete",opId,itemId:id,baseVersion:1,clientTime:time},
      result:{status:"rejected",opId,reason:"internal detail not intended for display"}};
    const s=html(ws,[{...review,entry,lastPulled:{...review.lastPulled!,deleted:true}}]);
    expect(s).toContain("Rejected change");
    expect(s).toContain("The attempt was to delete this item");
    expect(s).toContain("last downloaded version is deleted");
    expect(s).not.toContain("internal detail not intended for display");
    expect(s).not.toContain("<button");
  });
});
