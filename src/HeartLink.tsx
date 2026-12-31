import { useId, useState } from "react";
import { Check } from "lucide-react";
import { Avatar } from "./avatar";
import { hearts, type HeartStyle } from "./hearts";
import type { Listening } from "./listening";
import { useSwipeBack } from "./useSwipeBack";

// All dashes end at 30. A single inherited offset moves them together,
// with the longest, faintest stroke trailing behind the short bright tip.
const trail = [
  [30, 0.07],
  [25, 0.1],
  [20, 0.14],
  [16, 0.19],
  [12, 0.23],
  [8, 0.32],
  [5, 0.42],
  [2, 0.62],
];

// The mist pattern repeats every 100 units, exactly one sweep. Its wider
// strokes survive the loop boundary while the sharp tip starts over.
const mist = [
  [83, 5.2, 0.05],
  [74, 4.6, 0.07],
  [63, 4, 0.09],
  [52, 3.6, 0.11],
  [40, 3, 0.14],
  [26, 2.6, 0.16],
];

// Normalize the two different pen lengths to the same animation distance.
// The highlights reach the two ends of the heart at the same instant.
function HeartLink({
  heart,
  sample = false,
}: {
  heart: HeartStyle;
  sample?: boolean;
}) {
  const thread = useId();
  const outline = heart.outline.map((d, index) => (
    <path key={index} d={d} pathLength="50" />
  ));
  const sides = (
    <>
      <path d={heart.left} pathLength="50" />
      <path d={heart.right} pathLength="50" />
    </>
  );
  return (
    <svg
      className={sample ? "heartSample" : "heartLink"}
      data-heart={heart.name}
      viewBox={sample ? "10 -4 134 50" : "0 0 154 42"}
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <defs>
        <linearGradient
          id={thread}
          x1="0"
          x2="154"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#dbfff7" stopOpacity=".04" />
          <stop offset=".2" stopColor="#d9fff6" stopOpacity=".84" />
          <stop offset=".36" stopColor="#f3fcff" />
          <stop offset=".46" stopColor="#adddff" stopOpacity=".45" />
          <stop offset=".54" stopColor="#adddff" stopOpacity=".45" />
          <stop offset=".64" stopColor="#f3fcff" />
          <stop offset=".8" stopColor="#d9fff6" stopOpacity=".84" />
          <stop offset="1" stopColor="#dbfff7" stopOpacity=".04" />
        </linearGradient>
      </defs>
      <g className="pulseTrace" stroke={`url(#${thread})`}>
        {sides}
      </g>
      {!sample && (
        <g className="pulseMist" strokeLinecap="butt">
          {mist.map(([length, width, opacity]) => (
            <g
              key={length}
              strokeDasharray={`0 ${83 - length} ${length} 17`}
              strokeWidth={width}
              opacity={opacity}
            >
              {sides}
            </g>
          ))}
        </g>
      )}
      {!sample && (
        <g className="pulseLight" stroke="#f8fdff" strokeLinecap="butt">
          {trail.map(([length, opacity]) => (
            <g
              key={length}
              strokeDasharray={`0 ${30 - length} ${length} 110`}
              opacity={opacity}
            >
              {sides}
            </g>
          ))}
          <g className="pulseTip" strokeWidth="2.6" strokeDasharray="0 28 2 110">
            {sides}
          </g>
        </g>
      )}
      <g className="pulseHeart" stroke="#c4e9ff">
        {outline}
      </g>
      {!sample && (
        <>
          <g className="heartMist">{outline}</g>
          <g className="heartGlow" stroke="#d1efff">
            {outline}
          </g>
        </>
      )}
    </svg>
  );
}

function HeartPicker({
  selected,
  preview,
  cancel,
  apply,
}: {
  selected: HeartStyle;
  preview: (heart: HeartStyle) => void;
  cancel: () => void;
  apply: () => void;
}) {
  const swipeBack = useSwipeBack(cancel);
  return (
    <div
      ref={swipeBack}
      className="listenScrim heartScrim"
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.stopPropagation();
          cancel();
        }
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) cancel();
      }}
    >
      <div
        className="listenSheet heartSheet"
        role="dialog"
        aria-modal="true"
        aria-label="心动连线"
      >
        <header>
          <button onClick={cancel}>取消</button>
          <h3>心动连线</h3>
          <button onClick={apply}>完成</button>
        </header>
        <div className="heartStyles">
          {hearts.map((heart, i) => (
            <button
              key={heart.name}
              aria-pressed={heart === selected}
              autoFocus={heart === selected}
              onClick={() => preview(heart)}
            >
              <HeartLink heart={heart} sample />
              <span>
                <b aria-hidden="true">0{i + 1}</b>
                {heart.name}
              </span>
              {heart === selected && <Check size={15} aria-hidden="true" />}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export function useHeartPicker({
  heart,
  setHeart,
}: Pick<Listening, "heart" | "setHeart">) {
  const [preview, select] = useState<HeartStyle>();
  const cancel = () => select(undefined);
  return {
    heart: preview ?? heart,
    open: () => select(heart),
    cancel,
    picker: preview && (
      <HeartPicker
        selected={preview}
        preview={select}
        cancel={cancel}
        apply={() => {
          setHeart(preview);
          cancel();
        }}
      />
    ),
  };
}

export function LinkedAvatars({
  heart,
  chooseHeart,
  profile,
  size = 58,
}: {
  heart: HeartStyle;
  chooseHeart: () => void;
  profile?: (id: number) => void;
  size?: number;
}) {
  return (
    <div className="duetFaces">
      <Avatar owner={-1} plain size={size} onProfile={profile} />
      <button
        type="button"
        className="chooseHeart"
        aria-label="心动连线"
        aria-haspopup="dialog"
        title="选择心动连线"
        onClick={chooseHeart}
      >
        <HeartLink heart={heart} />
      </button>
      <Avatar owner={0} plain size={size} onProfile={profile} />
    </div>
  );
}
