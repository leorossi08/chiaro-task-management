import { googleCalendarUrl } from "@web/shared/lib/googleCalendar";
import { readRepeat } from "@web/shared/lib/repeat";
import { clearChecklist } from "@web/shared/lib/checklist";
import { markdownChecks } from "@web/shared/lib/tidyMarkdown";
import { parseTask } from "@web/shared/lib/parseTask";
import { useLocalSearchParams, usePreventRemove, useRouter } from "expo-router";
import CalendarPlus from "lucide-react-native/icons/calendar-plus";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Linking, View } from "react-native";
import type { Task, TaskFields, TaskStatus } from "@/data/types";
import { useAccount } from "@/features/account/AccountProvider";
import { NotesField } from "@/features/notes/NotesField";
import { COLUMNS } from "@/features/projects/colors";
import { useProjectName } from "@/features/projects/ProjectSheets";
import { ReminderField } from "@/features/reminders/ReminderField";
import { useReminders } from "@/features/reminders/Reminders";
import { DetailsField } from "@/features/tasks/DetailsField";
import { DueField } from "@/features/tasks/DueField";
import { parseMarkdown } from "@/features/tasks/parseMarkdown";
import { changesBetween, cleanTags, repeatRule } from "@/features/tasks/form";
import { RepeatField } from "@/features/tasks/RepeatField";
import { useTaskActions } from "@/features/tasks/useTaskActions";
import { taskFromShare } from "@/features/tasks/fromShare";
import { useNow } from "@/features/tasks/useNow";
import { errorMessage, useLanguage } from "@/i18n";
import { formatDue } from "@/i18n/format";
import { Button, Row } from "@/ui/Button";
import { Chip } from "@/ui/Chip";
import { Choice } from "@/ui/Choice";
import { ErrorText } from "@/ui/ErrorText";
import { Field } from "@/ui/Field";
import { Screen } from "@/ui/Screen";
import { Sheet } from "@/ui/Sheet";
import { Label } from "@/ui/Text";

const { sameMarkdown } = markdownChecks(parseMarkdown);

export default function TaskScreen() {
  const { id, status, due, shared } = useLocalSearchParams<{
    id?: string;
    status?: TaskStatus;
    /** A day chosen on the calendar, as in 2026-12-28. */
    due?: string;
    /** Text from the Share menu of another app. */
    shared?: string;
  }>();
  const { tasks } = useAccount();
  // Kept as it was on opening: a download meanwhile must not erase what is being typed.
  const [task] = useState(() => tasks.find((entry) => entry.id === id) ?? null);
  const dueAt = due ? new Date(`${due}T23:59:00`).toISOString() : null;
  return <TaskForm task={task} status={status ?? "todo"} dueAt={dueAt} shared={shared} />;
}

interface TaskFormProps {
  task: Task | null;
  /** Where a new task starts. */
  status: TaskStatus;
  dueAt: string | null;
  shared?: string;
}

