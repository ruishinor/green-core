import {useState} from "react";
import type { ReactNode, RefObject } from "react";
import { Button,Dialog,DialogTrigger,Popover } from "react-aria-components";
import type { Appearance,ThemePreference } from "./appearance.ts";
import {t, type Language} from "./i18n.ts";
import { BuildInfo } from "./BuildInfo.tsx";
import {HelpHint} from "./HelpHint.tsx";
import {CloseButton} from "./ui/CloseButton.tsx";
export function ThemeIcon({dark}:{dark:boolean}){
 return <svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
 {dark?<><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M19 5l-1.5 1.5m-11 11L5 19"/></>:<path d="M20 15.5A8.5 8.5 0 0 1 8.5 4 8.5 8.5 0 1 0 20 15.5Z"/>}
 </svg>;
}
export function SettingsPanel({appearance,language,languageFailed,changeLanguage,disabled=false,triggerRef,onSources,isOpen,onOpenChange,workspace,homeFocus,account}:{account?:ReactNode;workspace?:ReactNode;homeFocus?:ReactNode;appearance:Appearance; language:Language; languageFailed:boolean; changeLanguage:(value:Language)=>void; disabled?:boolean; triggerRef?:RefObject<HTMLButtonElement|null>; onSources?:()=>void;isOpen:boolean;onOpenChange:(open:boolean)=>void}){
 const [aboutOpen,setAboutOpen]=useState(false);
 return <DialogTrigger isOpen={isOpen} onOpenChange={onOpenChange}>
  <Button ref={triggerRef} className="ghost settings-trigger" aria-label={t.settings} isDisabled={disabled}><svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"><path d="M10 2h4l.7 3 2 .9 2.7-1.6 2.8 2.8-1.6 2.7.9 2 3 .7v4l-3 .7-.9 2 1.6 2.7-2.8 2.8-2.7-1.6-2 .9-.7 3h-4l-.7-3-2-.9-2.7 1.6L2 21l1.6-2.7-.9-2L0 15.5v-4l2.7-.7.9-2L2 6.1l2.8-2.8 2.7 1.6 2-.9Z" transform="translate(2 1) scale(.83)"/><circle cx="12" cy="12" r="3"/></svg></Button>
  <Popover className="react-aria-Popover settings-popover" placement="bottom end"><Dialog className="details settings-panel" aria-label={t.settings}>
   {({close})=><>
    <div className="dialog-head"><h2>{t.settings}</h2><CloseButton onPress={close}/></div>
    {workspace&&<section className="gc-section settings-workspace" aria-labelledby="settings-workspace-title"><div className="section-head"><h3 id="settings-workspace-title">{t.workspaceMenuHeading}</h3></div>{workspace}</section>}
    {account}
    {homeFocus}
    <section className="gc-section settings-look" aria-labelledby="settings-look-title"><div className="section-head"><h3 id="settings-look-title">{t.languageAndLook}</h3></div>
    <label>{t.language}<select aria-label={t.language} value={language} onChange={e=>changeLanguage(e.target.value as Language)}><option value="nb" lang="nb">Norsk bokmål</option><option value="en" lang="en">English</option></select></label>
    {languageFailed&&<p role="alert">{t.languageFailed}</p>}
    <HelpHint label={t.appearance} text={t.appearanceScope}>
     <label>{t.appearance}<select aria-label={t.appearance} value={appearance.preference} onChange={e=>appearance.choose(e.target.value as ThemePreference)}>
      {(["system","light","dark"] as const).map(value=><option key={value} value={value}>{t.themes[value]}</option>)}
     </select></label>
    </HelpHint>
    {appearance.failed&&<p role="alert">{t.appearanceFailed}</p>}
    </section>
    <section className="gc-section settings-faq" aria-labelledby="settings-faq-title"><div className="section-head"><h3 id="settings-faq-title">{t.faq}</h3></div>
    {t.faqEntries.map(([question,answer])=><details key={question}><summary>{question}</summary><p>{answer}</p></details>)}
    <details open={aboutOpen} onToggle={e=>setAboutOpen(e.currentTarget.open)}><summary>{t.aboutApp}</summary><p>{t.aboutDescription}</p><p className="about-build"><BuildInfo/></p>{onSources&&<Button onPress={()=>{setAboutOpen(true);onSources();}}>{t.officialSources}</Button>}</details>
    </section>
   </>}
  </Dialog></Popover>
 </DialogTrigger>;
}
