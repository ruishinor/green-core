import type { Page, TestInfo } from "@playwright/test";

/** Diagnostic only: record input events, menus and drawing hints in the page, print them when a test fails. */
export async function traceInput(page: Page) {
  await page.addInitScript(() => {
    const w = window as any; w.__trace = [] as string[]; const t0 = performance.now();
    const describe = (el: Element | null) => {
      if (!el) return "-";
      const h = el.closest("[role=menuitem],button,[role=button],a,input,textarea,canvas,[role=menu]") ?? el;
      return `${h.tagName.toLowerCase()}${h.getAttribute("role") ? "[" + h.getAttribute("role") + "]" : ""}${h.className && typeof h.className === "string" ? "." + h.className.split(" ")[0] : ""}"${(h.getAttribute("aria-label") || h.textContent || "").trim().slice(0, 24)}"`;
    };
    const log = (s: string) => w.__trace.push(`${(performance.now() - t0).toFixed(0)} ${s}`);
    for (const type of ["touchstart", "touchend", "pointerdown", "pointerup", "mousedown", "mouseup", "click", "keydown"]) {
      addEventListener(type, (e: any) => {
        const p = e.changedTouches?.[0] ?? e;
        log(`${type}${e.isTrusted ? "" : "(synthetic)"} ${e.pointerType ?? ""} @${Math.round(p.clientX ?? -1)},${Math.round(p.clientY ?? -1)} ${describe(e.target)}${e.key ? " key=" + e.key : ""}`);
      }, true);
    }
    let menus = 0, hint = "";
    new MutationObserver(() => {
      const m = document.querySelectorAll("[role=menu]").length;
      if (m !== menus) {
        const r = (e: Element | null) => { const b = e?.getBoundingClientRect(); return b ? `${Math.round(b.left)},${Math.round(b.top)} ${Math.round(b.width)}x${Math.round(b.height)}` : "-"; };
        const pop = document.querySelector("[role=menu]")?.closest("[data-placement], .react-aria-Popover") ?? null;
        const vv = window.visualViewport;
        log(`menus ${menus}->${m} pop=${r(pop)} placement=${pop?.getAttribute("data-placement")} style=${(pop as HTMLElement | null)?.style.cssText.slice(0, 120)} fab=${r(document.querySelector(".fab"))} vv=${vv ? `${Math.round(vv.offsetTop)}+${Math.round(vv.height)}/${innerHeight} scroll=${scrollY}` : "-"} active=${document.activeElement?.tagName}`);
        menus = m;
        if (m) requestAnimationFrame(() => log(`menu next frame pop=${r(document.querySelector("[role=menu]")?.closest(".react-aria-Popover") ?? null)}`));
      }
      const h = document.querySelector(".drawbar p")?.textContent ?? "";
      if (h !== hint) { log(`drawing hint "${h.slice(0, 40)}"`); hint = h; }
    }).observe(document, { subtree: true, childList: true, attributes: true, characterData: true });
  });
}

export async function dumpTrace(page: Page, info: TestInfo) {
  if (info.status === info.expectedStatus && !process.env.GC_TRACE_ALL) return;
  const lines: string[] = await page.evaluate(() => (window as any).__trace ?? []).catch(() => ["(no trace)"]);
  console.log(`--- input trace ${info.title} #${info.repeatEachIndex} ---\n${lines.slice(-160).join("\n")}\n--- end trace ---`);
}
