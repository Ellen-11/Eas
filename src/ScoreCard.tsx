import { useEffect, useState } from "react";
import { ChevronDown } from "lucide-react";

export type Reasoning = { text: string; ms: number };

const NOTES = ["♪", "♫", "♪", "♩"];

function split(text: string): string[] {
  return text
    .split(/(?<=[。！？!?；;])|\n+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function Staff() {
  return (
    <span className="staff" aria-hidden="true">
      <span className="clef">𝄞</span>
      {NOTES.map((n, i) => (
        <span
          key={i}
          className="note"
          style={{ left: 30 + i * 16, animationDelay: -i * 0.24 + "s" }}
        >
          {n}
        </span>
      ))}
    </span>
  );
}

export function ScoreCard({ data }: { data: Reasoning }) {
  const [open, setOpen] = useState(true);
  const lines = split(data.text);
  return (
    <div className={"score" + (open ? " open" : "")}>
      <button
        type="button"
        className="scoreHead"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
      >
        <Staff />
        <span className="scoreTitle">
          谱曲 {Math.max(1, Math.round(data.ms / 1000))} s
        </span>
        <ChevronDown size={14} />
      </button>
      <div className="scoreBody" hidden={!open}>
        {lines.map((line, i) => (
          <p key={i} style={{ animationDelay: i * 0.07 + "s" }}>
            {line}
          </p>
        ))}
      </div>
    </div>
  );
}

export function ScoreWaiting({ since }: { since: number }) {
  const [, tick] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(timer);
  }, []);
  const seconds = Math.max(0, Math.floor((Date.now() - since) / 1000));
  return (
    <div className="score open waiting" role="status" aria-label="正在思考">
      <div className="scoreHead">
        <Staff />
        <span className="scoreTitle">谱曲中 {seconds} s</span>
      </div>
    </div>
  );
}
