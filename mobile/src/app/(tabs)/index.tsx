import { useRouter } from "expo-router";
import ChevronDown from "lucide-react-native/icons/chevron-down";
import Search from "lucide-react-native/icons/search";
import Trash2 from "lucide-react-native/icons/trash-2";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { FlatList, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { Task, TaskStatus } from "@/data/types";
import { useAccount } from "@/features/account/AccountProvider";
import { COLUMNS, nextColumn, useColumnColors } from "@/features/projects/colors";
import { Dot, ProjectSheets, useProjectName } from "@/features/projects/ProjectSheets";
import { filterTasks, NO_FILTERS } from "@/features/search/filter";
import { SearchBar } from "@/features/search/SearchBar";
import { useSyncStatus } from "@/features/sync/useSyncStatus";
import { NewTaskButton } from "@/features/tasks/NewTaskButton";
import { TaskActionsSheet } from "@/features/tasks/TaskActionsSheet";
import { TaskCard } from "@/features/tasks/TaskCard";
import { useNow } from "@/features/tasks/useNow";
import { columnOf, placeAt } from "@/features/tasks/column";
import { useTaskActions } from "@/features/tasks/useTaskActions";
import { IconButton } from "@/ui/Button";
import { contains, DragArea, DragCard, DragSpot, type BoxOf, type Point } from "@/ui/DragArea";
import { LogoBars } from "@/ui/Logo";
import { Text } from "@/ui/Text";
import { useColors } from "@/ui/theme";

/** Near the top or the bottom of the list, a dragged card makes it scroll. */
const EDGE = 80;
const MAX_STEP = 14;

function scrollStep(y: number, list: { y: number; height: number }): number {
  const above = list.y + EDGE - y;
  const below = y - (list.y + list.height - EDGE);
  const depth = Math.min(1, Math.max(above, below) / EDGE);
  return depth <= 0 ? 0 : (above > below ? -1 : 1) * depth * MAX_STEP;
}

/** How long a dragged card waits at a side, or on a tab, before that column opens. */
const OPEN_MS = 700;
const SIDE = 44;
const PULL = 24;

interface Landing {
  id: string;
  status: TaskStatus;
  /** Among the other cards of the column. */
  index: number;
  /** The column that opens if the card waits where it is. */
  opening: TaskStatus | null;
}

export default function BoardScreen() {
  const { t } = useTranslation();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const now = useNow();
  const { project, tasks, syncer } = useAccount();
  const actions = useTaskActions();
  const columnColors = useColumnColors(project);
  const [active, setActive] = useState<TaskStatus>("todo");
  const [sheet, setSheet] = useState<"list" | "colors" | "new" | "edit" | null>(null);
  const [actionsFor, setActionsFor] = useState<string | null>(null);
  const [pulling, setPulling] = useState(false);

  const [searching, setSearching] = useState(false);
  const [filters, setFilters] = useState(NO_FILTERS);

  const found = filterTasks(tasks, filters, now);
  const items = columnOf(found, project?.id, active);
  /** A dragged card and where it goes if it is released now. */
  const [landing, setLanding] = useState<Landing | null>(null);
  /** The column a dragged card is asking for, and since when. */
  const waiting = useRef<{ status: TaskStatus | null; since: number }>({ status: null, since: 0 });
  /** How far to each side the finger has been in this drag. */
  const reach = useRef({ left: Infinity, right: -Infinity });
  const list = useRef<FlatList<Task>>(null);
  const scrolled = useRef(0);
  const filtering = JSON.stringify(filters) !== JSON.stringify(NO_FILTERS);
  const tags = [
    ...new Set(
      tasks
        .filter((task) => task.project_id === project?.id && !task.deleted_at)
        .flatMap((task) => task.tags),
    ),
  ].sort((a, b) => a.localeCompare(b));
  const next = nextColumn(active);

  /** Another column a dragged card asks for: at a side of the list or on a tab. */
  function columnAsked(finger: Point, boxOf: BoxOf): TaskStatus | null {
    const tab = COLUMNS.find(({ status }) => contains(boxOf(`tab:${status}`), finger));
    if (tab) return tab.status;
    const area = boxOf("list");
    if (!area) return null;
    // A card held near a side and moved up or down asks for nothing.
    reach.current.left = Math.min(reach.current.left, finger.x);
    reach.current.right = Math.max(reach.current.right, finger.x);
    const column = order(active);
    const { left, right } = reach.current;
    if (finger.x > area.x + area.width - SIDE && finger.x - left > PULL) {
      return COLUMNS[column + 1]?.status ?? null;
    }
    if (finger.x < area.x + SIDE && right - finger.x > PULL) {
      return COLUMNS[column - 1]?.status ?? null;
    }
    return null;
  }
  function land(next: Landing) {
    const same =
      next.index === landing?.index &&
      next.status === landing.status &&
      next.opening === landing.opening;
    if (!same) setLanding(next);
    return next;
  }
  function dragOver(id: string, finger: Point, boxOf: BoxOf): Landing {
    const asked = columnAsked(finger, boxOf);
    const opening = asked === active ? null : asked;
    if (opening !== waiting.current.status) {
      waiting.current = { status: opening, since: Date.now() };
    } else if (opening && Date.now() - waiting.current.since > OPEN_MS) {
      scrolled.current = 0;
      setActive(opening);
    }
    if (asked && contains(boxOf(`tab:${asked}`), finger)) {
      const column = columnOf(tasks, project?.id, asked);
      const own = column.findIndex((task) => task.id === id);
      return land({ id, status: asked, index: own < 0 ? column.length : own, opening });
    }
    const area = boxOf("list");
    const step = area ? scrollStep(finger.y, area) : 0;
    if (step !== 0) {
      const offset = Math.max(0, scrolled.current + step);
      list.current?.scrollToOffset({ offset, animated: false });
    }
    const middles = items
      .filter((task) => task.id !== id)
      .map((task) => {
        const box = boxOf(`card:${task.id}`);
        return box ? box.y + box.height / 2 : null;
      });
    return land({ id, status: active, index: placeAt(middles, finger.y), opening });
  }
  function drop(id: string, target: Landing | null) {
    setLanding(null);
    reach.current = { left: Infinity, right: -Infinity };
    waiting.current = { status: null, since: 0 };
    const task = tasks.find((item) => item.id === id);
    if (!task || !target) return;
    const { status, index } = target;
    const from = columnOf(tasks, project?.id, status).indexOf(task);
    if (index !== from) actions.place(task, status, index);
  }
  function dragLabel(id: string) {
    const task = tasks.find((item) => item.id === id);
    const status = landing?.status ?? active;
    const column = columnOf(tasks, project?.id, status);
    const from = column.findIndex((item) => item.id === id);
    const place = t("mobile.board.place", {
      place: (landing?.index ?? from) + 1,
      total: column.length + (from < 0 ? 1 : 0),
    });
    const { titleKey } = COLUMNS.find((item) => item.status === status)!;
    return { title: task?.title ?? "", place: `${t(titleKey)} · ${place}` };
  }
  /** The side of a card where the line that marks the landing goes. */
  function lineAt(id: string): "top" | "bottom" | null {
    if (landing?.status !== active || items[landing.index]?.id === landing.id) return null;
    const others = items.filter((task) => task.id !== landing.id);
    if (others[landing.index]?.id === id) return "top";
    return landing.index === others.length && others.at(-1)?.id === id ? "bottom" : null;
  }

  async function refresh() {
    setPulling(true);
    await syncer.sync();
    setPulling(false);
  }

  // A filter hides cards, and with them the real places.
  const drag = filtering ? null : { onFrame: dragOver, onEnd: drop, label: dragLabel };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, paddingTop: insets.top }}>
      <Header
        onProjects={() => setSheet("list")}
        onSearch={() => {
          setSearching(!searching);
          setFilters(NO_FILTERS);
        }}
      />
      {searching ? (
        <SearchBar
          filters={filters}
          tags={tags}
          onChange={setFilters}
          onClose={() => {
            setSearching(false);
            setFilters(NO_FILTERS);
          }}
        />
      ) : null}
      <DragArea drag={drag} onHold={setActionsFor}>
        <View
          role="tablist"
          aria-label={t("tasks.columns.tablistLabel")}
          style={{
            flexDirection: "row",
            margin: 16,
            marginBottom: 0,
            padding: 4,
            gap: 4,
            borderWidth: 1,
            borderRadius: 10,
            borderColor: colors.line,
            backgroundColor: colors.surface,
          }}
        >
          {COLUMNS.map(({ status, labelKey }) => (
            <DragSpot key={status} name={`tab:${status}`} style={{ flexGrow: 1 }}>
              <ColumnTab
                over={landing?.opening === status}
                label={t(labelKey)}
                count={columnOf(found, project?.id, status).length}
                color={columnColors[status]}
                active={status === active}
                onPress={() => (status === active ? setSheet("colors") : setActive(status))}
              />
            </DragSpot>
          ))}
        </View>
        <DragSpot name="list" style={{ flex: 1 }}>
          <FlatList
            // A new list for each column starts from the top.
            key={active}
            ref={list}
            onScroll={(event) => {
              scrolled.current = event.nativeEvent.contentOffset.y;
            }}
            scrollEventThrottle={16}
            data={items}
            keyExtractor={(task) => task.id}
            refreshing={pulling}
            keyboardShouldPersistTaps="handled"
            onRefresh={() => void refresh()}
            contentContainerStyle={{ padding: 16, paddingBottom: 96, gap: 12 }}
            ListEmptyComponent={
              <View
                style={{
                  padding: 40,
                  alignItems: "center",
                  borderWidth: 1,
                  borderStyle: "dashed",
                  borderRadius: 8,
                  borderColor: landing?.status === active ? colors.fg : colors.lineStrong,
                }}
              >
                <Text size={14} color="muted">
                  {t(filtering ? "mobile.search.none" : "tasks.columns.empty")}
                </Text>
              </View>
            }
            renderItem={({ item }) => (
              <DragCard id={item.id} style={{ opacity: landing?.id === item.id ? 0.3 : 1 }}>
                <TaskCard
                  task={item}
                  now={now}
                  color={columnColors[active]}
                  nextLabel={t(next.titleKey)}
                  drags={!filtering}
                  onOpen={() => router.push({ pathname: "/task", params: { id: item.id } })}
                  onNext={() => actions.move(item, next.status)}
                  onActions={() => setActionsFor(item.id)}
                />
                <LandingLine side={lineAt(item.id)} />
              </DragCard>
            )}
          />
          {landing?.opening ? (
            <OpeningSide
              color={columnColors[landing.opening]}
              side={order(landing.opening) > order(active) ? "right" : "left"}
            />
          ) : null}
        </DragSpot>
      </DragArea>
      <NewTaskButton
        disabled={!project}
        onPress={() => router.push({ pathname: "/task", params: { status: active } })}
      />
      <ProjectSheets open={sheet} onChange={setSheet} />
      <TaskActionsSheet
        taskId={actionsFor}
        reorderable={!filtering}
        onClose={() => setActionsFor(null)}
      />
    </View>
  );
}

