import { useRef, useState } from "react";
import { BookOpen, Droplet, Footprints, RotateCcw } from "lucide-react";

const examples = [
  { name: "Reading", icon: BookOpen, hue: 256 },
  { name: "Walking", icon: Footprints, hue: 163 },
  { name: "Water", icon: Droplet, hue: 209 },
];

const heights = [7, 14, 24, 39, 60];
const days = Array.from({ length: 70 }, (_, index) => {
  const week = Math.floor(index / 7);
  const row = index % 7;
  return { index, x: 38 + (week + row) * 36, y: 88 + (9 - week + row) * 20 };
}).sort((a, b) => a.y - b.y);

function exampleDays(seed: number) {
  return Array.from({ length: 70 }, (_, i) => {
    const n = Math.sin((i + seed * 70) * 41.7) * 1000;
    const value = n - Math.floor(n);
    if (value < 0.53 - i / 210) return 0;
    return Math.min(4, Math.ceil((0.4 + i / 110) * value * 4));
  });
}

// An orthographic projection. Draw the rear rows first so raised days occlude
// their neighbours. Reuse five bevelled shapes across the whole board.
function TileFaces() {
  return (
    <defs>
      {heights.map((height, level) => {
        return (
          <g id={`tile-${level}`} key={level}>
            <path d={`M-32 0 V${height} Q-32 ${height+3} -28 ${height+5} l24 13 q4 2 8 0 l24 -13 q4 -2 4 -5 V0 Z`} />
            <path d={`M-32 0 V${height} Q-32 ${height+3} -28 ${height+5} l24 13 q4 2 8 0 l24 -13 q4 -2 4 -5 V0 Z`} fill="url(#edge)" />
            <path d="M-28 -4 L-5 -17 Q0 -19 5 -17 L28 -4 Q36 0 28 4 L5 17 Q0 19 -5 17 L-28 4 Q-36 0 -28 -4Z" />
            <path d="M-28 -4 L-5 -17 Q0 -19 5 -17 L28 -4 Q36 0 28 4 L5 17 Q0 19 -5 17 L-28 4 Q-36 0 -28 -4Z" fill="url(#cap)" stroke="white" strokeOpacity=".32" strokeWidth="1.25" />
            {level === 4 && <path d="M-11 -1 L-1 5 12 -5" stroke="white" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" fill="none" />}
          </g>
        );
      })}
      <linearGradient id="cap" x2=".65" y2="1">
        <stop stopColor="white" stopOpacity=".42" />
        <stop offset="1" stopColor="white" stopOpacity="0" />
      </linearGradient>
      <linearGradient id="edge">
        <stop stopColor="#130937" stopOpacity=".32" />
        <stop offset=".46" stopColor="#130937" stopOpacity=".12" />
        <stop offset=".54" stopColor="#130937" stopOpacity=".43" />
        <stop offset="1" stopColor="#130937" stopOpacity=".52" />
      </linearGradient>
    </defs>
  );
}

export function ActivityBoard() {
  const [sample, setSample] = useState(0);
  const [boards, setBoards] = useState(() => examples.map((_, i) => exampleDays(i)));
  const [cursor, setCursor] = useState(69);
  const mouseStroke = useRef(false);
  const stroke = useRef<number | null>(null);
  const levels = boards[sample];
  const { name, hue } = examples[sample];

  function paint(index: number, value: number) {
    setBoards(prev => prev.map((board, i) =>
      i === sample ? board.map((level, j) => j === index ? value : level) : board
    ));
  }

  return (
    <figure className="demo">
      <svg viewBox="0 0 616 424" role="group" aria-label={`${name} demo, ten weeks. Use arrow keys to move and Enter to toggle a day.`}
        onPointerLeave={() => stroke.current = null}
        onPointerCancel={() => stroke.current = null}
        onPointerUp={() => stroke.current = null}>
        <TileFaces />
        {days.map(({ index, x, y }) => {
          const level = levels[index];
          const lift = heights[level];
          return (
            <g key={index} transform={`translate(${x} ${y})`}
              className="day" role="button" tabIndex={index === cursor ? 0 : -1}
              aria-label={`Day ${index + 1}, ${levels[index]} check-ins`} aria-pressed={level > 0}
              onFocus={() => setCursor(index)}
              onKeyDown={event => {
                const step = { ArrowLeft: -7, ArrowRight: 7, ArrowUp: -1, ArrowDown: 1 }[event.key];
                if (step) {
                  event.preventDefault();
                  event.currentTarget.ownerSVGElement?.querySelector<SVGGElement>(`[data-index="${index + step}"]`)?.focus();
                } else if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  paint(index, level ? 0 : 4);
                }
              }}
              data-index={index}
              onPointerDown={event => {
                mouseStroke.current = event.pointerType === "mouse";
                if (event.button !== 0 || !mouseStroke.current) return;
                stroke.current = level ? 0 : 4;
                paint(index, stroke.current);
              }}
              onPointerMove={event => {
                if (event.buttons === 1 && stroke.current !== null && level !== stroke.current) paint(index, stroke.current);
              }}
              onClick={event => {
                if (event.detail === 0 || !mouseStroke.current)
                  paint(index, level ? 0 : 4);
              }}>
              <use href={`#tile-${level}`} y={-lift}
                fill={level ? `hsl(${hue} 92% ${93 - level * 8}%)` : "var(--empty)"} />
            </g>
          );
        })}
      </svg>
      <figcaption>
        <div className="samples">
          {examples.map(({ name, icon: Icon }, i) => (
            <button key={name} aria-pressed={sample === i} onClick={() => setSample(i)}>
              <Icon size={16} />{name}
            </button>
          ))}
          <button aria-label="Reset example" onClick={() => setBoards(prev => prev.map((board, i) => i === sample ? exampleDays(i) : board))}>
            <RotateCcw size={15} />
          </button>
        </div>
        <p><span aria-live="polite">{levels.filter(Boolean).length} of 70 days</span> · Tap a tile to try it</p>
      </figcaption>
    </figure>
  );
}
