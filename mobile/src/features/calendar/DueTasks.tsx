import { useRouter } from "expo-router";
import { useRef, useState, type ReactElement } from "react";
import { SectionList, View } from "react-native";
import type { Task } from "@/data/types";
import { useAccount } from "@/features/account/AccountProvider";
import { columnColors } from "@/features/projects/colors";
import { useProjectName } from "@/features/projects/ProjectSheets";
import { NewTaskButton } from "@/features/tasks/NewTaskButton";
import { TaskActionsSheet } from "@/features/tasks/TaskActionsSheet";
import { TaskCard } from "@/features/tasks/TaskCard";
import { useTaskActions } from "@/features/tasks/useTaskActions";
import { DragArea, DragCard, type DragHandlers } from "@/ui/DragArea";
import { Text } from "@/ui/Text";
import { useColors } from "@/ui/theme";
import { dayKey } from "./month";

interface Section {
  title?: string;
  /** The title of the current day stands out. */
  current?: boolean;
  data: Task[];
}

interface DueTasksProps {
  sections: Section[];
  /** Keeps the titles of the sections without tasks. */
  keepEmpty?: boolean;
  now: Date;
  header: ReactElement;
  /** The due date of a task created here. */
  day: Date;
  /** Adds a button to finish the task. */
  finish?: boolean;
  /** What happens when a card is dragged. Without it, a long press opens the actions. */
  drag?: DragHandlers<string>;
}

/** Tasks of every project, listed by due date. */
export function DueTasks({ sections, now, header, day, finish, drag, keepEmpty }: DueTasksProps) {
  const colors = useColors();
  const router = useRouter();
  const { projects, project } = useAccount();
  const nameOf = useProjectName();
  const actions = useTaskActions();
  const [actionsFor, setActionsFor] = useState<string | null>(null);
  const [dragged, setDragged] = useState<string | null>(null);
  const list = useRef<SectionList<Task, Section>>(null);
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
          sections={keepEmpty ? sections : sections.filter(({ data }) => data.length > 0)}
          keyExtractor={(task) => task.id}
          stickySectionHeadersEnabled={false}
          contentContainerStyle={{ padding: 16, paddingBottom: 96 }}
          ListHeaderComponent={header}
          renderSectionHeader={({ section }) =>
            section.title ? (
              <Text
                role="heading"
                size={14}
                font={section.current ? "semibold" : undefined}
                color={section.current ? "fg" : "muted"}
                style={{ marginTop: 16 }}
              >
                {section.title}
              </Text>
            ) : null
          }
          renderItem={({ item }) => (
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
                onFinish={
                  finish && item.status !== "done" ? () => actions.finish(item) : undefined
                }
                onOpen={() => router.push({ pathname: "/task", params: { id: item.id } })}
                onActions={() => setActionsFor(item.id)}
              />
            </DragCard>
          )}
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