const order = (status: TaskStatus) => COLUMNS.findIndex((column) => column.status === status);

/** Says that waiting at this side opens the column of this colour. */
function OpeningSide({ color, side }: { color: string; side: "left" | "right" }) {
  return (
    <View
      pointerEvents="none"
      style={{
        position: "absolute",
        top: 16,
        bottom: 16,
        [side]: 3,
        width: 6,
        borderRadius: 3,
        backgroundColor: color,
      }}
    />
  );
}

/** In the middle of the space between two cards. */
function LandingLine({ side }: { side: "top" | "bottom" | null }) {
  const colors = useColors();
  if (!side) return null;
  return (
    <View
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        [side]: -8,
        height: 4,
        borderRadius: 2,
        backgroundColor: colors.fg,
      }}
    />
  );
}

function Header(props: { onProjects: () => void; onSearch: () => void }) {
  const { t } = useTranslation();
  const colors = useColors();
  const router = useRouter();
  const { project, tasks } = useAccount();
  const name = useProjectName()(project);
  const status = useSyncStatus();
  const trashed = tasks.filter((task) => task.deleted_at).length;
  return (
    <View
      style={{
        minHeight: 64,
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        paddingLeft: 16,
        paddingRight: 8,
        borderBottomWidth: 1,
        borderColor: colors.line,
      }}
    >
      <LogoBars height={22} />
      <View style={{ flex: 1 }}>
        <Pressable
          role="button"
          aria-label={t("mobile.board.chooseProject", { name })}
          onPress={props.onProjects}
          hitSlop={{ top: 12, left: 8, right: 8 }}
          style={{ flexDirection: "row", alignItems: "center", gap: 4 }}
        >
          <Text size={18} font="semibold" numberOfLines={1} style={{ flexShrink: 1 }}>
            {name}
          </Text>
          <ChevronDown size={18} color={colors.muted} />
        </Pressable>
        <Pressable
          role="button"
          aria-label={`${t("mobile.sync.title")}: ${status.label}`}
          onPress={() => router.push("/sync")}
          hitSlop={{ bottom: 12, left: 8, right: 8 }}
          style={{ flexDirection: "row", alignItems: "center", gap: 6 }}
        >
          <Dot
            size={6}
            color={
              status.tone === "ok"
                ? colors.done
                : status.tone === "problem"
                  ? colors.danger
                  : colors.muted
            }
          />
          <Text size={12} color={status.tone === "problem" ? "danger" : "muted"} numberOfLines={1}>
            {status.label}
          </Text>
        </Pressable>
      </View>
      <IconButton icon={Search} label={t("tasks.filters.searchLabel")} onPress={props.onSearch} />
      <IconButton
        icon={Trash2}
        label={`${t("navigation.trash")}: ${t("tasks.trash.count", {
          count: trashed,
          formattedCount: trashed,
        })}`}
        onPress={() => router.push("/trash")}
      />
    </View>
  );
}

interface ColumnTabProps {
  label: string;
  count: number;
  color: string;
  active: boolean;
  /** A dragged card is on it. */
  over: boolean;
  onPress: () => void;
}

function ColumnTab({ label, count, color, active, over, onPress }: ColumnTabProps) {
  const { t } = useTranslation();
  const colors = useColors();
  return (
    <Pressable
      role="tab"
      aria-selected={active}
      aria-label={`${label}, ${count}`}
      accessibilityHint={active ? t("mobile.board.colors") : undefined}
      onPress={onPress}
      style={{
        minHeight: 44,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 6,
        paddingHorizontal: 6,
        borderRadius: 7,
        backgroundColor: active ? colors.fg : over ? colors.lineStrong : "transparent",
      }}
    >
      <Dot color={color} size={active ? 12 : 8} />
      <Text size={12.5} font="mono" color={active ? "bg" : over ? "fg" : "muted"} numberOfLines={1}>
        {label} {count}
      </Text>
    </Pressable>
  );
}
