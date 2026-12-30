import { useEffect, useState } from "react";
import { ChevronDown } from "lucide-react";

export type Reasoning = { text: string; ms: number };

function Staff() {
  return (
    <svg className="staff" viewBox="0 0 120 28" aria-hidden="true">
      <path
        d="M0 6H120 M0 10H120 M0 14H120 M0 18H120 M0 22H120"
        stroke="currentColor"
        strokeWidth="0.8"
        opacity=".36"
      />
      <path
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        d="M10 24C16 30 18 24 15 15L12 6Q11 3 15 1C21 8 5 10 7 18C9 25 21 22 19 16C17 11 9 14 13 18"
      />
      <circle cx="10" cy="24" r="1.6" fill="currentColor" />
      {[34, 57, 87, 110].map((x, i) => (
        <g key={x} transform={`translate(${x} ${[18, 13, 19, 15][i]})`}>
          <g className="scoreNote" style={{ animationDelay: -i * 0.24 + "s" }}>
            <ellipse rx="3" ry="2" transform="rotate(-22)" />
            <path d="M2.6 0V-10" fill="none" />
            {i === 1 ? (
              <>
                <path d="M2 -10L13 -12V-10L2 -8Z" />
                <path d="M13 -12V-2" />
                <ellipse
                  cx="10.4"
                  cy="-2"
                  rx="3"
                  ry="2"
                  transform="rotate(-22 10.4 -2)"
                />
              </>
            ) : (
              i !== 3 && <path d="M2.6 -10Q8 -6 6 -4Q6 -6 2.6 -7Z" />
            )}
          </g>
        </g>
      ))}
    </svg>
  );
}

type Props = {
  defaultOpen: boolean;
} & (
  | { data: Reasoning; initialOverride?: boolean }
  | { since: number; onToggle: (open: boolean) => void }
);

function Timer({ since }: { since: number }) {
  const [, tick] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(timer);
  }, []);
  return <>谱曲中 {Math.max(0, Math.floor((Date.now() - since) / 1000))} s</>;
}

export function ScoreCard(props: Props) {
  const [manual, setManual] = useState(
    "data" in props ? props.initialOverride : undefined,
  );
  const open = manual ?? props.defaultOpen;
  const waiting = "since" in props;
  return (
    <div className={"score" + (waiting ? " waiting" : "")}>
      <button
        type="button"
        className="scoreHead"
        onClick={() => {
          setManual(!open);
          if (waiting) props.onToggle(!open);
        }}
        aria-expanded={open}
      >
        <Staff />
        <span className="scoreTitle">
          {waiting ? (
            <Timer since={props.since} />
          ) : (
            <>谱曲 {Math.max(1, Math.round(props.data.ms / 1000))} s</>
          )}
        </span>
        <ChevronDown size={14} />
      </button>
      {open && (
        <div className="scoreBody">
          {waiting ? (
            <p role="status">正在等待回复…</p>
          ) : (
            props.data.text
              .split(/(?<=[。！？!?；;])|\n+/)
              .map((s) => s.trim())
              .filter(Boolean)
              .map((line, i) => <p key={i}>{line}</p>)
          )}
        </div>
      )}
    </div>
  );
}
