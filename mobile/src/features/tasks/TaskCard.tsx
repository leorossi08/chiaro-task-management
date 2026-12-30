import { plainText } from "@web/features/tasks/plainText";
import { describeRepeat } from "@web/shared/lib/repeat";
import ArrowRight from "lucide-react-native/icons/arrow-right";
import Calendar from "lucide-react-native/icons/calendar";
import CircleAlert from "lucide-react-native/icons/circle-alert";
import Ellipsis from "lucide-react-native/icons/ellipsis";
import Folder from "lucide-react-native/icons/folder";
import Repeat from "lucide-react-native/icons/repeat";
import Tag from "lucide-react-native/icons/tag";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import type { Task } from "@/data/types";
import { isOverdue } from "@/features/search/filter";
import { useLanguage } from "@/i18n";
import { formatDue } from "@/i18n/format";
import { IconButton } from "@/ui/Button";
import { Text } from "@/ui/Text";
import { useColors } from "@/ui/theme";
import { ChecklistProgress } from "./ChecklistProgress";

interface TaskCardProps {
  task: Task;
  now: Date;
  color: string;
  /** Said where tasks of several projects appear together. */
  projectName?: string;
  /** Adds a button to finish the task, where cards cannot be dragged to another column. */
  onFinish?: () => void;
  /** Inside a list where holding the card lifts it, the list answers the long press. */
  drags?: boolean;
  onOpen: () => void;
  onActions: () => void;
}

export function TaskCard(props: TaskCardProps) {
  const { task, now, color, projectName, onFinish, drags, onOpen, onActions } = props;
  const { t } = useTranslation();
  const colors = useColors();
  const language = useLanguage();
  const overdue = isOverdue(task, now);
  const description = plainText(task.description);
  const done = t("tasks.columns.doneTitle");
  const menu = (
    <IconButton
      icon={Ellipsis}
      label={t("mobile.board.actions", { title: task.title })}
      onPress={onActions}
    />
  );

  return (
    <View
      style={{
        borderWidth: 1,
        borderRadius: 8,
        borderColor: overdue ? colors.dangerLine : `${color}b3`,
        backgroundColor: colors.surface,
      }}
    >
      <View style={{ flexDirection: "row", paddingRight: onFinish ? 0 : 4 }}>
        <Pressable
          role="button"
          aria-label={t("tasks.card.editLabel", { title: task.title })}
          onPress={onOpen}
          onLongPress={drags ? undefined : onActions}
          style={{ flex: 1, padding: 16, paddingBottom: onFinish ? 8 : 16, gap: 6 }}
        >
          <Text font="medium">{task.title}</Text>
          {description ? (
            <Text size={14} color="muted" numberOfLines={2}>
              {description}
            </Text>
          ) : null}
          <ChecklistProgress description={task.description} />
          {task.tags.length > 0 || task.due_at || projectName ? (
            <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 14, rowGap: 4 }}>
              {projectName ? (
                <Detail icon={<Folder size={13} color={colors.subtle} />}>{projectName}</Detail>
              ) : null}
              {task.tags.length > 0 ? (
                <Detail icon={<Tag size={13} color={colors.subtle} />}>
                  {task.tags.join(" · ")}
                </Detail>
              ) : null}
              {task.due_at ? (
                <Detail
                  danger={overdue}
                  icon={
                    overdue ? (
                      <CircleAlert size={13} color={colors.danger} />
                    ) : (
                      <Calendar size={13} color={colors.subtle} />
                    )
                  }
                >
                  {formatDue(task.due_at, language, t("mobile.days", { returnObjects: true }), now)}
                </Detail>
              ) : null}
              {task.repeat ? (
                <Detail icon={<Repeat size={13} color={colors.subtle} />}>
                  {describeRepeat(task.repeat, language, {
                    daily: t("tasks.repeat.daily"),
                    monthly: (day) => t("tasks.repeat.everyDay", { day }),
                  })}
                </Detail>
              ) : null}
            </View>
          ) : null}
        </Pressable>
        {onFinish ? null : menu}
      </View>
      {onFinish ? (
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            paddingLeft: 16,
            paddingRight: 4,
            paddingBottom: 6,
          }}
        >
          <Pressable
            role="button"
            aria-label={t("tasks.card.quickMoveLabel", { title: task.title, column: done })}
            onPress={onFinish}
            style={({ pressed }) => ({
              minHeight: 44,
              flexDirection: "row",
              alignItems: "center",
              gap: 6,
              paddingHorizontal: 12,
              borderWidth: 1,
              borderRadius: 8,
              borderColor: colors.line,
              backgroundColor: pressed ? colors.hover : "transparent",
            })}
          >
            <ArrowRight size={14} color={colors.muted} />
            <Text size={13} font="mono" color="muted">
              {done}
            </Text>
          </Pressable>
          {menu}
        </View>
      ) : null}
    </View>
  );
}

function Detail(props: { icon: React.ReactNode; danger?: boolean; children: string }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 5, flexShrink: 1 }}>
      {props.icon}
      <Text
        size={12.5}
        font="mono"
        color={props.danger ? "danger" : "muted"}
        style={{ flexShrink: 1 }}
      >
        {props.children}
      </Text>
    </View>
  );
}
