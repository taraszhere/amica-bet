import type { InputHTMLAttributes, ReactNode, Ref } from "react";

interface Props extends InputHTMLAttributes<HTMLInputElement> {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  inputRef?: Ref<HTMLInputElement>;
  /** A button inside the input, on the right (the show/hide password toggle). */
  trailing?: ReactNode;
}

/** A labelled text input. The error replaces the hint, so the form does not grow twice. */
export function Field({ id, label, hint, error, inputRef, trailing, ...input }: Props) {
  const note = error ?? hint;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className={trailing ? "input-wrap has-trailing" : "input-wrap"}>
        <input id={id} name={id} ref={inputRef} aria-invalid={error ? true : undefined}
          aria-describedby={note ? `${id}-note` : undefined} {...input} />
        {trailing}
      </div>
      {note && <p id={`${id}-note`} className={error ? "field-note error" : "field-note"}>{note}</p>}
    </div>
  );
}
