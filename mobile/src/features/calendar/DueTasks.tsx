import { useRouter } from "expo-router";
import { useRef, useState, type ReactElement } from "react";
import { useTranslation } from "react-i18next";
import { SectionList, View } from "react-native";
import type { Task } from "@/data/types";
import { useAccount } from "@/features/account/AccountProvider";
import { columnColors, COLUMNS, nextColumn } from "@/features/projects/colors";
import { useProjectName } from "@/features/projects/ProjectSheets";
import { NewTaskButton } from "@/features/tasks/NewTaskButton";
import { TaskActionsSheet } from "@/features/tasks/TaskActionsSheet";
import { TaskCard } from "@/features/tasks/TaskCard";
import { useTaskActions } from "@/features/tasks/useTaskActions";
import { DragArea, DragCard, type DragHandlers } from "@/ui/DragArea";
import { Text } from "@/ui/Text";
import { useColors } from "@/ui/theme";
import { dayKey } from "./month";

const DONE = COLUMNS.find(({ status }) => status === "done")!;

interface DueTasksProps {
  sections: { title?: string; data: Task[] }[];
  now: Date;
  header: ReactElement;
  /** The due date of a task created here. */
  day: Date;
  /** The shortcut on the card finishes the task instead of moving it one column. */
  finish?: boolean;
  /** What happens when a card is dragged. Without it, a long press opens the actions. */
  drag?: DragHandlers<string>;
}

/** Tasks of every project, listed by due date. */
export function DueTasks({ sections, now, header, day, finish, drag }: DueTasksProps) {
  const { t } = useTranslation();
  const colors = useColors();
  const router = useRouter();
  const { projects, project } = useAccount();
  const nameOf = useProjectName();
  const actions = useTaskActions();
  const [actionsFor, setActionsFor] = useState<string | null>(null);
  const [dragged, setDragged] = useState<string | null>(null);
  const list = useRef<SectionList<Task, { title?: string; data: Task[] }>>(null);
  const projectOf = (task: Task) => projects.find(({ id }) => id === task.project_id) ?? null;

  const handlers: DragHandlers<string> | null = drag
    ? {
        ...drag,
        onStart(id) {
          setDragged(id);
          // What the card is dropped on is in the header, which may be out of sight.
          list.current?.getScrollResponder()?.scrollTo({ y: 0 });
          drag.onStart?.(id);
        },
        onEnd(id, target, boxOf) {
          setDragged(null);
          return drag.onEnd(id, target, boxOf);
        },
      }
    : null;

  return (
    <View style={{ flex: 1 }}>
      <DragArea drag={handlers} onHold={setActionsFor}>
        <SectionList
          ref={list}
          sections={sections.filter(({ data }) => data.length > 0)}
          keyExtractor={(task) => task.id}
          stickySectionHeadersEnabled={false}
          contentContainerStyle={{ padding: 16, paddingBottom: 96 }}
          ListHeaderComponent={header}
          renderSectionHeader={({ section }) =>
            section.title ? (
              <Text role="heading" size={14} color="muted" style={{ marginTop: 16 }}>
                {section.title}
              </Text>
            ) : null
          }
          renderItem={({ item }) => {
            const next = finish ? DONE : nextColumn(item.status);
            return (
              <DragCard
                id={item.id}
                style={{ marginTop: 12, opacity: item.id === dragged ? 0.3 : 1 }}
              >
                <TaskCard
                  drags={Boolean(drag)}
                  task={item}
                  now={now}
                  color={columnColors(projectOf(item), colors)[item.status]}
                  projectName={projects.length > 1 ? nameOf(projectOf(item)) : undefined}
                  nextLabel={next && t(next.titleKey)}
                  onOpen={() => router.push({ pathname: "/task", params: { id: item.id } })}
                  onNext={() => {
                    if (finish) actions.finish(item);
                    else if (next) actions.move(item, next.status);
                  }}
                  onActions={() => setActionsFor(item.id)}
                />
              </DragCard>
            );
          }}
        />
      </DragArea>
      <NewTaskButton
        disabled={!project}
        onPress={() => router.push({ pathname: "/task", params: { due: dayKey(day) } })}
      />
      <TaskActionsSheet
        taskId={actionsFor}
        reorderable={false}
        onClose={() => setActionsFor(null)}
      />
    </View>
  );
}
