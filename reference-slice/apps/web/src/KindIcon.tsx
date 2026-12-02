// Original simple geometric glyphs. Colour is decorative, not identity.
export function KindIcon({ kind }: { kind: string }) {
  const body = (() => {
    switch (kind) {
      case "area": return <polygon points="4,17 6,5 19,4 20,17 12,21" />;
      case "line": return <polyline points="3,18 9,7 15,14 21,4" />;
      case "point": return <><path d="M12 22s7-7 7-13a7 7 0 1 0-14 0c0 6 7 13 7 13Z"/><circle cx="12" cy="9" r="2"/></>;
      case "task": return <><rect x="4" y="4" width="16" height="16" rx="2"/><path d="m8 12 3 3 5-6"/></>;
      case "note": return <><path d="M5 3h10l4 4v14H5Z M15 3v5h4 M8 12h8 M8 16h6"/></>;
      case "resource": return <><rect x="4" y="6" width="16" height="14" rx="2"/><path d="M8 6V3h8v3 M4 11h16 M10 11v3h4v-3"/></>;
      default: return <><circle cx="12" cy="12" r="9"/><path d="M12 11v6 M12 7h.01"/></>;
    }
  })();
  return <svg className="kind-icon" data-kind={kind} viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{body}</svg>;
}
