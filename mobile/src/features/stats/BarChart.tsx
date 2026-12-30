import { axisTicks } from "@web/features/stats/summary";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { Text } from "@/ui/Text";
import { useColors } from "@/ui/theme";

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

const HEIGHT = 160;

/** The site's chart. A tap on a bar shows its value; the table below has them all. */
export function BarChart(props: BarChartProps) {
  const { title, summary, bars, color, steps, labelEvery, format, formatTick } = props;
  const colors = useColors();
  const [active, setActive] = useState<string | null>(null);
  const ticks = axisTicks(Math.max(0, ...bars.map((bar) => bar.value)), steps);
  const top = ticks.at(-1) ?? 1;
  const shown = bars.find((bar) => bar.key === active);

  return (
    <View
      style={{
        padding: 16,
        gap: 12,
        borderWidth: 1,
        borderRadius: 8,
        borderColor: colors.line,
        backgroundColor: colors.surface,
      }}
    >
      <View>
        <Text font="medium">{title}</Text>
        <Text size={13} color="muted" aria-live="polite">
          {shown ? `${format(shown.value)} · ${shown.title}` : summary}
        </Text>
      </View>
      <View
        aria-hidden
        importantForAccessibility="no-hide-descendants"
        style={{ height: HEIGHT, marginLeft: 48, marginTop: 6, marginBottom: 22 }}
      >
        {ticks.map((tick) => (
          <View
            key={tick}
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              bottom: (tick / top) * HEIGHT,
              height: 1,
              backgroundColor: colors.line,
            }}
          >
            <Text
              size={11}
              font="mono"
              color="subtle"
              numberOfLines={1}
              style={{ position: "absolute", right: "100%", top: -8, width: 48, paddingRight: 8, textAlign: "right" }}
            >
              {formatTick(tick)}
            </Text>
          </View>
        ))}
        <View style={{ flex: 1, flexDirection: "row" }}>
          {bars.map((bar, index) => (
            <Pressable
              key={bar.key}
              testID="chart-bar"
              onPress={() => setActive(active === bar.key ? null : bar.key)}
              style={{ flex: 1, alignItems: "center", justifyContent: "flex-end", paddingHorizontal: 1 }}
            >
              <View
                style={{
                  width: "100%",
                  maxWidth: 24,
                  height: (bar.value / top) * HEIGHT,
                  borderTopLeftRadius: 4,
                  borderTopRightRadius: 4,
                  backgroundColor: color,
                  opacity: active === null || active === bar.key ? 1 : 0.45,
                }}
              />
              {(bars.length - 1 - index) % labelEvery === 0 ? (
                <Text
                  size={11}
                  font="mono"
                  color="subtle"
                  numberOfLines={1}
                  style={{ position: "absolute", top: "100%", width: 48, paddingTop: 6, textAlign: "center" }}
                >
                  {bar.label}
                </Text>
              ) : null}
            </Pressable>
          ))}
        </View>
      </View>
    </View>
  );
}
