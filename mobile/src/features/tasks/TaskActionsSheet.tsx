import { useRouter } from "expo-router";
import ArrowDown from "lucide-react-native/icons/arrow-down";
import ArrowRight from "lucide-react-native/icons/arrow-right";
import ArrowUp from "lucide-react-native/icons/arrow-up";
import Copy from "lucide-react-native/icons/copy";
import Pencil from "lucide-react-native/icons/pencil";
import Trash2 from "lucide-react-native/icons/trash-2";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import type { Task } from "@/data/types";
import { useAccount } from "@/features/account/AccountProvider";
import { COLUMNS } from "@/features/projects/colors";
import { Row } from "@/ui/Button";
import { Sheet } from "@/ui/Sheet";
import { columnOf } from "./column";
import { useTaskActions } from "./useTaskActions";

interface TaskActionsSheetProps {
  taskId: string | null;
  /** False while a filter or another order hides the real places. */
  reorderable: boolean;
  onClose: () => void;
}

export function TaskActionsSheet({ taskId, reorderable, onClose }: TaskActionsSheetProps) {
  const { tasks } = useAccount();
  const task = tasks.find(({ id }) => id === taskId);
  return (
    <Sheet open={Boolean(task)} title={task?.title ?? ""} onClose={onClose}>
      {task ? <Actions task={task} reorderable={reorderable} onClose={onClose} /> : null}
    </Sheet>
  );
}

interface ActionsProps {
  task: Task;
  reorderable: boolean;
  onClose: () => void;
}

function Actions({ task, reorderable, onClose }: ActionsProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const { tasks } = useAccount();
  const actions = useTaskActions();
  const column = columnOf(tasks, task.project_id ?? undefined, task.status);
  const index = column.findIndex(({ id }) => id === task.id);
  const andClose = (work: () => void) => () => {
    work();
    onClose();
  };

  return (
    <View>
      <Row
        icon={Pencil}
        label={t("tasks.card.editTitle")}
        onPress={andClose(() => router.push({ pathname: "/task", params: { id: task.id } }))}
      />
      {COLUMNS.filter(({ status }) => status !== task.status).map(({ status, titleKey }) => (
        <Row
          key={status}
          icon={ArrowRight}
          label={t("mobile.board.moveTo", { column: t(titleKey) })}
          onPress={andClose(() => actions.move(task, status))}
        />
      ))}
      <Row
        icon={ArrowUp}
        label={t("mobile.board.moveUp")}
        disabled={!reorderable || index <= 0}
        onPress={() => actions.move(task, task.status, -1)}
      />
      <Row
        icon={ArrowDown}
        label={t("mobile.board.moveDown")}
        disabled={!reorderable || index === column.length - 1}
        onPress={() => actions.move(task, task.status, 1)}
      />
      <Row
        icon={Copy}
        label={t("tasks.card.duplicateTitle")}
        onPress={andClose(() => actions.duplicate(task))}
      />
      <Row
        icon={Trash2}
        danger
        label={t("tasks.card.deleteTitle")}
        onPress={andClose(() => actions.trash(task))}
      />
    </View>
  );
}
