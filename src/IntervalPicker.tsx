import { useId } from "react";
import { Check, Clock3 } from "lucide-react";
import "./intervalPicker.css";

const minutes = [0, 1, 10, 30, 60, 180, 360, 720, 1440];

export function formatInterval(value: number) {
  if (!value) return "关闭";
  return value % 60 === 0 ? `${value / 60} 小时` : `${value} 分钟`;
}

export function IntervalPicker({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (minutes: number) => void;
}) {
  // A settings panel can remain mounted behind another panel on Android.
  const group = useId();
  return (
    <fieldset className="intervalPicker">
      <legend>
        <Clock3 size={16} aria-hidden="true" />
        {label}
      </legend>
      <div className="intervalChoices">
        {minutes.map((n) => (
          <label key={n}>
            <input
              type="radio"
              name={group}
              value={n}
              checked={n === value}
              onChange={() => onChange(n)}
            />
            <span>
              {value === n && (
                <Check size={14} strokeWidth={2.6} aria-hidden="true" />
              )}
              {formatInterval(n)}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
