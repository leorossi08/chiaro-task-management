import { MAX_PROJECTS, MAX_TASKS, PROJECT_TEMPLATES } from "@web/shared/lib/projectTemplates";
import { randomUUID } from "expo-crypto";
import Check from "lucide-react-native/icons/check";
import Circle from "lucide-react-native/icons/circle";
import CircleCheck from "lucide-react-native/icons/circle-check";
import Folder from "lucide-react-native/icons/folder";
import Pencil from "lucide-react-native/icons/pencil";
import Plus from "lucide-react-native/icons/plus";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import type { Project, TaskStatus } from "@/data/types";
import { useAccount } from "@/features/account/AccountProvider";
import { useRequest } from "@/features/account/useRequest";
import { useLanguage } from "@/i18n";
import { Button, IconButton, Row } from "@/ui/Button";
import { ErrorText } from "@/ui/ErrorText";
import { Field } from "@/ui/Field";
import { Sheet } from "@/ui/Sheet";
import { Label, Text } from "@/ui/Text";
import { useColors } from "@/ui/theme";
import { COLUMNS, colorKey, SWATCHES, useColumnColors } from "./colors";
import { deleteProject } from "./deleteProject";
import { projectOps } from "./fromTemplate";

const now = () => new Date().toISOString();

export function useProjectName() {
  const { t } = useTranslation();
  return (project: Project | null) => project?.name || t("projects.defaultName");
}

type Open = "list" | "colors" | "new" | "edit" | null;

interface ProjectSheetsProps {
  open: Open;
  onChange: (open: Open) => void;
}

/** Everything about projects: choose, create, rename, paint and delete. */
export function ProjectSheets({ open, onChange }: ProjectSheetsProps) {
  const { t } = useTranslation();
  const { projects, project, tasks, selectProject } = useAccount();
  const nameOf = useProjectName();
  const [editing, setEditing] = useState<Project | null>(null);
  const close = () => onChange(null);
  const count = (id: string) =>
    tasks.filter((task) => task.project_id === id && !task.deleted_at).length;

  return (
    <>
      <Sheet open={open === "list"} title={t("mobile.projects.title")} onClose={close}>
        <View>
          {projects.map((item) => (
            <View key={item.id} style={{ flexDirection: "row", alignItems: "center" }}>
              <View style={{ flex: 1 }}>
                <Row
                  icon={item.id === project?.id ? Check : Folder}
                  label={nameOf(item)}
                  detail={String(count(item.id))}
                  aria-selected={item.id === project?.id}
                  onPress={() => {
                    selectProject(item.id);
                    close();
                  }}
                />
              </View>
              <IconButton
                icon={Pencil}
                label={`${t("projects.edit")}: ${nameOf(item)}`}
                onPress={() => {
                  setEditing(item);
                  onChange("edit");
                }}
              />
            </View>
          ))}
          <Row icon={Plus} label={t("projects.new")} onPress={() => onChange("new")} />
        </View>
      </Sheet>
      <Sheet
        open={open === "new" || open === "edit"}
        title={t(open === "new" ? "projects.new" : "projects.edit")}
        onClose={close}
      >
        <ProjectForm project={open === "new" ? null : editing} onDone={close} />
      </Sheet>
      <Sheet open={open === "colors"} title={t("mobile.board.colors")} onClose={close}>
        {project ? <ColumnColors project={project} /> : null}
      </Sheet>
    </>
  );
}

