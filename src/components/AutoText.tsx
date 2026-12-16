import { useEffect, useLayoutEffect, useRef, useState, type TextareaHTMLAttributes } from "react";

/**
 * Text that saves itself: on blur, and after a short pause in typing.
 * Grows with its content so notes never feel cramped.
 */
export function AutoTextarea({
  value,
  onSave,
  minRows = 2,
  className = "field",
  ...rest
}: {
  value: string | null;
  onSave: (v: string) => void;
  minRows?: number;
  className?: string;
} & Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "value" | "onChange">) {
  const [draft, setDraft] = useState(value ?? "");
  const [focused, setFocused] = useState(false);
  const ref = useRef<HTMLTextAreaElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const lastSaved = useRef(value ?? "");

  useEffect(() => {
    if (!focused) {
      setDraft(value ?? "");
      lastSaved.current = value ?? "";
    }
  }, [value, focused]);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight + 2}px`;
  }, [draft]);

  const flush = (v: string) => {
    clearTimeout(timer.current);
    if (v !== lastSaved.current) {
      lastSaved.current = v;
      onSave(v);
    }
  };

  useEffect(() => () => clearTimeout(timer.current), []);

  return (
    <textarea
      ref={ref}
      rows={minRows}
      className={className}
      value={draft}
      onFocus={() => setFocused(true)}
      onBlur={() => {
        setFocused(false);
        flush(draft);
      }}
      onChange={(e) => {
        const v = e.target.value;
        setDraft(v);
        clearTimeout(timer.current);
        timer.current = setTimeout(() => flush(v), 700);
      }}
      {...rest}
    />
  );
}

/** Single-line text that saves on blur or Enter; Esc reverts. */
export function AutoInput({
  value,
  onSave,
  className = "field",
  allowEmpty = true,
  ...rest
}: {
  value: string | null;
  onSave: (v: string) => void;
  className?: string;
  allowEmpty?: boolean;
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange">) {
  const [draft, setDraft] = useState(value ?? "");
  const [focused, setFocused] = useState(false);
  useEffect(() => {
    if (!focused) setDraft(value ?? "");
  }, [value, focused]);

  const commit = () => {
    const v = draft.trim();
    if (!allowEmpty && v === "") return setDraft(value ?? "");
    if (v !== (value ?? "")) onSave(v);
  };

  return (
    <input
      className={className}
      value={draft}
      onFocus={() => setFocused(true)}
      onBlur={() => {
        setFocused(false);
        commit();
      }}
      onChange={(e) => setDraft(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === "Enter") (e.target as HTMLInputElement).blur();
        if (e.key === "Escape") {
          e.stopPropagation();
          setDraft(value ?? "");
          requestAnimationFrame(() => (e.target as HTMLInputElement).blur());
        }
      }}
      {...rest}
    />
  );
}

/** "Type and press Enter" adder. Stays focused so several items can go in a row. */
export function AddInput({
  onAdd,
  placeholder,
  className = "field",
  autoFocus,
  maxLength = 300,
}: {
  onAdd: (text: string) => void;
  placeholder: string;
  className?: string;
  autoFocus?: boolean;
  maxLength?: number;
}) {
  const [text, setText] = useState("");
  return (
    <input
      className={className}
      placeholder={placeholder}
      value={text}
      autoFocus={autoFocus}
      maxLength={maxLength}
      onChange={(e) => setText(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === "Enter" && text.trim()) {
          e.preventDefault();
          onAdd(text.trim());
          setText("");
        }
      }}
    />
  );
}
