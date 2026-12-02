import { useEffect,useState } from "react";
export type ThemePreference="system"|"light"|"dark";
export const THEME_KEY="gc-appearance-v1";
export function readTheme(value:string|null):ThemePreference {
  return value==="dark"||value==="light"?value:"system";
}
export function resolveTheme(pref:ThemePreference,systemDark:boolean):boolean {
  return pref==="system"?systemDark:pref==="dark";
}
export function useAppearance(){
  const [preference,setPreference]=useState<ThemePreference>(()=>{try{return readTheme(localStorage.getItem(THEME_KEY));}catch{return "system";}});
  const [systemDark,setSystemDark]=useState(()=>matchMedia("(prefers-color-scheme: dark)").matches);
  const [failed,setFailed]=useState(false);
  const dark=resolveTheme(preference,systemDark);
  useEffect(()=>{
    const media=matchMedia("(prefers-color-scheme: dark)");
    const update=()=>setSystemDark(media.matches);
    update();media.addEventListener("change",update);
    return()=>media.removeEventListener("change",update);
  },[]);
  useEffect(()=>{document.documentElement.dataset.theme=dark?"dark":"light";},[dark]);
  function choose(next:ThemePreference){
    setPreference(next);
    try{localStorage.setItem(THEME_KEY,next);setFailed(false);}catch{setFailed(true);}
  }
  return {preference,dark,failed,choose};
}
export type Appearance=ReturnType<typeof useAppearance>;
