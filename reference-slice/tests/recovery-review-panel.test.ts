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
  it("shows both versions in words, escapes content, and does not present partially applied fields as failed",()=>{
    const s=html(ws,[review]);
    expect(s).toContain("Your version");
    expect(s).toContain("The group&#x27;s version");
    expect(s).toContain("last downloaded note");
    expect(s).toContain("&lt;script&gt;synthetic&lt;/script&gt;");
    expect(s).not.toContain("<script>");
    expect(s).not.toContain("possibly applied title");
    expect(s).toContain("The rest of the change was saved.");
    expect(s).not.toContain("<button");
    expect(s).not.toContain("{&quot;");
  });
  it("withholds other-workspace and personal records; pending data cannot masquerade as authoritative",()=>{
    expect(html(other,[review])).not.toContain("synthetic");
    expect(html(PERSONAL_WORKSPACE_ID,[review])).toBe("");
    const s=html(ws,[{...review,pendingChanges:true}],"nb");
    expect(s).toContain("Du har endringer på dette som ikke er sendt ennå.");
    expect(s).not.toContain("last downloaded note");
  });
  it("offers a direct choice between the two versions, nothing preselected, one primary action",()=>{
    const onChoice=async()=>({kind:"kept-local" as const,version:2});
    const render=(r:RecoveryReview)=>renderToStaticMarkup(createElement(RecoveryReviewPanel,{workspaceId:ws,reviews:[r],language:"nb",onChoice}));
    const s=render(review);
    expect(s.match(/type="radio"/g)).toHaveLength(2);
    expect(s).not.toContain("checked");
    expect(s).toContain("Din versjon");
    expect(s).toContain("Gruppens versjon");
    expect(s).toMatch(/<button[^>]*disabled[^>]*>Behold valgt<\/button>/);
    expect(s).not.toContain("<details");
    expect(s).not.toContain("possibly applied title");
    expect(render({...review,pendingChanges:true})).not.toContain("<button");
    expect(render({...review,choiceUnavailable:true})).not.toContain("<button");
    expect(render({...review,choice:{kind:"queued",version:2,operationId:opId}})).toContain("Din versjon sendes.");
  });
  it("shows a moved point as a drawing and a distance, not coordinates in JSON",()=>{
    const onChoice=async()=>({kind:"kept-local" as const,version:2});
    const moved:RecoveryReview={...review,entry:{...review.entry,op:{...review.entry.op,fields:{geometry:{type:"Point",coordinates:[11.0500,59.9556]}}} as never,
      result:{status:"conflict",opId,conflictId,conflictingFields:["geometry"],serverVersion:2}},
      lastPulled:{...review.lastPulled!,fields:{...review.lastPulled!.fields,geometry:{type:"Point",coordinates:[11.0496,59.9556]}}}};
    const s=renderToStaticMarkup(createElement(RecoveryReviewPanel,{workspaceId:ws,reviews:[moved],language:"nb",onChoice}));
    expect(s).toContain("geometry-thumb");
    expect(s).toMatch(/22 m fra hverandre/);
    expect(s).not.toContain("coordinates");
  });
  it("labels rejected deletion and tombstone without introducing a replay action",()=>{
    const entry:RecoveryReview["entry"]={...review.entry,op:{type:"delete",opId,itemId:id,baseVersion:1,clientTime:time},
      result:{status:"rejected",opId,reason:"internal detail not intended for display"}};
    const s=html(ws,[{...review,entry,lastPulled:{...review.lastPulled!,deleted:true}}]);
    expect(s).toContain("Not accepted");
    expect(s).toContain("You tried to delete this");
    expect(s).toContain("deleted from the group");
    expect(s).not.toContain("internal detail not intended for display");
    expect(s).not.toContain("<button");
  });
});
