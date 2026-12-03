import {test,expect} from "@playwright/test";
test("interactive control boundaries, text and keyboard focus meet contrast targets in both themes",async({page})=>{
 await page.emulateMedia({colorScheme:"light"});await page.goto("/");
 await page.waitForFunction(()=>!!(window as any).__gcWorkspace?.db);
 const nav=page.getByRole("navigation",{name:"Visninger i arbeidsområdet"});
 await nav.getByRole("button",{name:"Liste",exact:true}).click();
 await page.getByRole("button",{name:"Legg til notat",exact:true}).click();
 const editor=page.getByRole("region",{name:"Valgt objekt"});
 const title=editor.getByRole("textbox",{name:"Tittel"});
 const ratios=()=>title.evaluate(el=>{
   const rgba=(s:string)=>s.match(/[\d.]+/g)!.slice(0,3).map(Number);
   const lum=(s:string)=>rgba(s).map(x=>x/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4).reduce((a,x,i)=>a+x*[.2126,.7152,.0722][i]!,0);
   const ratio=(a:string,b:string)=>(Math.max(lum(a),lum(b))+.05)/(Math.min(lum(a),lum(b))+.05);
   const c=getComputedStyle(el),sheet=getComputedStyle(el.closest(".sheet")!);
   return {text:ratio(c.color,c.backgroundColor),boundary:ratio(c.borderTopColor,sheet.backgroundColor),focus:ratio(c.outlineColor,sheet.backgroundColor),outline:c.outlineStyle,width:parseFloat(c.outlineWidth)};
 });
 for(const theme of ["light","dark"]){
   if(theme==="dark")await page.getByRole("button",{name:"Bytt til mørkt utseende"}).click();
   await expect(page.locator("html")).toHaveAttribute("data-theme",theme);
   await title.focus();await page.keyboard.press("Tab");await page.keyboard.press("Shift+Tab");
   await expect(title).toBeFocused();
   const r=await ratios();expect(r.text).toBeGreaterThanOrEqual(4.5);expect(r.boundary).toBeGreaterThanOrEqual(3);
   expect(r.outline).not.toBe("none");expect(r.width).toBeGreaterThanOrEqual(2);expect(r.focus).toBeGreaterThanOrEqual(3);
 }
});
