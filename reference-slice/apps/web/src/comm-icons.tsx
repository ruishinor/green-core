// Icons for messages, help, check-ins and groups. Same drawing style as the rest of the app (24-unit
// grid, 1.8 stroke, round joins, currentColor), so colour always comes from the surrounding text.
import type { ReactNode } from "react";
import type { GroupIcon } from "@gc/domain";

export type CommIconName = "message" | "important" | "check" | "plan" | "help" | "pin" | "people" | "home" | "shield"
  | "lock" | "person" | "chevron" | "done" | "clock" | "phone" | "more" | "plus" | "envelope" | "share" | "sync"
  | "offline" | "alert";

const paths: Record<CommIconName, ReactNode> = {
  message: <path d="M4 5h16v11H9l-5 4Z"/>,
  important: <><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15Z"/><path d="M10 20.5a2 2 0 0 0 4 0"/></>,
  check: <><path d="m3.5 6.5 1.8 1.8 3-3.3M3.5 13.5l1.8 1.8 3-3.3"/><path d="M11 7h9.5M11 14h9.5M11 19.5h9.5"/></>,
  plan: <><rect x="3" y="5" width="15" height="14" rx="2"/><path d="M3 9.5h15M7.5 3v4M13.5 3v4"/><circle cx="17.5" cy="17" r="4.2" fill="var(--bg, #fff)"/><path d="M17.5 15v2.2l1.5 1"/></>,
  help: <><path d="M7 18v-5a5 5 0 0 1 10 0v5"/><path d="M5 18h14v2.5H5Z"/><path d="M12 3v2M4.2 6.2l1.4 1.4M19.8 6.2l-1.4 1.4M2.5 12.5h2M19.5 12.5h2"/></>,
  pin: <><path d="M12 21s7-6.2 7-11.5a7 7 0 0 0-14 0C5 14.8 12 21 12 21Z"/><circle cx="12" cy="9.5" r="2.5"/></>,
  people: <><circle cx="9" cy="8.5" r="3"/><path d="M3.5 19a5.5 5.5 0 0 1 11 0"/><circle cx="16.5" cy="9.5" r="2.5"/><path d="M15.5 14.2A4.6 4.6 0 0 1 21 18.5"/></>,
  home: <><path d="M3.5 11 12 4l8.5 7"/><path d="M5.5 9.5V20h13V9.5"/><path d="M10 20v-5.5h4V20"/></>,
  shield: <path d="M12 3 4.5 6v5.5c0 4.6 3.2 8 7.5 9.5 4.3-1.5 7.5-4.9 7.5-9.5V6Z"/>,
  lock: <><rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/></>,
  person: <><circle cx="12" cy="8.5" r="3.5"/><path d="M5 20a7 7 0 0 1 14 0"/></>,
  chevron: <path d="m9.5 5.5 6.5 6.5-6.5 6.5"/>,
  done: <><circle cx="12" cy="12" r="8.5"/><path d="m8.2 12.2 2.6 2.6 5-5.3"/></>,
  clock: <><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></>,
  phone: <path d="M6.5 3.5h3l1.5 4-2 1.5a11 11 0 0 0 6 6l1.5-2 4 1.5v3a2 2 0 0 1-2 2A16.5 16.5 0 0 1 4.5 5.5a2 2 0 0 1 2-2Z"/>,
  more: <><circle cx="5.5" cy="12" r="1.3" fill="currentColor"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/><circle cx="18.5" cy="12" r="1.3" fill="currentColor"/></>,
  plus: <><circle cx="12" cy="12" r="8.5"/><path d="M12 8v8M8 12h8"/></>,
  envelope: <><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3.5 6 8.5 7 8.5-7"/></>,
  share: <><circle cx="6" cy="12" r="2.5"/><circle cx="17.5" cy="6" r="2.5"/><circle cx="17.5" cy="18" r="2.5"/><path d="m8.2 10.8 7-3.6M8.2 13.2l7 3.6"/></>,
  sync: <><path d="M19.5 9A8 8 0 0 0 5 7.5M4.5 15A8 8 0 0 0 19 16.5"/><path d="M19.5 4v5h-5M4.5 20v-5h5"/></>,
  offline: <><path d="M2.5 9a14 14 0 0 1 5-2.9M11 5.6A14 14 0 0 1 21.5 9M5.5 12.5a9.5 9.5 0 0 1 3.4-2M14 10.6a9.5 9.5 0 0 1 4.5 1.9M9 16a4.5 4.5 0 0 1 6 0"/><circle cx="12" cy="19.3" r="0.9" fill="currentColor"/><path d="m4 3 16 18"/></>,
  alert: <><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5v5.5"/><circle cx="12" cy="16.3" r="0.9" fill="currentColor"/></>,
};

export function CommIcon({ name, size = 20, className }: { name: CommIconName; size?: number; className?: string }) {
  return <svg aria-hidden="true" className={className ? `comm-icon ${className}` : "comm-icon"} width={size} height={size} viewBox="0 0 24 24"
    fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>;
}
export const groupIcon = (icon: GroupIcon | undefined): CommIconName => icon === "home" ? "home" : icon === "shield" ? "shield" : "people";
