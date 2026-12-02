import { expect, type Page } from "@playwright/test";

/** Click a visible, freshly committed marking using the ordinary map interaction. */
export async function selectPlacedMarking(page: Page, kind: string, mobile: boolean, edit = true) {
  const editor = page.getByRole("region", {name:"Valgt objekt"});
  const card = page.getByRole("region", {name:"Objektinformasjon"});
  await expect.poll(async () => page.evaluate(async k => {
    const rows = await (window as any).__gcWorkspace.db.items.toArray();
    return rows.some((i:any) => i.kind === k && !i.deleted && !i.title);
  },kind)).toBe(true);
  await expect(editor).toHaveCount(0);
  await expect(card).toHaveCount(0);
  const target = await page.waitForFunction(async k => {
    const w = window as any;
    const rows = await w.__gcWorkspace.db.items.toArray();
    const row = rows.filter((i:any)=>i.kind===k&&!i.deleted&&!i.title).sort((a:any,b:any)=>String(b.createdAt).localeCompare(String(a.createdAt)))[0];
    const map = w.__gc.core.map;
    if(!row?.geometry || !map) return null;
    const canvas=map.getCanvas(), rect=canvas.getBoundingClientRect();
    const geometry=row.geometry;
    const coordinates = geometry.type==="Point" ? [geometry.coordinates] : geometry.type==="Polygon" ? geometry.coordinates[0] : geometry.coordinates;
    const positions=coordinates.map((c:number[])=>map.project(c));
    const candidates=positions.flatMap((p:any,i:number)=>i ? [p,{x:(p.x+positions[i-1].x)/2,y:(p.y+positions[i-1].y)/2}] : [p]);
    if(positions.length>2)candidates.unshift({x:positions.reduce((n:number,p:any)=>n+p.x,0)/positions.length,y:positions.reduce((n:number,p:any)=>n+p.y,0)/positions.length});
    const layers=["gc-fill","gc-outline","gc-point","gc-task-markers","gc-note-labels","gc-resource-markers"].filter(id=>map.getLayer(id));
    if(!layers.length)return null;
    for(const p of candidates){
      const x=rect.left+p.x,y=rect.top+p.y;
      if(document.elementFromPoint(x,y)!==canvas)continue;
      if(map.queryRenderedFeatures([p.x,p.y],{layers}).some((f:any)=>f.id===row.id||f.properties?.id===row.id))return {x,y};
    }
    return null;
  },kind);
  const p=await target.jsonValue() as {x:number;y:number};
  if(mobile){await page.waitForTimeout(500);await page.touchscreen.tap(p.x,p.y);}else await page.mouse.click(p.x,p.y);
  const chooser = page.getByRole("region",{name:"Velg kartobjekt"});
  await expect(card.or(chooser)).toBeVisible();
  if(await chooser.isVisible()){
    const title:Record<string,string>={point:"Punkt uten navn",task:"Oppgave uten navn",area:"Område uten navn",line:"Linje uten navn",note:"Notat uten navn",resource:"Ressurs uten navn"};
    await chooser.getByRole("button",{name:new RegExp(title[kind])}).click();
  }
  await expect(card).toBeVisible();
  if(edit){await card.getByRole("button",{name:"Rediger",exact:true}).click();await expect(editor).toBeVisible();}
}
