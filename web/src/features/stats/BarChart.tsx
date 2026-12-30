import { useState, type KeyboardEvent } from "react";
import { axisTicks } from "./summary";

export interface Bar {
  key: string;
  /** Short text for the axis. */
  label: string;
  /** Full date or date range. */
  title: string;
  value: number;
}

interface BarChartProps {
  title: string;
  summary: string;
  bars: Bar[];
  color: string;
  steps: number[];
  /** Shows one axis label every n bars, counting back from the last one. */
  labelEvery: number;
  format: (value: number) => string;
  formatTick: (value: number) => string;
}

export function BarChart({
  title,
  summary,
  bars,
  color,
  steps,
  labelEvery,
  format,
  formatTick,
}: BarChartProps) {
  const [active, setActive] = useState<number | null>(null);
  const highest = Math.max(0, ...bars.map((bar) => bar.value));
  const ticks = axisTicks(highest, steps);
  const top = ticks.at(-1) ?? 1;
  const peak = highest > 0 ? bars.findIndex((bar) => bar.value === highest) : -1;
  const shown = active === null ? undefined : bars[active];
  const center = (index: number) => ((index + 0.5) / bars.length) * 100;

  const tickLabels = ticks.map((tick) => ({ tick, text: formatTick(tick) }));
  const maxTickChars = Math.max(1, ...tickLabels.map(({ text }) => text.length));
  const yAxisMargin = `${Math.max(2.5, maxTickChars * 0.52 + 0.75)}rem`;

  function handleKeyDown(event: KeyboardEvent) {
    const last = bars.length - 1;
    const current = active ?? last;
    const next = {
      ArrowLeft: Math.max(0, current - 1),
      ArrowRight: Math.min(last, current + 1),
      Home: 0,
      End: last,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    setActive(next);
  }

  return (
    <figure className="min-w-0 rounded-[8px] border border-line bg-surface p-4">
      <figcaption className="text-sm font-medium text-fg">{title}</figcaption>
      <div
        role="group"
        aria-label={`${title}. ${summary}`}
        tabIndex={0}
        onKeyDown={handleKeyDown}
        onFocus={(event) => {
          if (event.target.matches(":focus-visible")) setActive(bars.length - 1);
        }}
        onBlur={() => setActive(null)}
        onPointerLeave={() => setActive(null)}
        style={{ marginLeft: yAxisMargin }}
        className="relative mt-8 mr-3 mb-6 h-40 rounded-[4px]"
      >
        {tickLabels.map(({ tick, text }) => (
          <div
            key={tick}
            aria-hidden="true"
            className="absolute inset-x-0 border-t border-line"
            style={{ bottom: `${(tick / top) * 100}%` }}
          >
            <span className="absolute right-full -translate-y-1/2 pr-2 font-mono text-[11px] whitespace-nowrap text-subtle">
              {text}
            </span>
          </div>
        ))}

        <div aria-hidden="true" className="absolute inset-0 flex">
          {bars.map((bar, index) => (
            <div
              key={bar.key}
              data-testid="chart-bar"
              onPointerEnter={() => setActive(index)}
              onPointerDown={() => setActive(index)}
              className="relative flex h-full flex-1 items-end justify-center px-px"
            >
              <div
                className="w-full max-w-6 rounded-t-[4px] transition-opacity"
                style={{
                  height: `${(bar.value / top) * 100}%`,
                  backgroundColor: color,
                  opacity: active === null || active === index ? 1 : 0.45,
                }}
              />
              {(bars.length - 1 - index) % labelEvery === 0 ? (
                <span className="absolute top-full left-1/2 -translate-x-1/2 pt-1.5 font-mono text-[11px] whitespace-nowrap text-subtle">
                  {bar.label}
                </span>
              ) : null}
            </div>
          ))}
        </div>

        {peak >= 0 && !shown ? (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute pb-1 font-mono text-[11px] whitespace-nowrap text-muted"
            style={{
              left: `${center(peak)}%`,
              bottom: `${(highest / top) * 100}%`,
              transform: "translateX(-50%)",
            }}
          >
            {formatTick(highest)}
          </span>
        ) : null}

        <div role="status" className="pointer-events-none absolute inset-x-0 bottom-full">
          {shown && active !== null ? (
            <div
              className="absolute bottom-0 mb-1 rounded-[6px] border border-line-strong bg-bg px-2.5 py-1 text-xs whitespace-nowrap"
              // Sliding by the same share keeps the box inside the chart at both ends.
              style={{ left: `${center(active)}%`, transform: `translateX(-${center(active)}%)` }}
            >
              <strong className="font-semibold text-fg">{format(shown.value)}</strong>{" "}
              <span className="text-muted">{shown.title}</span>
            </div>
          ) : null}
        </div>
      </div>
    </figure>
  );
}
