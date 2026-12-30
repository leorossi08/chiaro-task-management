import { googleCalendarUrl } from "@web/shared/lib/googleCalendar";
import { useLocalSearchParams, usePreventRemove, useRouter } from "expo-router";
import CalendarPlus from "lucide-react-native/icons/calendar-plus";
import X from "lucide-react-native/icons/x";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Linking, Pressable, View } from "react-native";
import type { ReminderChoice, Task, TaskFields, TaskStatus } from "@/data/types";
import { useAccount } from "@/features/account/AccountProvider";
import { COLUMNS } from "@/features/projects/colors";
import { useProjectName } from "@/features/projects/ProjectSheets";
import { ReminderField } from "@/features/reminders/ReminderField";
import { useReminders } from "@/features/reminders/Reminders";
import { DueField } from "@/features/tasks/DueField";
import { changesBetween, cleanTags } from "@/features/tasks/form";
import { useTaskActions } from "@/features/tasks/useTaskActions";
import { errorMessage } from "@/i18n";
import { Button, Row } from "@/ui/Button";
import { Choice } from "@/ui/Choice";
import { ErrorText } from "@/ui/ErrorText";
import { Field } from "@/ui/Field";
import { Screen } from "@/ui/Screen";
import { Sheet } from "@/ui/Sheet";
import { Label, Text } from "@/ui/Text";
import { useColors } from "@/ui/theme";

export default function TaskScreen() {
  const { id, status, due } = useLocalSearchParams<{
    id?: string;
    status?: TaskStatus;
    /** A day chosen on the calendar, as in 2026-12-28. */
    due?: string;
  }>();
  const { tasks } = useAccount();
  // Kept as it was on opening: a download meanwhile must not erase what is being typed.
  const [task] = useState(() => tasks.find((entry) => entry.id === id) ?? null);
  const dueAt = due ? new Date(`${due}T23:59:00`).toISOString() : null;
  return <TaskForm task={task} status={status ?? "todo"} dueAt={dueAt} />;
}

interface TaskFormProps {
  task: Task | null;
  /** Where a new task starts. */
  status: TaskStatus;
  dueAt: string | null;
}

