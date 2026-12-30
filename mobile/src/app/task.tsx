import { parseTask } from "@web/shared/lib/parseTask";
import { useLocalSearchParams, usePreventRemove, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import type { Task, TaskFields, TaskStatus } from "@/data/types";
import { useAccount } from "@/features/account/AccountProvider";
import { COLUMNS } from "@/features/projects/colors";
import { useProjectName } from "@/features/projects/ProjectSheets";
import { DueField } from "@/features/tasks/DueField";
import { changesBetween, cleanTags } from "@/features/tasks/form";
import { useTaskActions } from "@/features/tasks/useTaskActions";
import { taskFromShare } from "@/features/tasks/fromShare";
import { useNow } from "@/features/tasks/useNow";
import { errorMessage, useLanguage } from "@/i18n";
import { formatDue } from "@/i18n/format";
import { Button } from "@/ui/Button";
import { Chip } from "@/ui/Chip";
import { Choice } from "@/ui/Choice";
import { ErrorText } from "@/ui/ErrorText";
import { Field } from "@/ui/Field";
import { Screen } from "@/ui/Screen";
import { Sheet } from "@/ui/Sheet";
import { Label } from "@/ui/Text";

export default function TaskScreen() {
  const { id, status, shared } = useLocalSearchParams<{
    id?: string;
    status?: TaskStatus;
    /** Text from the Share menu of another app. */
    shared?: string;
  }>();
  const { tasks } = useAccount();
  // Kept as it was on opening: a download meanwhile must not erase what is being typed.
  const [task] = useState(() => tasks.find((entry) => entry.id === id) ?? null);
  return <TaskForm task={task} initialStatus={status ?? "todo"} shared={shared} />;
}

interface TaskFormProps {
  task: Task | null;
  initialStatus: TaskStatus;
  shared?: string;
}

function TaskForm({ task, initialStatus, shared }: TaskFormProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const { projects, project } = useAccount();
  const nameOf = useProjectName();
  const actions = useTaskActions();
  const language = useLanguage();
  const now = useNow();
  const [initial] = useState<TaskFields>(() => ({
    title: task?.title ?? "",
    description: task?.description ?? "",
    status: task?.status ?? initialStatus,
    due_at: task?.due_at ?? null,
    tags: task?.tags ?? [],
    ...(shared ? taskFromShare(shared) : {}),
  }));
  const [fields, setFields] = useState(initial);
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
  const dirty =
    !finished && (tagInput.trim() !== "" || Object.keys(changesBetween(initial, fields)).length > 0);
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
    const complete = {
      ...fields,
      title: read?.title ?? fields.title.trim(),
      due_at: read?.due.toISOString() ?? fields.due_at,
      tags,
    };
    if (!complete.title) return setError(errorMessage("invalid_title"));
    if (task) actions.update(task, changesBetween(initial, complete));
    else if (projectId) actions.create(projectId, complete);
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
        onChangeText={(title) => edit({ title })}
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
        options={COLUMNS.map(({ status, titleKey }) => ({ value: status, label: t(titleKey) }))}
        onChange={(status) => edit({ status })}
      />
      <DueField
        value={fields.due_at ? new Date(fields.due_at) : null}
        onChange={(due) => edit({ due_at: due?.toISOString() ?? null })}
      />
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
