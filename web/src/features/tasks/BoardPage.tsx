import { AlertCircle, ArrowLeft, Plus, RefreshCw } from "lucide-react";
import { useCallback, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { translateApiError } from "../../shared/i18n/errors";
import { Footer } from "../../shared/layout/Footer";
import { Header } from "../../shared/layout/Header";
import { MobileBoardHeader } from "../../shared/layout/MobileBoardHeader";
import { MobileTabBar } from "../../shared/layout/MobileTabBar";
import { Sidebar } from "../../shared/layout/Sidebar";
import { SettingsModal } from "../../shared/layout/SettingsModal";
import { useSidebarState } from "../../shared/layout/useSidebarState";
import { USUAL_REMINDERS } from "../../shared/lib/reminder";
import { nextDueOf } from "../../shared/lib/repeat";
import { Button } from "../../shared/ui/Button";
import { BoardSkeleton } from "../../shared/ui/Skeleton";
import { Toast } from "../../shared/ui/Toast";
import { useAuth } from "../auth/AuthContext";
import { ProfileModal } from "../auth/ProfileModal";
import { ProfileView } from "../auth/ProfileView";
import { dayKey } from "../calendar/dates";
import { columnColors } from "../calendar/DueCard";
import { MonthView } from "../calendar/MonthView";
import { SwipeViews } from "../calendar/SwipeViews";
import { TodayView } from "../calendar/TodayView";
import { useCalendar } from "../calendar/useCalendar";
import { WeekView } from "../calendar/WeekView";
import { Pomodoro } from "../pomodoro/Pomodoro";
import { PomodoroView } from "../pomodoro/PomodoroView";
import { usePomodoro } from "../pomodoro/usePomodoro";
import {
  MobileColumnColorsSheet,
  MobileProjectListSheet,
} from "../projects/MobileProjectSheets";
import { ProjectBar } from "../projects/ProjectBar";
import { ProjectModal } from "../projects/ProjectModal";
import { useProjects } from "../projects/useProjects";
import { StatsView } from "../stats/StatsView";
import { DetailsModal } from "./DetailsModal";
import { FilterBar } from "./FilterBar";
import { KanbanBoard } from "./KanbanBoard";
import { MobileSearchBar } from "./MobileSearchBar";
import { ShortcutsModal } from "./ShortcutsModal";
import { TaskModal, type TaskFormValues } from "./TaskModal";
import { TrashView } from "./TrashView";
import type { Task, TaskStatus } from "./types";
import { useKeyboardShortcuts } from "./useKeyboardShortcuts";
import { useTasks } from "./useTasks";
import { useUrlFilters } from "./useUrlFilters";

/** The calendar screens, in the order of their tabs. */
const DUE_VIEWS = ["today", "week", "calendar"] as const;
type DueView = (typeof DUE_VIEWS)[number];

export function BoardPage() {
  const { user } = useAuth();
  const { t } = useTranslation();

  const { filters, updateFilters, clearFilters } = useUrlFilters();
  const sidebar = useSidebarState();
  const projects = useProjects();
  const project = projects.current;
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
    refreshQuietly,
    loadMoreColumn,
    createTask,
    updateTask,
    moveTaskOptimistic,
    duplicateTask,
    deleteTaskOptimistic,
    restoreTask,
    purgeTask,
  } = useTasks(filters, project?.id ?? null);

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const [activeColumn, setActiveColumn] = useState<TaskStatus>("todo");
  const [modalOpen, setModalOpen] = useState(false);
  const [modalInitialStatus, setModalInitialStatus] = useState<TaskStatus>("todo");
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [detailsTask, setDetailsTask] = useState<Task | null>(null);
  const [projectModal, setProjectModal] = useState<"new" | "edit" | null>(null);
  const [mobileSearching, setMobileSearching] = useState(false);
  const [mobileSheet, setMobileSheet] = useState<"projects" | "colors" | null>(null);
  const [lastCalendarView, setLastCalendarView] = useState<DueView>("today");
  const [focusSaved, setFocusSaved] = useState(0);
  const handleFocusSaved = useCallback(() => setFocusSaved((count) => count + 1), []);
  const pomodoro = usePomodoro({
    userId: user?.id ?? "",
    projectId: project?.id ?? null,
    onFocusSaved: handleFocusSaved,
  });
  const statsOpen = filters.view === "stats";
  const pomodoroOpen = filters.view === "pomodoro";
  const profileViewOpen = filters.view === "profile";
  const dueView = DUE_VIEWS.find((view) => view === filters.view);
  const byDueDate = dueView !== undefined;
  /** These screens cover every project. */
  const everyProject = statsOpen || byDueDate || pomodoroOpen || profileViewOpen;
  const projectName = project?.name || t("projects.defaultName");
  const hasActiveBoardFilters = Boolean(
    filters.search.trim() || filters.tag || filters.overdue || filters.sort !== "position",
  );
  const showMobileSearch = mobileSearching || hasActiveBoardFilters;
  const [chosenDay, setChosenDay] = useState(() => dayKey(new Date()));
  /** A day of the week on screen. */
  const [weekDay, setWeekDay] = useState(() => dayKey(new Date()));
  const newTaskDay =
    filters.view === "calendar"
      ? chosenDay
      : filters.view === "week"
        ? weekDay
      : filters.view === "today"
        ? dayKey(new Date())
        : undefined;
  const calendar = useCalendar({ active: byDueDate, showToast, onChange: refreshQuietly });
  const openEditModal = useCallback((task: Task) => {
    setEditingTask(task);
    setModalInitialStatus(task.status);
    setModalOpen(true);
  }, []);

  const dueViewProps = {
    calendar,
    projects: projects.projects,
    onEdit: openEditModal,
    onDetails: setDetailsTask,
  };
  const dialogOpen =
    modalOpen || detailsTask !== null || projectModal !== null || mobileSheet !== null;

  const activeTasksCount = columns.todo.total + columns.doing.total + columns.done.total;
  const overdueTasksCount = useMemo(
    () =>
      [...columns.todo.items, ...columns.doing.items, ...columns.done.items].filter(
        (task) => task.is_overdue,
      ).length,
    [columns.doing.items, columns.done.items, columns.todo.items],
  );

  const sectionLabel =
    filters.view === "trash"
      ? t("navigation.trash")
      : filters.view === "week"
        ? t("calendar.week")
        : everyProject
        ? t(`navigation.${filters.view}`)
        : filters.overdue
          ? t("navigation.overdue")
          : t("navigation.board");

  const openCreateModal = useCallback((status: TaskStatus = "todo") => {
    setEditingTask(null);
    setModalInitialStatus(status);
    setModalOpen(true);
  }, []);

  useKeyboardShortcuts({
    onNewTask: () => openCreateModal(activeColumn),
    onFocusSearch: () => searchInputRef.current?.focus(),
    onToggleSidebar: sidebar.toggleCollapsed,
    onToggleHelp: () => setShortcutsOpen((prev) => !prev),
    disabled: dialogOpen || profileOpen || settingsOpen || sidebar.mobileOpen,
  });

  function openDueView(view: DueView) {
    setLastCalendarView(view);
    updateFilters({ view, overdue: false, tag: "" });
  }

  function renderDueView(view: DueView) {
    if (view === "today") return <TodayView {...dueViewProps} />;
    if (view === "week") {
      return <WeekView {...dueViewProps} day={weekDay} onTurn={setWeekDay} />;
    }
    return <MonthView {...dueViewProps} selected={chosenDay} onSelect={setChosenDay} />;
  }

  function retry() {
    if (projects.error) void projects.load();
    if (error) void refresh();
    if (byDueDate && calendar.error) void calendar.reload();
  }

  async function handleColorChange(status: TaskStatus, color: string | null) {
    if (!project) return;
    try {
      await projects.setColor(project, status, color);
    } catch (err) {
      showToast({ text: translateApiError(err, t) });
    }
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
        repeat: values.repeat,
        clear_repeat: values.repeat === null,
        reminders: values.reminders,
        clear_reminders: values.reminders === null,
        ...nextDueOf(
          { status: editingTask.status, repeat: values.repeat, due_at: values.due_at },
          values.status,
          new Date(),
        ),
      });
    } else {
      await createTask({
        title: values.title,
        description: values.description,
        status: values.status,
        due_at: values.due_at,
        tags: values.tags,
        repeat: values.repeat,
        reminders: values.reminders,
        project_id: values.project_id,
      });
    }
    if (byDueDate) void calendar.reload();
  }

  return (
    <div
      // A page for every project keeps the theme colours.
      style={everyProject ? undefined : columnColors(project)}
      className="scene-page flex min-h-[100dvh] flex-col overflow-x-clip bg-bg text-fg lg:h-[100dvh] lg:overflow-hidden"
    >
      <Header
        sectionLabel={sectionLabel}
        userName={user?.name}
        sidebarCollapsed={sidebar.collapsed}
        mobileMenuOpen={sidebar.mobileOpen}
        onToggleSidebar={sidebar.toggleCollapsed}
        onToggleMobileMenu={sidebar.toggleMobile}
        onBrandClick={() => updateFilters({ view: "board", overdue: false, tag: "" })}
        onOpenProfile={() => setProfileOpen(true)}
        onNewTask={() => openCreateModal(activeColumn)}
      />

      {/* Mobile-app-style top bars (< 640px) */}
      {filters.view === "board" ? (
        <MobileBoardHeader
          projectName={projectName}
          searching={showMobileSearch}
          hasFilters={hasActiveBoardFilters}
          trashedCount={trash.items.length}
          onOpenProjects={() => setMobileSheet("projects")}
          onToggleSearch={() => {
            if (showMobileSearch) {
              setMobileSearching(false);
              clearFilters();
            } else {
              setMobileSearching(true);
            }
          }}
          onOpenTrash={() => updateFilters({ view: "trash", overdue: false })}
        />
      ) : byDueDate ? (
        <div
          role="tablist"
          aria-label={t("navigation.calendar")}
          className="sticky top-0 z-30 grid shrink-0 grid-cols-3 border-b border-line bg-bg/95 pt-safe backdrop-blur-sm sm:hidden"
        >
          {(
            [
              { value: "today", label: t("navigation.today") },
              { value: "week", label: t("calendar.week") },
              { value: "calendar", label: t("calendar.month") },
            ] as const
          ).map(({ value, label }) => {
            const selected = filters.view === value;
            return (
              <button
                key={value}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => openDueView(value)}
                className={`flex h-14 items-center justify-center border-b-2 text-sm font-medium transition-colors cursor-pointer touch-manipulation ${
                  selected ? "border-fg text-fg" : "border-transparent text-muted"
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      ) : filters.view === "trash" ? (
        <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center gap-2 border-b border-line bg-bg/95 px-2 pt-safe backdrop-blur-sm sm:hidden">
          <button
            type="button"
            onClick={() => updateFilters({ view: "board", overdue: false })}
            aria-label={t("tasks.filters.backToBoard")}
            className="inline-flex h-11 w-11 items-center justify-center rounded-[8px] text-muted hover:text-fg cursor-pointer touch-manipulation"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <h1 className="text-lg font-semibold text-fg">{t("navigation.trash")}</h1>
        </header>
      ) : (
        <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center border-b border-line bg-bg/95 px-4 pt-safe backdrop-blur-sm sm:hidden">
          <h1 className="text-lg font-semibold text-fg">{sectionLabel}</h1>
        </header>
      )}

      <div className="flex min-h-0 flex-1">
        <Sidebar
          collapsed={sidebar.collapsed}
          mobileOpen={sidebar.mobileOpen}
          activeView={filters.view === "week" ? "calendar" : filters.view}
          overdueActive={filters.overdue}
          selectedTag={filters.tag}
          tags={tags}
          activeTasksCount={activeTasksCount}
          overdueTasksCount={overdueTasksCount}
          userName={user?.name}
          onToggleCollapsed={sidebar.toggleCollapsed}
          onExpandDesktop={sidebar.expandDesktop}
          onCloseMobile={sidebar.closeMobile}
          onSelectBoard={() => updateFilters({ view: "board", overdue: false, tag: "" })}
          onSelectOverdue={() => updateFilters({ view: "board", overdue: true })}
          onSelectToday={() => {
            setLastCalendarView("today");
            updateFilters({ view: "today", overdue: false, tag: "" });
          }}
          onSelectCalendar={() => {
            setLastCalendarView("calendar");
            updateFilters({ view: "calendar", overdue: false, tag: "" });
          }}
          onSelectStats={() => updateFilters({ view: "stats", overdue: false, tag: "" })}
          onSelectTrash={() => updateFilters({ view: "trash", overdue: false })}
          onSelectTag={(tag) => updateFilters({ view: "board", tag })}
          onOpenShortcuts={() => setShortcutsOpen(true)}
          onOpenSettings={() => setSettingsOpen(true)}
          onOpenProfile={() => setProfileOpen(true)}
        />

        <main className="mx-auto flex min-w-0 w-full max-w-6xl xl:max-w-7xl 2xl:max-w-[1520px] flex-1 flex-col gap-4 sm:gap-5 px-4 py-4 pb-28 sm:px-6 sm:py-5 sm:pb-6 xl:px-8 lg:min-h-0">
          {everyProject ? null : (
            <div className="hidden shrink-0 flex-col gap-3 sm:flex">
              {project ? (
                <ProjectBar
                  projects={projects.projects}
                  currentId={project.id}
                  onSelect={(id) => {
                    updateFilters({ tag: "" });
                    projects.select(id);
                  }}
                  onEdit={() => setProjectModal("edit")}
                  onNew={() => setProjectModal("new")}
                />
              ) : null}
              <FilterBar
                filters={filters}
                tags={tags}
                searchInputRef={searchInputRef}
                onChange={updateFilters}
                onClear={clearFilters}
              />
            </div>
          )}

          {filters.view === "board" && showMobileSearch ? (
            <MobileSearchBar
              filters={filters}
              tags={tags}
              onChange={updateFilters}
              onClose={() => {
                setMobileSearching(false);
                clearFilters();
              }}
            />
          ) : null}

          {error || projects.error || (byDueDate && calendar.error) ? (
            <div
              role="alert"
              className="flex shrink-0 flex-wrap items-center justify-between gap-3 rounded-[8px] border border-danger-line bg-surface px-4 py-3 text-sm text-danger"
            >
              <span className="inline-flex items-center gap-2">
                <AlertCircle className="h-4 w-4" />
                {error || projects.error || calendar.error}
              </span>
              <Button variant="secondary" size="sm" onClick={retry}>
                <RefreshCw className="h-3.5 w-3.5" />
                {t("common.retry")}
              </Button>
            </div>
          ) : null}

          {statsOpen ? (
            <StatsView
              projects={projects.projects}
              refreshKey={`${columns.done.total}:${focusSaved}`}
            />
          ) : pomodoroOpen ? (
            <PomodoroView
              phase={pomodoro.phase}
              running={pomodoro.running}
              left={pomodoro.left}
              focusDone={pomodoro.focusDone}
              total={pomodoro.total}
              started={pomodoro.started}
              minutes={pomodoro.minutes}
              onMinutes={pomodoro.setMinutes}
              projectName={projectName}
              onToggle={pomodoro.toggle}
              onReset={pomodoro.reset}
              onSkip={pomodoro.skip}
            />
          ) : profileViewOpen ? (
            <ProfileView onUpdated={(message) => showToast({ text: message })} />
          ) : byDueDate ? (
            !calendar.tasks ? (
              calendar.error ? null : <BoardSkeleton />
            ) : (
              <SwipeViews
                views={DUE_VIEWS}
                current={dueView!}
                onChange={openDueView}
                render={renderDueView}
              />
            )
          ) : loading ? (
            projects.error ? null : <BoardSkeleton />
          ) : filters.view === "trash" ? (
            <TrashView
              items={trash.items}
              onRestore={(id) => void restoreTask(id)}
              onPurge={(id) => void purgeTask(id)}
            />
          ) : (
            <KanbanBoard
              project={project}
              columns={columns}
              activeColumn={activeColumn}
              onActiveColumnChange={setActiveColumn}
              onOpenMobileColors={() => setMobileSheet("colors")}
              onColorChange={(status, color) => void handleColorChange(status, color)}
              reorderable={!hasActiveBoardFilters}
              onMoveTask={(id, status, position) => void moveTaskOptimistic(id, status, position)}
              onAddClick={openCreateModal}
              onEdit={openEditModal}
              onDetails={setDetailsTask}
              onDuplicate={(id) => void duplicateTask(id)}
              onDelete={(task) => void deleteTaskOptimistic(task)}
              onLoadMore={(status) => void loadMoreColumn(status)}
            />
          )}
        </main>
      </div>

      <div className="hidden sm:block">
        <Footer
          activeTasksCount={activeTasksCount}
          overdueTasksCount={overdueTasksCount}
          onOpenShortcuts={() => setShortcutsOpen(true)}
        />
      </div>

      {(filters.view === "board" || byDueDate) && !dialogOpen && !toast && !sidebar.mobileOpen ? (
        <button
          type="button"
          onClick={() => openCreateModal(activeColumn)}
          aria-label={t("tasks.quickCreateLabel")}
          className="fixed right-4 bottom-[calc(60px+env(safe-area-inset-bottom,0px)+16px)] z-30 inline-flex h-14 w-14 items-center justify-center rounded-full border border-fg bg-fg text-bg shadow-lg transition-transform active:scale-95 sm:hidden cursor-pointer touch-manipulation"
        >
          <Plus className="h-6 w-6" />
        </button>
      ) : null}

      <MobileTabBar
        activeView={filters.view}
        pomodoroRunning={pomodoro.running}
        pomodoroLeft={pomodoro.left}
        onSelectBoard={() => updateFilters({ view: "board", overdue: false, tag: "" })}
        onSelectCalendar={() => updateFilters({ view: lastCalendarView, overdue: false, tag: "" })}
        onSelectPomodoro={() => updateFilters({ view: "pomodoro", overdue: false, tag: "" })}
        onSelectStats={() => updateFilters({ view: "stats", overdue: false, tag: "" })}
        onSelectProfile={() => updateFilters({ view: "profile", overdue: false, tag: "" })}
      />

      {user ? (
        <Pomodoro
          phase={pomodoro.phase}
          running={pomodoro.running}
          left={pomodoro.left}
          focusDone={pomodoro.focusDone}
          started={pomodoro.started}
          minutes={pomodoro.minutes}
          setMinutes={pomodoro.setMinutes}
          toggle={pomodoro.toggle}
          reset={pomodoro.reset}
          skip={pomodoro.skip}
        />
      ) : null}

      <TaskModal
        open={modalOpen}
        initialStatus={modalInitialStatus}
        initialDay={newTaskDay}
        task={editingTask}
        projects={projects.projects}
        currentProjectId={project?.id ?? null}
        usualReminders={user?.reminders ?? USUAL_REMINDERS}
        onClose={() => setModalOpen(false)}
        onSubmit={handleSaveTask}
      />

      <DetailsModal
        task={detailsTask}
        onClose={() => setDetailsTask(null)}
        onSave={async (taskId, description, quiet) => {
          await updateTask(taskId, { description }, quiet);
          if (byDueDate) void calendar.reload();
        }}
      />

      {project ? (
        <>
          <ProjectModal
            mode={projectModal}
            project={project}
            canDelete={projects.projects.length > 1}
            onClose={() => setProjectModal(null)}
            onCreate={projects.create}
            onUpdate={projects.update}
            onDelete={projects.remove}
          />
          <MobileProjectListSheet
            open={mobileSheet === "projects"}
            projects={projects.projects}
            currentId={project.id}
            onClose={() => setMobileSheet(null)}
            onSelect={(id) => {
              updateFilters({ tag: "" });
              projects.select(id);
            }}
            onEdit={(id) => {
              if (id !== project.id) {
                updateFilters({ tag: "" });
                projects.select(id);
              }
              setProjectModal("edit");
            }}
            onNew={() => setProjectModal("new")}
          />
          <MobileColumnColorsSheet
            key={`colors-${activeColumn}`}
            open={mobileSheet === "colors"}
            project={project}
            initialStatus={activeColumn}
            onClose={() => setMobileSheet(null)}
            onColorChange={(status, color) => void handleColorChange(status, color)}
            onLabelChange={(status, label) =>
              projects.update(project.id, { [`label_${status}`]: label })
            }
          />
        </>
      ) : null}

      <ProfileModal
        open={profileOpen}
        onClose={() => setProfileOpen(false)}
        onUpdated={(message) => showToast({ text: message })}
      />

      <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />

      <ShortcutsModal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />

      <Toast toast={toast} onDismiss={dismissToast} />
    </div>
  );
}