function TaskForm({ task, status, dueAt, shared }: TaskFormProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const { projects, project, usualReminders } = useAccount();
  const { ask } = useReminders();
  const nameOf = useProjectName();
  const actions = useTaskActions();
  const language = useLanguage();
  const now = useNow();
  const [initial, setInitial] = useState<TaskFields>(() => ({
    title: task?.title ?? "",
    description: task?.description ?? "",
    status: task?.status ?? status,
    due_at: task ? task.due_at : dueAt,
    tags: task?.tags ?? [],
    repeat: task?.repeat ?? null,
    reminders: task?.reminders ?? null,
    ...(shared ? taskFromShare(shared) : {}),
  }));
  const [fields, setFields] = useState(initial);
  const [repeat, setRepeat] = useState(() => readRepeat(initial.repeat));
  const [tagInput, setTagInput] = useState("");
  const [projectId, setProjectId] = useState(project?.id);
  const [error, setError] = useState<string | null>(null);
  const [readsTitle, setReadsTitle] = useState(!task);
  const [leaving, setLeaving] = useState(false);
  /** Saved or given up: nothing is left to lose. */
  const [finished, setFinished] = useState(false);

  const edit = (changes: Partial<TaskFields>) => {
    setFields((current) => ({ ...current, ...changes }));
    setError(null);
  };
  /** A due date written in the title of a new task. One chosen in the field below wins. */
  const read =
    readsTitle && fields.due_at === null ? parseTask(fields.title, language, now) : null;
  const title = read?.title ?? fields.title.trim();
  const due = read?.due.toISOString() ?? fields.due_at;
  const rule = repeatRule(repeat, due, initial);
  const dirty =
    !finished &&
    (tagInput.trim() !== "" ||
      Object.keys(changesBetween(initial, { ...fields, repeat: rule })).length > 0);
  usePreventRemove(dirty, () => setLeaving(true));

  /** A box ticked in an open task is saved at once, unless there is text still to save. */
  function describe(description: string) {
    edit({ description });
    const saved = initial.description;
    if (!task || description === saved) return;
    if (!sameMarkdown(clearChecklist(description), clearChecklist(saved))) return;
    actions.update(task, { description }, true);
    setInitial((current) => ({ ...current, description }));
  }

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
    const complete = {
      ...fields,
      title,
      due_at: due,
      tags,
      repeat: rule,
    };
    if (!complete.title) return setError(errorMessage("invalid_title"));
    if (task) actions.update(task, changesBetween(initial, complete));
    else if (projectId) actions.create(projectId, complete);
    // The best moment to ask: the person has just made a task that wants to warn them.
    if (complete.due_at && (fields.reminders ?? usualReminders).length > 0) void ask();
    setFinished(true);
  }

  useEffect(() => {
    if (!finished) return;
    if (router.canGoBack()) router.back();
    else router.replace("/");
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
        placeholder={t(task ? "tasks.form.titlePlaceholder" : "mobile.form.titleExample")}
        value={fields.title}
        onChangeText={(text) => edit({ title: text })}
        maxLength={160}
        autoFocus={!task && !shared}
      />
      {read ? (
        <Chip
          text={t("mobile.form.readDue", {
            when: formatDue(
              read.due.toISOString(),
              language,
              t("mobile.days", { returnObjects: true }),
              now,
            ),
          })}
          label={t("mobile.form.ignoreDue")}
          onPress={() => setReadsTitle(false)}
        />
      ) : null}
      <DetailsField
        value={fields.description}
        onChange={describe}
        formatted={Boolean(task?.description)}
      />
      {task ? <NotesField taskId={task.id} /> : null}
      <Choice
        label={t("tasks.form.columnLabel")}
        value={fields.status}
        options={COLUMNS.map((column) => ({ value: column.status, label: t(column.titleKey) }))}
        onChange={(value) => edit({ status: value })}
      />
      <DueField
        value={fields.due_at ? new Date(fields.due_at) : null}
        onChange={(date) => edit({ due_at: date?.toISOString() ?? null })}
      />
      {due ? (
        <>
          <ReminderField
            due={new Date(due)}
            value={fields.reminders}
            usual={usualReminders}
            onChange={(reminders) => edit({ reminders })}
            // The date may still be only in the title. From here on the field keeps it.
            onHour={(date) => edit({ title, due_at: date.toISOString() })}
          />
          {/* A task that is already done has passed its repetition on. */}
          {task?.status === "done" ? null : (
            <RepeatField value={repeat} due={new Date(due)} onChange={setRepeat} />
          )}
          <View style={{ marginHorizontal: -12 }}>
            <Row
              icon={CalendarPlus}
              role="link"
              label={t("tasks.form.addToGoogleCalendar")}
              disabled={!title}
              onPress={() => void Linking.openURL(googleCalendarUrl(title, due))}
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
            <Chip
              key={tag}
              text={tag}
              label={t("tasks.form.removeTagLabel", { tag })}
              onPress={() => edit({ tags: fields.tags.filter((other) => other !== tag) })}
            />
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
