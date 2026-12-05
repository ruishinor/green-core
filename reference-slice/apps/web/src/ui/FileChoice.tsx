// A file picker in the app's language. The browser's own file input shows its button and "no file chosen"
// in the browser's language (English in a Norwegian app on many devices). The real input stays in the label
// for keyboard, screen readers and touch; the visible button and the chosen file's name are the app's own.
import { forwardRef, useState } from "react";
import { t } from "../i18n.ts";

export const FileChoice = forwardRef<HTMLInputElement, { label: string; accept: string; disabled?: boolean;
  onFile: (file: File | null, input: HTMLInputElement) => void }>(function FileChoice({ label, accept, disabled, onFile }, ref) {
  const [name, setName] = useState<string | null>(null);
  return <div className="file-choice">
    <label className="file-button" data-disabled={disabled || undefined}>{label}
      <input ref={ref} type="file" className="visually-hidden-input" accept={accept} disabled={disabled} onChange={e => {
        const file = e.currentTarget.files?.[0] ?? null;
        setName(file?.name ?? null);
        onFile(file, e.currentTarget);
      }}/></label>
    <span className="meta-line file-choice-name" aria-live="polite">{name ?? t.noFileChosen}</span>
  </div>;
});
