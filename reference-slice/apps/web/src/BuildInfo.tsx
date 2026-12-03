import {t,getLanguage} from "./i18n.ts";
declare const __GC_VERSION__:string;
declare const __GC_BUILD_DATE__:string;
export function BuildInfo(){const date=new Date(__GC_BUILD_DATE__+"T00:00:00Z").toLocaleDateString(getLanguage()==="nb"?"nb-NO":"en-GB",{dateStyle:"short",timeZone:"UTC"});return <span>{t.appVersion} {__GC_VERSION__} · {t.lastUpdated} <time dateTime={__GC_BUILD_DATE__}>{date}</time></span>;}
