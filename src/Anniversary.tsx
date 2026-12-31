import { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, ChevronLeft, ChevronRight, X } from "lucide-react";
import { useSwipeBack } from "./useSwipeBack";
import "./anniversary.css";

type Props = {
  value: string;
  today: string;
  onChange: (date: string) => void;
};

type Mode = "day" | "month" | "year";

function Calendar({
  value,
  today,
  onChange,
  dismiss,
}: Props & { dismiss: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const swipeBack = useSwipeBack(dismiss);
  const [mode, setMode] = useState<Mode>("day");
  const [month, setMonth] = useState((value || today).slice(0, 7));
  const [year, number] = month.split("-").map(Number);
  const yearStart = Math.floor((year - 1) / 12) * 12 + 1;
  const lastYear = Number(today.slice(0, 4));
  const heading =
    mode === "day"
      ? year + "年" + number + "月"
      : mode === "month"
        ? year + "年"
        : yearStart + " – " + (yearStart + 11);
  const step = mode === "day" ? 1 : mode === "month" ? 12 : 144;
  const unit = mode === "day" ? "个月" : mode === "month" ? "年" : "组年份";

  useLayoutEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);

  function browse(y: number, m: number, next: Mode) {
    const target =
      String(y).padStart(4, "0") + "-" + String(m).padStart(2, "0");
    setMonth(target > today ? today.slice(0, 7) : target);
    setMode(next);
  }

  function shift(delta: number) {
    const index = year * 12 + number - 1 + delta;
    browse(Math.floor(index / 12), (index % 12) + 1, mode);
  }

  function choose(date: string) {
    if (date > today) return;
    if (date !== value) onChange(date);
    dismiss();
  }

  // Date-only strings use UTC throughout, so DST never shifts a calendar cell.
  const first = new Date(month + "-01");
  const offset = (first.getUTCDay() + 6) % 7;
  const end = new Date(first);
  end.setUTCMonth(end.getUTCMonth() + 1, 0);
  const count = Math.ceil((offset + end.getUTCDate()) / 7) * 7;

  return createPortal(
    <dialog
      ref={dialog}
      aria-label="选择纪念日"
      className="anniversaryCalendar"
      onCancel={(e) => {
        e.preventDefault();
        dismiss();
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") e.stopPropagation();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) dismiss();
      }}
    >
      <div ref={swipeBack} className="calendarPane">
        <div className="calendarTop">
          <button
            aria-live="polite"
            onClick={() =>
              setMode(
                mode === "day" ? "month" : mode === "month" ? "year" : "day",
              )
            }
          >
            {heading}
            <ChevronDown size={16} />
          </button>
          <button
            aria-label={"上一" + unit}
            disabled={
              mode === "year"
                ? yearStart === 1
                : mode === "month"
                  ? year === 1
                  : month === "0001-01"
            }
            onClick={() => shift(-step)}
          >
            <ChevronLeft size={19} />
          </button>
          <button
            aria-label={"下一" + unit}
            disabled={
              mode === "year"
                ? yearStart + 12 > lastYear
                : mode === "month"
                  ? year >= lastYear
                  : month >= today.slice(0, 7)
            }
            onClick={() => shift(step)}
          >
            <ChevronRight size={19} />
          </button>
          <button aria-label="关闭日历" onClick={dismiss}>
            <X size={18} />
          </button>
        </div>
        {mode === "day" ? (
          <div className="calendarDays">
            {Array.from("一二三四五六日").map((day) => (
              <span key={day}>{day}</span>
            ))}
            {Array.from({ length: count }, (_, i) => {
              const cell = new Date(first);
              cell.setUTCDate(i - offset + 1);
              const date = cell.toISOString().slice(0, 10);
              const day = cell.getUTCDate();
              if (!date.startsWith(month))
                return (
                  <span key={i} aria-hidden="true">
                    {day}
                  </span>
                );
              return (
                <button
                  key={date}
                  aria-label={year + "年" + number + "月" + day + "日"}
                  aria-current={today === date ? "date" : undefined}
                  aria-pressed={date === value}
                  disabled={date > today}
                  onClick={() => choose(date)}
                >
                  <span>{day}</span>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="calendarPeriods" key={mode}>
            {Array.from({ length: 12 }, (_, i) => {
              const y = mode === "year" ? yearStart + i : year;
              const m = mode === "year" ? 1 : i + 1;
              return (
                <button
                  key={i}
                  disabled={
                    y > lastYear ||
                    (y === lastYear && m > Number(today.slice(5, 7)))
                  }
                  aria-pressed={mode === "year" ? y === year : m === number}
                  onClick={() =>
                    browse(
                      y,
                      mode === "year" ? number : m,
                      mode === "year" ? "month" : "day",
                    )
                  }
                >
                  <span>{mode === "year" ? y + "年" : m + "月"}</span>
                </button>
              );
            })}
          </div>
        )}
        <div className="calendarBottom">
          <button disabled={!value} onClick={() => choose("")}>
            清除
          </button>
          <button onClick={() => choose(today)}>今天</button>
        </div>
      </div>
    </dialog>,
    document.body,
  );
}

export function Anniversary(props: Props) {
  const [open, setOpen] = useState(false);
  const { value, today } = props;
  return (
    <>
      <button
        type="button"
        className="anniversaryDate"
        aria-haspopup="dialog"
        aria-expanded={open}
        title={value || "设置纪念日"}
        onClick={() => setOpen(true)}
      >
        {value ? (
          <span>
            在一起
            <b>{1 + (Date.parse(today) - Date.parse(value)) / 86400000}</b>天
          </span>
        ) : (
          <span>设置纪念日</span>
        )}
      </button>
      {open && <Calendar {...props} dismiss={() => setOpen(false)} />}
    </>
  );
}
