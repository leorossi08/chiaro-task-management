import {
  DndContext,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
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
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const [activeColumn, setActiveColumn] = useState<TaskStatus>("todo");
  const [modalOpen, setModalOpen] = useState(false);
  const [modalInitialStatus, setModalInitialStatus] = useState<TaskStatus>("todo");
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 6 } }),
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

  const selectMobileColumn = useCallback((status: TaskStatus) => {
    setActiveColumn(status);
    const container = scrollerRef.current;
    if (!container) return;
    const index = COLUMNS.findIndex((col) => col.status === status);
    if (index < 0) return;
    container.scrollTo({
      left: index * container.clientWidth,
      behavior: "smooth",
    });
  }, []);

  const handleBoardScroll = useCallback(() => {
    const container = scrollerRef.current;
    if (!container || container.clientWidth === 0) return;
    // Only track 1-column snap index on mobile (< 640px)
    if (window.innerWidth >= 640) return;
    const index = Math.round(container.scrollLeft / container.clientWidth);
    const col = COLUMNS[index];
    if (col && col.status !== activeColumn) {
      setActiveColumn(col.status);
    }
  }, [activeColumn]);

  const handleQuickMove = useCallback(
    (taskId: string, nextStatus: TaskStatus) => {
      const targetPosition = columns[nextStatus].items.length;
      void moveTaskOptimistic(taskId, nextStatus, targetPosition);
    },
    [columns, moveTaskOptimistic],
  );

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
    <div className="flex min-h-[100dvh] flex-col bg-black text-[#fafafa] lg:h-[100dvh] lg:overflow-hidden">
      <header className="sticky top-0 z-30 shrink-0 border-b border-[#262626] bg-black/95 pt-safe backdrop-blur-sm">
        <div className="mx-auto flex w-full max-w-6xl xl:max-w-7xl 2xl:max-w-[1520px] items-center justify-between px-4 py-3.5 sm:px-6 sm:py-4 xl:px-8">
          <button
            type="button"
            onClick={() => updateFilters({ view: "board" })}
            className="text-lg font-semibold tracking-tight text-[#fafafa] cursor-pointer"
          >
            Chiaro
          </button>

          <div className="flex items-center gap-2 sm:gap-2.5">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setProfileOpen(true)}
              aria-label="Abrir perfil"
            >
              <User className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
              <span className="hidden sm:inline max-w-[140px] truncate">{user?.name}</span>
            </Button>

            <Button
              variant="primary"
              size="md"
              onClick={() => openCreateModal(activeColumn)}
              className="h-10 sm:h-9 px-3 sm:px-4"
            >
              <Plus className="h-4 w-4" />
              <span>Nova tarefa</span>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl xl:max-w-7xl 2xl:max-w-[1520px] flex-1 flex-col gap-4 sm:gap-5 px-4 py-4 pb-24 sm:px-6 sm:py-6 sm:pb-6 xl:px-8 lg:min-h-0">
        <div className="shrink-0">
          <FilterBar
            filters={filters}
            tags={tags}
            searchInputRef={searchInputRef}
            onChange={updateFilters}
            onClear={clearFilters}
            onOpenShortcuts={() => setShortcutsOpen(true)}
          />
        </div>

        {/* Mobile segmented column tabs (< 640px) */}
        {!loading && filters.view === "board" ? (
          <div
            role="tablist"
            aria-label="Colunas do quadro"
            className="grid shrink-0 grid-cols-3 gap-1 rounded-[8px] border border-[#262626] bg-[#0a0a0a] p-1 sm:hidden"
          >
            {COLUMNS.map((col) => {
              const selected = activeColumn === col.status;
              return (
                <button
                  key={col.status}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => selectMobileColumn(col.status)}
                  className={`flex h-9 items-center justify-center gap-1.5 rounded-[6px] font-mono text-[11px] uppercase tracking-wider transition-colors cursor-pointer touch-manipulation ${
                    selected
                      ? "bg-[#fafafa] font-medium text-black"
                      : "text-[#a1a1aa] hover:text-[#fafafa]"
                  }`}
                >
                  <span>{col.label}</span>
                  <span className={selected ? "text-[#52525b]" : "text-[#52525b]"}>
                    {columns[col.status].total}
                  </span>
                </button>
              );
            })}
          </div>
        ) : null}

        {error ? (
          <div
            role="alert"
            className="flex shrink-0 flex-wrap items-center justify-between gap-3 rounded-[8px] border border-[#7f1d1d] bg-[#0a0a0a] px-4 py-3 text-sm text-[#f87171]"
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
            <div
              ref={scrollerRef}
              onScroll={handleBoardScroll}
              data-testid="board-columns"
              className="flex flex-1 snap-x snap-mandatory gap-4 overflow-x-auto pb-2 no-scrollbar lg:min-h-0 lg:grid lg:grid-cols-3 lg:gap-5 lg:overflow-visible lg:pb-0 xl:gap-7"
            >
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
                  onQuickMove={handleQuickMove}
                  onLoadMore={(status) => void loadMoreColumn(status)}
                />
              ))}
            </div>
          </DndContext>
        )}
      </main>

      {/* Mobile thumb-zone Floating Action Button (< 640px, hidden when toast or modal is up) */}
      {filters.view === "board" && !modalOpen && !toast ? (
        <button
          type="button"
          onClick={() => openCreateModal(activeColumn)}
          aria-label="Criar tarefa rápida"
          className="fixed right-4 bottom-[max(1.25rem,env(safe-area-inset-bottom))] z-40 inline-flex h-12 w-12 items-center justify-center rounded-full border border-[#fafafa] bg-[#fafafa] text-black transition-transform active:scale-95 sm:hidden cursor-pointer touch-manipulation"
        >
          <Plus className="h-5 w-5" />
        </button>
      ) : null}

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
