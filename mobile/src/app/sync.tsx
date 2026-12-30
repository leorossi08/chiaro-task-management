import { useRouter } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import type { Op } from "@/data/ops";
import type { OutboxItem } from "@/data/store";
import { useAccount } from "@/features/account/AccountProvider";
import { useUnsentNotes } from "@/features/notes/useNotes";
import { COLUMNS } from "@/features/projects/colors";
import { useProjectName } from "@/features/projects/ProjectSheets";
import { useSyncStatus } from "@/features/sync/useSyncStatus";
import { errorMessage } from "@/i18n";
import { useMoment } from "@/i18n/useMoment";
import { Button } from "@/ui/Button";
import { Screen } from "@/ui/Screen";
import { Label, Text } from "@/ui/Text";
import { useColors } from "@/ui/theme";

export default function SyncScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { sync, syncer, syncedAt, outbox, needsLogin } = useAccount();
  const status = useSyncStatus();
  const notes = useUnsentNotes();
  const moment = useMoment();
  const refused = outbox.filter((item) => item.error !== null);
  const waiting = outbox.filter((item) => item.error === null);

  return (
    <Screen title={t("mobile.sync.title")} back>
      <View style={{ gap: 4 }}>
        <Text size={18} font="semibold" color={status.tone === "problem" ? "danger" : "fg"}>
          {status.label}
        </Text>
        <Text size={15} color="muted">
          {t(`mobile.sync.explain.${needsLogin ? "login" : (sync.problem ?? "ok")}`)}
        </Text>
        <Text size={12} font="mono" color="muted">
          {syncedAt
            ? t("mobile.sync.last", { when: moment(syncedAt) })
            : t("mobile.sync.never")}
        </Text>
      </View>
      {needsLogin ? (
        <Button
          variant="primary"
          label={t("mobile.sync.signIn")}
          onPress={() => router.push("/reconnect")}
        />
      ) : (
        <Button
          label={t("mobile.sync.now")}
          loading={sync.running}
          onPress={() => void syncer.sync()}
        />
      )}
      {refused.length > 0 ? <Label>{t("mobile.sync.refused")}</Label> : null}
      {refused.map((item) => (
        <Change key={item.seq} item={item} />
      ))}
      {waiting.length > 0 ? <Label>{t("mobile.sync.waiting")}</Label> : null}
      {waiting.map((item) => (
        <Change key={item.seq} item={item} />
      ))}
      {notes.count > 0 ? (
        <View style={{ gap: 4 }}>
          <Label>{t("mobile.notes.title")}</Label>
          <Text size={15}>{t("mobile.notes.unsent", { count: notes.count })}</Text>
          {notes.error ? (
            <Text size={14} color="danger">
              {errorMessage(notes.error)}
            </Text>
          ) : null}
        </View>
      ) : null}
      {outbox.length + notes.count === 0 ? (
        <Text size={14} color="muted">
          {t("mobile.sync.empty")}
        </Text>
      ) : null}
    </Screen>
  );
}

function useOpLabel() {
  const { t } = useTranslation();
  return (op: Op): string => {
    switch (op.type) {
      case "project.create":
        return t("mobile.sync.ops.projectCreate");
      case "project.update":
        return t("mobile.sync.ops.projectUpdate");
      case "task.create":
        return t("mobile.sync.ops.taskCreate");
      case "task.update":
        return t("mobile.sync.ops.taskUpdate");
      case "task.move": {
        const column = COLUMNS.find(({ status }) => status === op.status);
        return t("mobile.sync.ops.taskMove", { column: column ? t(column.titleKey) : "" });
      }
      case "focus.record":
        return t("mobile.sync.ops.focusRecord");
      case "user.update":
        return t("mobile.sync.ops.userUpdate");
      case "task.delete":
        return t("mobile.sync.ops.taskDelete");
      case "task.restore":
        return t("mobile.sync.ops.taskRestore");
      case "task.purge":
        return t("mobile.sync.ops.taskPurge");
    }
  };
}

function Change({ item }: { item: OutboxItem }) {
  const { t } = useTranslation();
  const colors = useColors();
  const { store, projects } = useAccount();
  const nameOf = useProjectName();
  const labelOf = useOpLabel();
  const moment = useMoment();
  const [step, setStep] = useState<"discard" | "project" | null>(null);
  const orphan = item.op.type === "task.create" && item.error === "project_not_found";

  return (
    <View
      style={{
        padding: 14,
        gap: 10,
        borderWidth: 1,
        borderRadius: 8,
        borderColor: item.error ? colors.dangerLine : colors.line,
        backgroundColor: colors.surface,
      }}
    >
      <View style={{ gap: 2 }}>
        {item.title ? <Text font="medium">{item.title}</Text> : null}
        <Text size={12} font="mono" color="muted">
          {labelOf(item.op)} · {moment(item.op.at)}
        </Text>
        {item.error ? (
          <Text size={14} color="danger">
            {errorMessage(item.error)}
          </Text>
        ) : null}
      </View>
      {step === "discard" ? (
        <Text size={14} color="muted">
          {t("mobile.sync.discardWarning")}
        </Text>
      ) : null}
      {step === "project"
        ? projects.map((project) => (
            <Button
              key={project.id}
              label={nameOf(project)}
              onPress={() => void store.reassign(item.op.id, project.id)}
            />
          ))
        : null}
      {item.error ? (
        <View style={{ flexDirection: "row", gap: 8 }}>
          <View style={{ flex: 1 }}>
            {step ? (
              <Button label={t("common.cancel")} onPress={() => setStep(null)} />
            ) : (
              <Button
                label={t(orphan ? "mobile.sync.chooseProject" : "common.retry")}
                onPress={() => (orphan ? setStep("project") : void store.retry(item.seq))}
              />
            )}
          </View>
          {step === "project" ? null : (
            <View style={{ flex: 1 }}>
              <Button
                variant="danger"
                label={t("mobile.sync.discard")}
                onPress={() =>
                  step === "discard" ? void store.discard(item.op.id) : setStep("discard")
                }
              />
            </View>
          )}
        </View>
      ) : null}
    </View>
  );
}