function TaskForm({ task, status, dueAt }: TaskFormProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const colors = useColors();
  const { projects, project, store, reminders } = useAccount();
  const { usual, ask } = useReminders();
  const [initialReminder] = useState(() => (task && reminders.get(task.id)) || null);
  /** Null follows the choice made in the profile. */
  const [reminder, setReminder] = useState<ReminderChoice | null>(initialReminder);
  const nameOf = useProjectName();
  const actions = useTaskActions();
  const [initial] = useState<TaskFields>(() => ({
    title: task?.title ?? "",
    description: task?.description ?? "",
    status: task?.status ?? status,
    due_at: task ? task.due_at : dueAt,
    tags: task?.tags ?? [],
  }));
  const [fields, setFields] = useState(initial);
  const [tagInput, setTagInput] = useState("");
  const [projectId, setProjectId] = useState(project?.id);
  const [error, setError] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);
  /** Saved or given up: nothing is left to lose. */
  const [finished, setFinished] = useState(false);

  const edit = (changes: Partial<TaskFields>) => {
    setFields((current) => ({ ...current, ...changes }));
    setError(null);
  };
  const dirty =
    !finished &&
    (tagInput.trim() !== "" ||
      reminder !== initialReminder || Object.keys(changesBetween(initial, fields)).length > 0);
  usePreventRemove(dirty, () => setLeaving(true));

  function addTags(text: string): string[] | null {
    const tags = cleanTags([...fields.tags, ...text.split(",")]);
    if (tags.length > 10) setError(errorMessage("too_many_tags"));
    else return tags;
    return null;
  }

  function typeTag(text: string) {
    if (!text.includes(",")) return setTagInput(text);
    const tags = addTags(text);
    if (!tags) return;
    edit({ tags });
    setTagInput("");
  }

  function save() {
    const tags = addTags(tagInput);
    if (!tags) return;
    const complete = { ...fields, title: fields.title.trim(), tags };
    if (!complete.title) return setError(errorMessage("invalid_title"));
    let id = task?.id;
    if (task) actions.update(task, changesBetween(initial, complete));
    else if (projectId) id = actions.create(projectId, complete);
    if (id && reminder !== initialReminder) void store.setReminder(id, reminder);
    // The best moment to ask: the person has just made a task that wants to warn them.
    if (complete.due_at && (reminder ?? usual) !== "off") void ask();
    setFinished(true);
  }

  useEffect(() => {
    if (finished) router.back();
  }, [finished, router]);

  return (
    <Screen
      title={t(task ? "tasks.edit.title" : "tasks.create.title")}
      back
      footer={
        <Button
          variant="primary"
          label={t(task ? "tasks.edit.submit" : "tasks.create.submit")}
          disabled={!fields.title.trim() || finished}
          onPress={save}
        />
      }
    >
      <Field
        label={t("tasks.form.titleLabel")}
        placeholder={t("tasks.form.titlePlaceholder")}
        value={fields.title}
        onChangeText={(title) => edit({ title })}
        maxLength={160}
        autoFocus={!task}
      />
      <Field
        label={t("tasks.form.descriptionLabel")}
        placeholder={t("tasks.form.descriptionPlaceholder")}
        value={fields.description}
        onChangeText={(description) => edit({ description })}
        maxLength={10000}
        multiline
      />
      <Choice
        label={t("tasks.form.columnLabel")}
        value={fields.status}
        options={COLUMNS.map((column) => ({ value: column.status, label: t(column.titleKey) }))}
        onChange={(value) => edit({ status: value })}
      />
      <DueField
        value={fields.due_at ? new Date(fields.due_at) : null}
        onChange={(due) => edit({ due_at: due?.toISOString() ?? null })}
      />
      {fields.due_at ? (
        <>
          <ReminderField
            due={new Date(fields.due_at)}
            value={reminder ?? usual}
            onChange={setReminder}
          />
          <View style={{ marginHorizontal: -12 }}>
            <Row
              icon={CalendarPlus}
              role="link"
              label={t("tasks.form.addToGoogleCalendar")}
              disabled={!fields.title.trim()}
              onPress={() => {
                const { title, due_at } = fields;
                if (due_at) void Linking.openURL(googleCalendarUrl(title.trim(), due_at));
              }}
            />
          </View>
        </>
      ) : null}
      <Field
        label={t("tasks.form.tagsLabel")}
        placeholder={t(
          fields.tags.length > 0
            ? "tasks.form.tagsPlaceholderMore"
            : "tasks.form.tagsPlaceholderEmpty",
        )}
        value={tagInput}
        onChangeText={typeTag}
        onSubmitEditing={() => typeTag(`${tagInput},`)}
        submitBehavior="submit"
        autoCapitalize="none"
        maxLength={33}
      />
      {fields.tags.length > 0 ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {fields.tags.map((tag) => (
            <Pressable
              key={tag}
              role="button"
              aria-label={t("tasks.form.removeTagLabel", { tag })}
              onPress={() => edit({ tags: fields.tags.filter((other) => other !== tag) })}
              style={{
                minHeight: 44,
                flexDirection: "row",
                alignItems: "center",
                gap: 6,
                paddingHorizontal: 12,
                borderWidth: 1,
                borderRadius: 8,
                borderColor: colors.line,
              }}
            >
              <Text size={13} font="mono">
                {tag}
              </Text>
              <X size={14} color={colors.muted} />
            </Pressable>
          ))}
        </View>
      ) : null}
      {!task && projects.length > 1 ? (
        <View style={{ gap: 6 }}>
          <Label>{t("tasks.form.projectLabel")}</Label>
          <View role="radiogroup" style={{ gap: 8 }}>
            {projects.map((item) => (
              <Button
                key={item.id}
                role="radio"
                aria-checked={item.id === projectId}
                variant={item.id === projectId ? "primary" : "outline"}
                label={nameOf(item)}
                onPress={() => setProjectId(item.id)}
              />
            ))}
          </View>
        </View>
      ) : null}
      <ErrorText>{error}</ErrorText>
      <Sheet
        open={leaving}
        title={t("details.discard")}
        onClose={() => setLeaving(false)}
      >
        <Button
          variant="primary"
          label={t("mobile.form.keepEditing")}
          onPress={() => setLeaving(false)}
        />
        <Button variant="danger" label={t("mobile.form.discard")} onPress={() => setFinished(true)} />
      </Sheet>
    </Screen>
  );
}
