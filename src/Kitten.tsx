import type { Reaction } from "./reactions";

// A shared calico with different poses, expressions and props for each mood.
export function ReactionArt({
  item,
  label = item.name,
}: {
  item: Reaction;
  label?: string;
}) {
  if (item.src)
    return <img className="reactionArt" src={item.src} alt={label} />;
  const id = item.id;
  const sleep = id === "sleep",
    cry = id === "cry",
    peek = id === "peek";
  const happy = id === "laugh" || id === "cheer";
  const fur = "#fffbef",
    ink = "#694539",
    blush = "#ffb6a4";
  const heart = (
    <path
      fill="#f58885"
      stroke="#c96b62"
      strokeWidth="2"
      d="M0 12C-25 -3 -8 -17 0 -7C11 -18 22 -2 0 12Z"
    />
  );
  const star = (
    <path
      fill="#ffd56a"
      stroke="#c28a4a"
      strokeWidth="1.8"
      d="M0 -10Q1 -1 8 0Q1 2 0 10Q-2 1 -8 0Q-1 -1 0 -10Z"
    />
  );
  const raised = id === "hug" || id === "cheer";
  const tilt = sleep
    ? -11
    : peek
      ? 12
      : id === "love"
        ? -7
        : id === "shy"
          ? 6
          : 0;
  return (
    <svg
      className="reactionArt"
      viewBox="0 0 120 120"
      role="img"
      aria-label={label}
      fill={fur}
      stroke={ink}
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ strokeWidth: 3.4 }}
    >
      <ellipse
        cx="59"
        cy="108"
        rx="43"
        ry="5"
        fill="#af796a"
        opacity=".15"
        stroke="none"
      />
      {!peek && <path d="M32 65Q18 89 33 105Q59 114 87 105Q101 83 86 66Z" />}
      <g
        transform={`translate(0 ${peek ? 19 : sleep ? 10 : 0}) rotate(${tilt} 60 56)`}
      >
        <path d="M18 49Q16 12 24 12Q30 10 44 24Q60 20 76 24Q92 9 97 13Q103 16 102 49C119 98 3 98 18 49Z" />
        <path
          fill="#f3c292"
          stroke="none"
          d="M20 49Q18 14 25 14Q29 13 44 26L54 24Q54 44 20 49"
        />
        <path
          fill="#b2998e"
          stroke="none"
          d="M100 47Q100 15 96 15Q94 12 76 26L70 25Q71 42 100 47"
        />
        <path
          fill={blush}
          stroke="none"
          d="M24 35L25 20L36 29ZM85 29L95 20L96 35Z"
        />
        <path
          strokeWidth="2.4"
          d="M22 59L12 57M22 64L13 67M98 59L108 57M98 64L107 67"
        />
        {[-1, 1].map((side) => (
          <g key={side} transform={`translate(60 0) scale(${side} 1)`}>
            <ellipse
              fill={blush}
              stroke="none"
              cx="26"
              cy="62"
              rx={id === "shy" ? 15 : 9}
              ry={id === "shy" ? 8 : 5}
            />
            <path stroke="#ec8a78" strokeWidth="1.6" d="M25 60l-2 4m8-4l-2 4" />
            {sleep ? (
              <path d="M13 54q7 6 13 -1" />
            ) : happy || id === "hug" ? (
              <path d="M12 54q7 -11 14 -1" />
            ) : id === "shy" ? (
              <path d="M12 50l12 5l-12 3" />
            ) : (
              <g>
                <ellipse
                  cx="19"
                  cy="52"
                  rx={cry ? 8 : 5.1}
                  ry={cry ? 9 : 6.5}
                  stroke="none"
                  fill={ink}
                />
                <circle
                  cx="17"
                  cy="49"
                  r={cry ? 3.6 : 1.9}
                  stroke="none"
                  fill="white"
                />
                {cry && (
                  <>
                    <path strokeWidth="2.5" d="M13 37l8 3" />
                    <path
                      fill="#a5def1"
                      stroke="#80b8d0"
                      strokeWidth="1.5"
                      d="M14 58q5 3 11 -1v14q-5 9 -10 0Z"
                    />
                  </>
                )}
              </g>
            )}
          </g>
        ))}
        {happy ? (
          <path fill="#f79588" d="M51 59Q60 63 69 59C68 76 52 76 51 59Z" />
        ) : cry ? (
          <path d="M55 66q5 -6 10 0" />
        ) : peek ? (
          <ellipse cx="60" cy="62" rx="3" ry="4" fill="#ef907c" />
        ) : (
          <path d="M53 60q3 6 7 0q4 6 7 0" />
        )}
      </g>
      {id === "love" && <g transform="translate(60 89) scale(1.9)">{heart}</g>}
      {sleep && (
        <>
          <path fill="#b9d6df" d="M16 93Q45 83 74 90T107 95L106 109H14Z" />
          <path
            stroke="#8483aa"
            strokeWidth="4"
            fill="none"
            d="M74 22h10l-9 10h10M91 7h15L92 21h16"
          />
        </>
      )}
      {peek && (
        <>
          <path strokeWidth="4" d="M8 96H112" />
          <path
            stroke="#bc774c"
            strokeWidth="5"
            fill="none"
            d="M21 16C24 5 42 8 34 19L28 24M27 32h.2"
          />
        </>
      )}
      {[-1, 1].map((side) => (
        <g key={side} transform={`translate(60 0) scale(${side} 1)`}>
          {raised ? (
            <g
              transform={`translate(42 ${id === "cheer" ? 65 : 79}) rotate(27)`}
            >
              <rect x="-11" y="-17" width="22" height="39" rx="11" />
              <path
                fill={blush}
                stroke="none"
                d="M-6 1Q0 -11 6 1Q7 7 0 5Q-7 7 -6 1"
              />
              <path stroke={blush} d="M-6 -7v1M0 -10v1M6 -7v1" />
            </g>
          ) : (
            <ellipse
              cx={id === "shy" ? 21 : 26}
              cy={id === "shy" ? 77 : peek ? 96 : sleep ? 95 : 90}
              rx="11"
              ry={peek ? 8 : 12}
            />
          )}
          {happy && (
            <g transform={`translate(46 ${side > 0 ? 14 : 28})`}>{star}</g>
          )}
          {(id === "love" || id === "hug") && (
            <g
              transform={`translate(50 ${side > 0 ? 16 : 27}) rotate(19) scale(.62)`}
            >
              {heart}
            </g>
          )}
          {id === "shy" && <path stroke="#e4867f" d="M46 35l7 -5M47 41l9 -1" />}
          {id === "cheer" && (
            <path stroke="#e9955e" strokeWidth="4" d="M40 94l12 5M43 87l12 1" />
          )}
        </g>
      ))}
      {id === "laugh" && <g transform="translate(60 94) scale(.8)">{star}</g>}
    </svg>
  );
}
