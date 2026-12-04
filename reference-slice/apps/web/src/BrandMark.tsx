import { t } from "./i18n.ts";
// Product mark from docs/assets/brand/icon.svg, on a light tile so it reads in both themes.
export function BrandMark() {
  return <div className="brand">
    <svg className="brand-icon" aria-hidden="true" viewBox="0 0 512 512" width="36" height="36">
      <rect width="512" height="512" rx="96" fill="#ffffff"/>
      <g fill="none" stroke="#064F37" strokeWidth="26"><path d="M218 130 130 218 M294 130 382 218 M382 294 294 382 M218 382 130 294"/></g>
      <g fill="#064F37"><circle cx="92" cy="256" r="49"/><circle cx="420" cy="256" r="49"/><path d="M153 252 Q145 256 153 260 L222 283 Q208 256 222 229Z"/><path d="M359 252 Q367 256 359 260 L290 283 Q304 256 290 229Z"/></g>
      <g fill="#45934F"><circle cx="256" cy="92" r="49"/><circle cx="256" cy="420" r="49"/><circle cx="256" cy="256" r="28"/><path d="M252 153 Q256 145 260 153 L283 222 Q256 208 229 222Z"/><path d="M252 359 Q256 367 260 359 L283 290 Q256 304 229 290Z"/></g>
    </svg>
    <div className="brand-text"><strong className="brand-name">CoRe Awareness</strong><span className="brand-tagline">{t.brandTagline}</span></div>
  </div>;
}
