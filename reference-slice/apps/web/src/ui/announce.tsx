// One persistent polite and one assertive live region, mounted once (C-10, GC-UX-319).
// Screen readers often miss text inserted together with a new live region, so
// messages go into regions that already exist. Visible notices never move focus.
import { useEffect, useState } from "react";

type Listener = (message: string, urgent: boolean) => void;
const listeners = new Set<Listener>();

/** Announce a short message. Identical repeated messages are announced again. */
export function announce(message: string, urgent = false): void {
  for (const listener of listeners) listener(message, urgent);
}
export const useAnnounce = () => announce;

export function Announcer() {
  const [polite, setPolite] = useState(""), [assertive, setAssertive] = useState("");
  useEffect(() => {
    const frames = new Set<number>();
    const listener: Listener = (message, urgent) => {
      const set = urgent ? setAssertive : setPolite;
      set("");
      const frame = requestAnimationFrame(() => { frames.delete(frame); set(message); });
      frames.add(frame);
    };
    listeners.add(listener);
    return () => { listeners.delete(listener); for (const frame of frames) cancelAnimationFrame(frame); };
  }, []);
  return <>
    <div className="visually-hidden" role="status" aria-live="polite" aria-atomic="true" data-gc-announcer="polite">{polite}</div>
    <div className="visually-hidden" role="alert" aria-live="assertive" aria-atomic="true" data-gc-announcer="assertive">{assertive}</div>
  </>;
}
