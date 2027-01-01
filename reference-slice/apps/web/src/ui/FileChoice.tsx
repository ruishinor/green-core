// A file picker in the app's language. The browser's own file input shows its button and "no file chosen"
// in the browser's language (English in a Norwegian app on many devices). The real input stays in the label
// for keyboard, screen readers and touch; the visible button and the chosen file's name are the app's own.
import { forwardRef, useState } from "react";
import { t } from "../i18n.ts";

type Props = { label: string; accept: string; disabled?: boolean } & (
  | { multiple?: false; onFile: (file: File | null, input: HTMLInputElement) => void }
  | { multiple: true; onFiles: (files: File[]) => void; selectionLabel: (count: number) => string }
);

export const FileChoice = forwardRef<HTMLInputElement, Props>(function FileChoice(props, ref) {
  const { label, accept, disabled } = props;
  const [selection, setSelection] = useState<string | number | null>(null);
  return <div className="file-choice">
    <label className="file-button" data-disabled={disabled || undefined}>{label}
      <input ref={ref} type="file" className="visually-hidden-input" accept={accept} disabled={disabled} multiple={props.multiple} onChange={e => {
        if (props.multiple) {
          const files = Array.from(e.currentTarget.files ?? []);
          // Let a failed or interrupted selection fire change again on retry.
          e.currentTarget.value = "";
          if (!files.length) return;
          setSelection(files.length === 1 ? files[0].name : files.length);
          props.onFiles(files);
        } else {
          const file = e.currentTarget.files?.[0] ?? null;
          setSelection(file?.name ?? null);
          props.onFile(file, e.currentTarget);
        }
      }}/></label>
    <span className="meta-line file-choice-name" aria-live="polite">
      {typeof selection === "number" && props.multiple ? props.selectionLabel(selection) : selection ?? t.noFileChosen}
    </span>
  </div>;
});