function ProjectForm({ project, onDone }: { project: Project | null; onDone: () => void }) {
  const { t } = useTranslation();
  const account = useAccount();
  const nameOf = useProjectName();
  const [name, setName] = useState(project ? nameOf(project) : "");
  const [confirming, setConfirming] = useState(false);
  const { busy, error, run } = useRequest();
  const current = account.projects.find(({ id }) => id === project?.id);
  const templates = PROJECT_TEMPLATES[useLanguage()];
  const [templateId, setTemplateId] = useState<string | null>(null);
  const template = templates.find(({ id }) => id === templateId) ?? null;
  const limit = project
    ? null
    : account.projects.length >= MAX_PROJECTS
      ? t("mobile.projects.tooManyProjects", { max: MAX_PROJECTS })
      : template && account.tasks.length + template.tasks.length > MAX_TASKS
        ? t("mobile.projects.tooManyTasks", { max: MAX_TASKS })
        : null;

  function choose(next: (typeof templates)[number] | null) {
    // A name the person typed stays.
    if (!name.trim() || name === template?.name) setName(next?.name ?? "");
    setTemplateId(next?.id ?? null);
  }

  async function save() {
    const cleaned = name.trim();
    if (!cleaned || limit) return;
    if (!project) {
      const ops = projectOps(cleaned, template, randomUUID, now());
      await account.store.write(...ops);
      account.selectProject(ops[0].id);
    } else if (cleaned !== nameOf(project)) {
      const changes = { name: cleaned };
      await account.store.write({ type: "project.update", id: project.id, at: now(), changes });
    }
    onDone();
  }

  return (
    <>
      <Field
        label={t("projects.name")}
        value={name}
        onChangeText={setName}
        maxLength={60}
        autoFocus={!project}
        onSubmitEditing={() => void save()}
      />
      {current ? <ColumnColors project={current} /> : null}
      {project ? null : (
        <View style={{ gap: 6 }}>
          <Label>{t("mobile.projects.startWith")}</Label>
          <View role="radiogroup" aria-label={t("mobile.projects.startWith")}>
            {[null, ...templates].map((item) => (
              <Row
                key={item?.id ?? "empty"}
                role="radio"
                aria-checked={item === template}
                icon={item === template ? CircleCheck : Circle}
                label={item?.name ?? t("mobile.projects.empty")}
                detail={
                  item ? t("mobile.projects.taskCount", { count: item.tasks.length }) : undefined
                }
                onPress={() => choose(item)}
              />
            ))}
          </View>
          <ErrorText>{limit}</ErrorText>
        </View>
      )}
      <Button
        variant="primary"
        label={t(project ? "common.save" : "projects.create")}
        disabled={!name.trim() || busy || limit !== null}
        onPress={() => void save()}
      />
      {project && account.projects.length > 1 ? (
        <>
          {confirming ? (
            <Text size={14} color="muted">
              {t("projects.deleteWarning")} {t("mobile.projects.online")}
            </Text>
          ) : null}
          <ErrorText>{error}</ErrorText>
          <Button
            variant="danger"
            label={t(confirming ? "projects.deleteConfirm" : "projects.delete")}
            loading={busy}
            onPress={() => {
              if (!confirming) return setConfirming(true);
              void run(() => deleteProject(account, project.id)).then((done) => {
                if (done) onDone();
              });
            }}
          />
        </>
      ) : null}
    </>
  );
}

function ColumnColors({ project }: { project: Project }) {
  const { t } = useTranslation();
  const { store } = useAccount();
  const theme = useColors();
  const colors = useColumnColors(project);
  const [column, setColumn] = useState<TaskStatus>("todo");
  const [draft, setDraft] = useState(project);
  useEffect(() => setDraft(project), [project]);

  function paint(status: TaskStatus, color: string | null) {
    const changes = { [colorKey(status)]: color };
    setDraft({ ...draft, ...changes });
    void store.write({ type: "project.update", id: project.id, at: now(), changes });
  }

  const labelOf = (status: TaskStatus) =>
    t(COLUMNS.find((entry) => entry.status === status)?.titleKey ?? "tasks.columns.todoTitle");

  return (
    <View style={{ gap: 12 }}>
      <View role="tablist" style={{ flexDirection: "row", gap: 8 }}>
        {COLUMNS.map(({ status, titleKey }) => (
          <Pressable
            key={status}
            role="tab"
            aria-selected={status === column}
            onPress={() => setColumn(status)}
            style={{
              flex: 1,
              minHeight: 48,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
              borderRadius: 8,
              borderWidth: 1,
              borderColor: status === column ? theme.fg : theme.line,
            }}
          >
            <Dot color={colors[status]} />
            <Text size={14} color={status === column ? "fg" : "muted"} numberOfLines={1}>
              {t(titleKey)}
            </Text>
          </Pressable>
        ))}
      </View>
      <Label>{t("projects.colorOf", { column: labelOf(column) })}</Label>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {SWATCHES.map((color) => {
          const selected = draft[colorKey(column)] === color;
          return (
            <Pressable
              key={color}
              role="radio"
              aria-checked={selected}
              aria-label={color}
              onPress={() => paint(column, color)}
              style={{
                width: 48,
                height: 48,
                borderRadius: 24,
                borderWidth: 2,
                borderColor: selected ? theme.fg : "transparent",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Dot color={color} size={36} />
            </Pressable>
          );
        })}
      </View>
      <Button
        label={t("projects.resetColor")}
        disabled={draft[colorKey(column)] === null}
        onPress={() => paint(column, null)}
      />
    </View>
  );
}

export function Dot({ color, size = 10 }: { color: string; size?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color }} />
  );
}
