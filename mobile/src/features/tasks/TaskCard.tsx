import { plainText } from "@web/features/tasks/plainText";
import ArrowRight from "lucide-react-native/icons/arrow-right";
import Calendar from "lucide-react-native/icons/calendar";
import CircleAlert from "lucide-react-native/icons/circle-alert";
import Ellipsis from "lucide-react-native/icons/ellipsis";
import Tag from "lucide-react-native/icons/tag";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import type { Task } from "@/data/types";
import { useLanguage } from "@/i18n";
import { formatDue } from "@/i18n/format";
import { IconButton } from "@/ui/Button";
import { Text } from "@/ui/Text";
import { useColors } from "@/ui/theme";
import { isOverdue } from "./useTaskActions";

interface TaskCardProps {
  task: Task;
  now: Date;
  color: string;
  /** The column the shortcut moves to. */
  nextLabel: string;
  onOpen: () => void;
  onNext: () => void;
  onActions: () => void;
}

export function TaskCard({ task, now, color, nextLabel, onOpen, onNext, onActions }: TaskCardProps) {
  const { t } = useTranslation();
  const colors = useColors();
  const language = useLanguage();
  const overdue = isOverdue(task, now);
  const description = plainText(task.description);

  return (
    <View
      style={{
        borderWidth: 1,
        borderRadius: 8,
        borderColor: overdue ? colors.dangerLine : `${color}b3`,
        backgroundColor: colors.surface,
      }}
    >
      <Pressable
        role="button"
        aria-label={t("tasks.card.editLabel", { title: task.title })}
        onPress={onOpen}
        onLongPress={onActions}
        style={{ padding: 16, paddingBottom: 8, gap: 6 }}
      >
        <Text font="medium">{task.title}</Text>
        {description ? (
          <Text size={14} color="muted" numberOfLines={2}>
            {description}
          </Text>
        ) : null}
        {task.tags.length > 0 || task.due_at ? (
          <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 14, rowGap: 4 }}>
            {task.tags.length > 0 ? (
              <Detail icon={<Tag size={13} color={colors.subtle} />}>{task.tags.join(" · ")}</Detail>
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
          </View>
        ) : null}
      </Pressable>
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
          aria-label={t("tasks.card.quickMoveLabel", { title: task.title, column: nextLabel })}
          onPress={onNext}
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
            {nextLabel}
          </Text>
        </Pressable>
        <IconButton
          icon={Ellipsis}
          label={t("mobile.board.actions", { title: task.title })}
          onPress={onActions}
        />
      </View>
    </View>
  );
}

function Detail(props: { icon: React.ReactNode; danger?: boolean; children: string }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 5, flexShrink: 1 }}>
      {props.icon}
      <Text size={12.5} font="mono" color={props.danger ? "danger" : "muted"} style={{ flexShrink: 1 }}>
        {props.children}
      </Text>
    </View>
  );
}
