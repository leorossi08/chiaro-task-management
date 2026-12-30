import i18n from "i18next";
import { FlexWidget, ListWidget, TextWidget } from "react-native-android-widget";
import type { Colors } from "@/ui/theme";

/** What the circle beside a task asks for. */
export const FINISH = "FINISH";

interface Line {
  id: string;
  title: string;
  due: string;
  overdue: boolean;
}

export type WidgetContent =
  | { state: "signedOut" }
  | { state: "locked"; count: number }
  | { state: "tasks"; count: number; lines: Line[] };

const open = (path: string) => ({
  clickAction: "OPEN_URI" as const,
  clickActionData: { uri: `chiaro://${path}` },
});

const REGULAR = "Inter-Regular";
const SEMIBOLD = "Inter-SemiBold";
const hex = (color: string) => color as `#${string}`;

/** The tasks that are late and the ones for today, on the home screen. */
export function TodayWidget({ content, colors }: { content: WidgetContent; colors: Colors }) {
  const message = messageOf(content);
  return (
    <FlexWidget
      style={{
        width: "match_parent",
        height: "match_parent",
        padding: 12,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: hex(colors.line),
        backgroundColor: hex(colors.bg),
      }}
    >
      <FlexWidget
        style={{ width: "match_parent", flexDirection: "row", alignItems: "center" }}
      >
        <FlexWidget
          {...open("calendar")}
          style={{ flex: 1, height: 44, flexDirection: "row", alignItems: "center" }}
        >
          <TextWidget
            text={i18n.t("mobile.calendar.today")}
            style={{ fontFamily: SEMIBOLD, fontSize: 18, color: hex(colors.fg) }}
          />
          <TextWidget
            text={content.state === "signedOut" ? "" : String(content.count)}
            style={{ fontFamily: REGULAR, fontSize: 16, marginLeft: 8, color: hex(colors.muted) }}
          />
        </FlexWidget>
        {content.state === "signedOut" ? null : (
          <FlexWidget
            {...open("task")}
            accessibilityLabel={i18n.t("mobile.widget.add")}
            style={{
              width: 44,
              height: 44,
              borderRadius: 22,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: hex(colors.fg),
            }}
          >
            <TextWidget
              text="+"
              allowFontScaling={false}
              style={{ fontFamily: REGULAR, fontSize: 24, color: hex(colors.bg) }}
            />
          </FlexWidget>
        )}
      </FlexWidget>
      {content.state === "tasks" && content.lines.length > 0 ? (
        <ListWidget>
          {content.lines.map((line) => (
            <TaskLine key={line.id} line={line} colors={colors} />
          ))}
        </ListWidget>
      ) : (
        <FlexWidget
          clickAction="OPEN_APP"
          style={{
            flex: 1,
            width: "match_parent",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <TextWidget
            text={message}
            style={{
              fontFamily: REGULAR,
              fontSize: 14,
              textAlign: "center",
              color: hex(colors.muted),
            }}
          />
        </FlexWidget>
      )}
    </FlexWidget>
  );
}

function messageOf(content: WidgetContent): string {
  if (content.state === "signedOut") return i18n.t("mobile.widget.signIn");
  return content.count === 0 ? i18n.t("mobile.calendar.free") : i18n.t("mobile.widget.locked");
}

function TaskLine({ line, colors }: { line: Line; colors: Colors }) {
  return (
    <FlexWidget style={{ width: "match_parent", flexDirection: "row", alignItems: "center" }}>
      <FlexWidget
        clickAction={FINISH}
        clickActionData={{ id: line.id }}
        accessibilityLabel={i18n.t("mobile.widget.finish", { title: line.title })}
        style={{ width: 44, height: 48, alignItems: "center", justifyContent: "center" }}
      >
        <FlexWidget
          style={{
            width: 22,
            height: 22,
            borderRadius: 11,
            borderWidth: 2,
            borderColor: hex(line.overdue ? colors.danger : colors.subtle),
          }}
        />
      </FlexWidget>
      <FlexWidget
        {...open(`task?id=${line.id}`)}
        style={{ flex: 1, height: 48, justifyContent: "center", paddingLeft: 4 }}
      >
        <TextWidget
          text={line.title}
          maxLines={1}
          truncate="END"
          style={{ fontFamily: REGULAR, fontSize: 15, color: hex(colors.fg) }}
        />
        <TextWidget
          text={line.due}
          maxLines={1}
          style={{
            fontFamily: REGULAR,
            fontSize: 12,
            color: hex(line.overdue ? colors.danger : colors.muted),
          }}
        />
      </FlexWidget>
    </FlexWidget>
  );
}
