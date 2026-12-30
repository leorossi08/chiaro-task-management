import { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import type { Task } from "@/data/types";
import { useAccount } from "@/features/account/AccountProvider";
import { useProjectName } from "@/features/projects/ProjectSheets";
import { useTaskActions } from "@/features/tasks/useTaskActions";
import { Button } from "@/ui/Button";
import { Screen } from "@/ui/Screen";
import { Text } from "@/ui/Text";
import { useColors } from "@/ui/theme";

export default function TrashScreen() {
  const { t } = useTranslation();
  const { tasks } = useAccount();
  const trashed = tasks
    .filter((task) => task.deleted_at)
    .sort((a, b) => (b.deleted_at ?? "").localeCompare(a.deleted_at ?? ""));
  return (
    <Screen title={t("navigation.trash")} back>
      <Text size={14} color="muted">
        {t(trashed.length > 0 ? "tasks.trash.subtitle" : "tasks.trash.empty")}
      </Text>
      {trashed.map((task) => (
        <TrashedTask key={task.id} task={task} />
      ))}
    </Screen>
  );
}

function TrashedTask({ task }: { task: Task }) {
  const { t } = useTranslation();
  const colors = useColors();
  const { projects } = useAccount();
  const nameOf = useProjectName();
  const actions = useTaskActions();
  const [confirming, setConfirming] = useState(false);
  const project = projects.find(({ id }) => id === task.project_id) ?? null;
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
      <View style={{ gap: 2 }}>
        <Text font="medium">{task.title}</Text>
        <Text size={12} font="mono" color="muted">
          {nameOf(project)}
        </Text>
      </View>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <View style={{ flex: 1 }}>
          <Button
            label={t(confirming ? "common.cancel" : "tasks.trash.restore")}
            onPress={() => (confirming ? setConfirming(false) : actions.restore(task))}
          />
        </View>
        <View style={{ flex: 1 }}>
          <Button
            variant="danger"
            label={t(confirming ? "privacy.deleteConfirm" : "tasks.trash.purge")}
            onPress={() => (confirming ? actions.purge(task) : setConfirming(true))}
          />
        </View>
      </View>
    </View>
  );
}
