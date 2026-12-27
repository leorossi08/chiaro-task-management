import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { AlertCircle, Plus, RefreshCw, User } from "lucide-react";
import { useCallback, useRef, useState } from "react";
import { Button } from "../../shared/ui/Button";
import { BoardSkeleton } from "../../shared/ui/Skeleton";
import { Toast } from "../../shared/ui/Toast";
import { useAuth } from "../auth/AuthContext";
import { ProfileModal } from "../auth/ProfileModal";
import { FilterBar } from "./FilterBar";
import { ShortcutsModal } from "./ShortcutsModal";
import { TaskColumn } from "./TaskColumn";
import { TaskModal, type TaskFormValues } from "./TaskModal";
import { TrashView } from "./TrashView";
import { COLUMNS, type Task, type TaskStatus } from "./types";
import { useKeyboardShortcuts } from "./useKeyboardShortcuts";
import { useTasks } from "./useTasks";
import { useUrlFilters } from "./useUrlFilters";

export function BoardPage() {
  const { user } = useAuth();
  const { filters, updateFilters, clearFilters } = useUrlFilters();
  const {
    columns,
    trash,
    tags,
    loading,
    error,
    toast,
    dismissToast,
    showToast,
    refresh,
    loadMoreColumn,
    createTask,
    updateTask,
    moveTaskOptimistic,
    duplicateTask,
    deleteTaskOptimistic,
    restoreTask,
    purgeTask,
  } = useTasks(filters);

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [modalInitialStatus, setModalInitialStatus] = useState<TaskStatus>("todo");
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const openCreateModal = useCallback((status: TaskStatus = "todo") => {
    setEditingTask(null);
    setModalInitialStatus(status);
    setModalOpen(true);
  }, []);

  const openEditModal = useCallback((task: Task) => {
    setEditingTask(task);
    setModalInitialStatus(task.status);
    setModalOpen(true);
  }, []);

  useKeyboardShortcuts({
    onNewTask: () => openCreateModal("todo"),
    onFocusSearch: () => searchInputRef.current?.focus(),
    onToggleHelp: () => setShortcutsOpen((prev) => !prev),
    disabled: modalOpen || profileOpen,
  });

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const activeId = String(active.id);
    const overId = String(over.id);

    let targetStatus: TaskStatus | null = null;
    let targetPosition = 0;

    if (overId.startsWith("column:")) {
      targetStatus = overId.replace("column:", "") as TaskStatus;
      targetPosition = columns[targetStatus].items.length;
    } else {
      for (const col of COLUMNS) {
        const index = columns[col.status].items.findIndex((item) => item.id === overId);
        if (index !== -1) {
          targetStatus = col.status;
          targetPosition = index;
          break;
        }
      }
    }

    if (!targetStatus) return;
    void moveTaskOptimistic(activeId, targetStatus, targetPosition);
  }

  async function handleSaveTask(values: TaskFormValues) {
    if (editingTask) {
      await updateTask(editingTask.id, {
        title: values.title,
        description: values.description,
        status: values.status,
        due_at: values.due_at,
        clear_due_at: values.clear_due_at,
        tags: values.tags,
      });
    } else {
      await createTask({
        title: values.title,
        description: values.description,
        status: values.status,
        due_at: values.due_at,
        tags: values.tags,
      });
    }
  }

  return (
    <div className="min-h-screen bg-black text-[#fafafa]">
      <header className="border-b border-[#262626]">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <button
            type="button"
            onClick={() => updateFilters({ view: "board" })}
            className="text-lg font-semibold tracking-tight text-[#fafafa] cursor-pointer"
          >
            Chiaro
          </button>

          <div className="flex items-center gap-2.5">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setProfileOpen(true)}
              aria-label="Abrir perfil"
            >
              <User className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{user?.name}</span>
            </Button>

            <Button variant="primary" size="md" onClick={() => openCreateModal("todo")}>
              <Plus className="h-4 w-4" />
              Nova tarefa
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto flex max-w-6xl flex-col gap-6 px-6 py-6">
        <FilterBar
          filters={filters}
          tags={tags}
          searchInputRef={searchInputRef}
          onChange={updateFilters}
          onClear={clearFilters}
          onOpenShortcuts={() => setShortcutsOpen(true)}
        />

        {error ? (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-[8px] border border-[#7f1d1d] bg-[#0a0a0a] px-4 py-3 text-sm text-[#f87171]"
          >
            <span className="inline-flex items-center gap-2">
              <AlertCircle className="h-4 w-4" />
              {error}
            </span>
            <Button variant="secondary" size="sm" onClick={() => void refresh()}>
              <RefreshCw className="h-3.5 w-3.5" />
              Tentar novamente
            </Button>
          </div>
        ) : null}

        {loading ? (
          <BoardSkeleton />
        ) : filters.view === "trash" ? (
          <TrashView
            items={trash.items}
            onRestore={(id) => void restoreTask(id)}
            onPurge={(id) => void purgeTask(id)}
          />
        ) : (
          <DndContext
            sensors={sensors}
            collisionDetection={closestCorners}
            onDragEnd={handleDragEnd}
          >
            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
              {COLUMNS.map((col) => (
                <TaskColumn
                  key={col.status}
                  status={col.status}
                  label={col.label}
                  column={columns[col.status]}
                  onAddClick={openCreateModal}
                  onEdit={openEditModal}
                  onDuplicate={(id) => void duplicateTask(id)}
                  onDelete={(task) => void deleteTaskOptimistic(task)}
                  onLoadMore={(status) => void loadMoreColumn(status)}
                />
              ))}
            </div>
          </DndContext>
        )}
      </main>

      <TaskModal
        open={modalOpen}
        initialStatus={modalInitialStatus}
        task={editingTask}
        onClose={() => setModalOpen(false)}
        onSubmit={handleSaveTask}
      />

      <ProfileModal
        open={profileOpen}
        onClose={() => setProfileOpen(false)}
        onUpdated={(message) => showToast({ text: message })}
      />

      <ShortcutsModal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />

      <Toast toast={toast} onDismiss={dismissToast} />
    </div>
  );
}
