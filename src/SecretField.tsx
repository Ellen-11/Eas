import { useEffect, useId, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import "./secretField.css";

type Props = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  hideLabel?: boolean;
  multiline?: boolean;
};

export function SecretField({
  label,
  value,
  onChange,
  placeholder,
  hideLabel,
  multiline,
}: Props) {
  const [visible, show] = useState(false);
  const id = useId();
  useEffect(() => {
    if (!visible) return;
    const hide = () => show(false);
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("pagehide", hide);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("pagehide", hide);
    };
  }, [visible]);

  const props = {
    id,
    value,
    placeholder,
    "aria-label": hideLabel ? label : undefined,
    autoComplete: "new-password",
    autoCapitalize: "none",
    autoCorrect: "off",
    spellCheck: false,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      onChange(e.currentTarget.value),
  };
  const Icon = visible ? EyeOff : Eye;
  return (
    <div className="secretField">
      {!hideLabel && <label htmlFor={id}>{label}</label>}
      <div className="secretControl">
        {multiline ? (
          <textarea
            {...props}
            rows={3}
            className={visible ? "" : "secretMasked"}
          />
        ) : (
          <input {...props} type={visible ? "text" : "password"} />
        )}
        <button
          type="button"
          aria-label={visible ? "隐藏明文" : "显示明文"}
          aria-description={label}
          aria-controls={id}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => show(!visible)}
        >
          <Icon size={18} strokeWidth={1.25} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
