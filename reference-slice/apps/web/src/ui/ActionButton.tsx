import { forwardRef } from "react";
import { Button, type ButtonProps } from "react-aria-components";

// One 24-unit grid. Navigation to a stored place and picking a new point are different actions.
const drawings = {
  save: <><path d="M5 3h11l5 5v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path d="M7 3v6h9V3M7 21v-8h10v8M13 5.5v1"/></>,
  show: <><path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2.5"/></>,
  pick: <><circle cx="12" cy="12" r="7.5"/><path d="M12 2v5m0 10v5M2 12h5m10 0h5"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/></>,
  editMap: <><path d="m10 19-1-.4L3 21V6l6-3 6 3 6-3v5M9 3v11"/><path d="m12 21 1-4 6-6 3 3-6 6-4 1Z"/></>,
  copy: <><rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/></>,
  copied: <path d="m5 12 4 4L19 6"/>,
} as const;
type Props = Omit<ButtonProps, "children"> & { icon: keyof typeof drawings; label: string };

export const ActionButton = forwardRef<HTMLButtonElement, Props>(function ActionButton({ icon, label, ...props }, ref) {
  return <Button {...props} ref={ref} data-icon-action={icon} aria-label={label} data-tip={label}>
    <svg aria-hidden="true" focusable="false" width="22" height="22" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{drawings[icon]}</svg>
  </Button>;
});
