import { newReach, OPEN_AGAIN_MS, OPEN_MS, sideAsked } from "@web/shared/lib/columnTurn";
import { useRouter } from "expo-router";
import ChevronDown from "lucide-react-native/icons/chevron-down";
import Search from "lucide-react-native/icons/search";
import Trash2 from "lucide-react-native/icons/trash-2";
import { useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { FlatList, Pressable, View } from "react-native";
import Animated, { useReducedMotion } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { Task, TaskStatus } from "@/data/types";
import { useAccount } from "@/features/account/AccountProvider";
import { COLUMNS, useColumnColors } from "@/features/projects/colors";
import { Dot, ProjectSheets, useProjectName } from "@/features/projects/ProjectSheets";
import { filterTasks, NO_FILTERS } from "@/features/search/filter";
import { SearchBar } from "@/features/search/SearchBar";
import { useSyncStatus } from "@/features/sync/useSyncStatus";
import { DragHint, useDragHint } from "@/features/tasks/DragHint";
import { NewTaskButton } from "@/features/tasks/NewTaskButton";
import { TaskActionsSheet } from "@/features/tasks/TaskActionsSheet";
import { TaskCard } from "@/features/tasks/TaskCard";
import { useNow } from "@/features/tasks/useNow";
import { columnOf, placeAt } from "@/features/tasks/column";
import { useTaskActions } from "@/features/tasks/useTaskActions";
import { IconButton } from "@/ui/Button";
import {
  contains,
  DragArea,
  DragCard,
  DragSpot,
  type Box,
  type BoxOf,
  type Point,
} from "@/ui/DragArea";
import { LogoBars } from "@/ui/Logo";
import { SceneBackground } from "@/ui/SceneBackground";
import { Text } from "@/ui/Text";
import { useColors } from "@/ui/theme";

/** Near the top or the bottom of the list, a dragged card makes it scroll. */
const EDGE = 80;
const MAX_STEP = 14;
const GAP = 12;
/** Room below the last card for the button of a new task. */
const BOTTOM = 96;
/** The cards make room for the dragged one, and the column that opens slides in. */
const ROOM_MS = 200;
const TURN_MS = 260;

function scrollStep(y: number, list: { y: number; height: number }): number {
  const above = list.y + EDGE - y;
  const below = y - (list.y + list.height - EDGE);
  const depth = Math.min(1, Math.max(above, below) / EDGE);
  return depth <= 0 ? 0 : (above > below ? -1 : 1) * depth * MAX_STEP;
}

interface Landing {
  id: string;
  status: TaskStatus;
  /** Among the other cards of the column. */
  index: number;
  /** The column that opens if the card waits where it is. */
  opening: TaskStatus | null;
  /** The height of the dragged card, and how far its own place is from the landing. */
  height: number;
  shift: number;
  /** The wait that opens the column. */
  wait: number;
}

interface Waiting {
  status: TaskStatus | null;
  since: number;
  wait: number;
}
const NOT_WAITING: Waiting = { status: null, since: 0, wait: OPEN_MS };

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
  const dragHint = useDragHint();

  const [searching, setSearching] = useState(false);
  const [filters, setFilters] = useState(NO_FILTERS);

  const found = filterTasks(tasks, filters, now);
  const items = columnOf(found, project?.id, active);
  /** A dragged card and where it goes if it is released now. */
  const [target, setLanding] = useState<Landing | null>(null);
  /** The tasks at the release. The cards stay where they are until the change is saved. */
  const [released, setReleased] = useState<Task[] | null>(null);
  const landing = released && released !== tasks ? null : target;
  const [turn, setTurn] = useState(0);
  const still = useReducedMotion();
  const height = useRef(0);
  /** The column a dragged card is asking for, and since when. */
  const waiting = useRef<Waiting>(NOT_WAITING);
  /** How far to each side the finger has been in this drag. */
  const reach = useRef(newReach());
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

  /** Another column a dragged card asks for: at a side of the list or on a tab. */
  function columnAsked(finger: Point, boxOf: BoxOf): TaskStatus | null {
    const tab = COLUMNS.find(({ status }) => contains(boxOf(`tab:${status}`), finger));
    if (tab) return tab.status;
    const area = boxOf("list");
    if (!area) return null;
    const side = sideAsked(finger.x, { left: area.x, right: area.x + area.width }, reach.current);
    if (side !== 0) return COLUMNS[order(active) + side]?.status ?? null;
    return null;
  }
  function land(next: Landing) {
    const same =
      next.index === landing?.index &&
      next.status === landing.status &&
      next.opening === landing.opening &&
      next.shift === landing.shift;
    if (!same) setLanding(next);
    return next;
  }
  function dragOver(id: string, finger: Point, boxOf: BoxOf): Landing {
    setReleased(null);
    height.current = boxOf(`card:${id}`)?.height ?? height.current;
    const asked = columnAsked(finger, boxOf);
    const opening = asked === active ? null : asked;
    if (opening !== waiting.current.status) {
      // Straight from one column to the next: the card is still at the side.
      const wait = waiting.current.status ? OPEN_AGAIN_MS : OPEN_MS;
      waiting.current = { status: opening, since: Date.now(), wait };
    } else if (opening && Date.now() - waiting.current.since > waiting.current.wait) {
      scrolled.current = 0;
      setTurn(order(opening) - order(active));
      setActive(opening);
    }
    const sizes = { height: height.current, wait: waiting.current.wait };
    if (asked && contains(boxOf(`tab:${asked}`), finger)) {
      const column = columnOf(tasks, project?.id, asked);
      const own = column.findIndex((task) => task.id === id);
      const index = own < 0 ? column.length : own;
      return land({ id, status: asked, index, opening, shift: 0, ...sizes });
    }
    const area = boxOf("list");
    const step = area ? scrollStep(finger.y, area) : 0;
    if (step !== 0) {
      const offset = Math.max(0, scrolled.current + step);
      list.current?.scrollToOffset({ offset, animated: false });
    }
    const others = items.filter((task) => task.id !== id).map((task) => boxOf(`card:${task.id}`));
    const middles = others.map((box) => (box ? box.y + box.height / 2 : null));
    const index = placeAt(middles, finger.y);
    const from = items.findIndex((task) => task.id === id);
    const own = boxOf(`card:${id}`);
    let shift = 0;
    if (own && index > from) shift = bottomOf(others[index - 1] ?? own) - bottomOf(own);
    if (own && index < from) shift = (others[index] ?? own).y - own.y;
    return land({ id, status: active, index, opening, shift, ...sizes });
  }
  /** Where the card lands on the screen. */
  function placeOf({ id, status, index, shift, height }: Landing, boxOf: BoxOf): Box | undefined {
    if (status !== active) return undefined;
    const own = boxOf(`card:${id}`);
    if (own) return { ...own, y: own.y + shift };
    const others = items.filter((task) => task.id !== id);
    const after = boxOf(`card:${others[index]?.id}`);
    if (after) return { ...after, height };
    const before = boxOf(`card:${others[index - 1]?.id}`);
    if (before) return { ...before, y: bottomOf(before) + GAP, height };
    const area = boxOf("list");
    return area && { ...area, y: area.y + 16, height };
  }
  function drop(id: string, target: Landing | null, boxOf: BoxOf): Box | undefined {
    setLanding(null);
    reach.current = newReach();
    waiting.current = NOT_WAITING;
    dragHint.dismiss();
    const task = tasks.find((item) => item.id === id);
    if (!task || !target) return;
    const { status, index } = target;
    const from = columnOf(tasks, project?.id, status).indexOf(task);
    if (index !== from) {
      setLanding({ ...target, opening: null });
      setReleased(tasks);
      actions.place(task, status, index);
    }
    return placeOf(target, boxOf);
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
  const from = items.findIndex((task) => task.id === landing?.id);
  /** How far a card moves away, so that the dragged one has its place open. */
  function shiftOf(at: number): number {
    if (landing?.status !== active) return 0;
    if (at === from) return landing.shift;
    const room = landing.height + GAP;
    if (from < 0) return at >= landing.index ? room : 0;
    if (at > from && at <= landing.index) return -room;
    return at < from && at >= landing.index ? room : 0;
  }
  /** Marks the place in a column that is not the card's own. There, the card marks it itself. */
  function slotAt(at: number): "before" | "after" | null {
    if (landing?.status !== active || from >= 0) return null;
    if (at === landing.index) return "before";
    return at === items.length - 1 && landing.index > at ? "after" : null;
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
      <SceneBackground />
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
                onPress={() => {
                  if (status === active) return setSheet("colors");
                  setTurn(0);
                  setActive(status);
                }}
              />
            </DragSpot>
          ))}
        </View>
        <DragSpot name="list" style={{ flex: 1 }}>
          <SlideIn
            // A new list for each column starts from the top.
            key={active}
            from={still ? 0 : turn}
          >
            <FlatList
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
              contentContainerStyle={{
                padding: 16,
                paddingBottom: BOTTOM + (landing ? landing.height + GAP : 0),
                gap: GAP,
              }}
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
              renderItem={({ item, index }) => (
                <DragCard id={item.id}>
                  <Slot at={slotAt(index)} height={landing?.height ?? 0} />
                  <Animated.View
                    style={{
                      opacity: landing?.id === item.id ? 0.3 : 1,
                      transform: [{ translateY: shiftOf(index) }],
                      // Without a drag, the cards are already in their places.
                      transitionProperty: "transform",
                      transitionDuration: landing && !still ? ROOM_MS : 0,
                      transitionTimingFunction: "ease-out",
                    }}
                  >
                    <TaskCard
                      task={item}
                      now={now}
                      color={columnColors[active]}
                      drags={!filtering}
                      onOpen={() => router.push({ pathname: "/task", params: { id: item.id } })}
                      onActions={() => setActionsFor(item.id)}
                    />
                  </Animated.View>
                  {index === 0 && dragHint.visible && !filtering ? (
                    <DragHint onDismiss={dragHint.dismiss} />
                  ) : null}
                </DragCard>
              )}
            />
          </SlideIn>
          {landing?.opening ? (
            <OpeningSide
              key={`opening:${landing.opening}`}
              wait={still ? 0 : landing.wait}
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

const bottomOf = (box: Box) => box.y + box.height;

/** A column opened by a drag comes from its own side. */
function SlideIn({ from, children }: { from: number; children: ReactNode }) {
  return (
    <Animated.View
      style={[
        { flex: 1 },
        from !== 0 && {
          animationName: {
            from: { opacity: 0.4, transform: [{ translateX: Math.sign(from) * 96 }] },
            to: { opacity: 1, transform: [{ translateX: 0 }] },
          },
          animationDuration: TURN_MS,
          animationTimingFunction: "ease-out",
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

/** Grows while the card waits. When it is full, the column of this colour opens. */
function OpeningSide(props: { color: string; side: "left" | "right"; wait: number }) {
  const { color, side, wait } = props;
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        {
          position: "absolute",
          top: 16,
          bottom: 16,
          [side]: 3,
          width: 6,
          borderRadius: 3,
          backgroundColor: color,
        },
        wait > 0 && {
          animationName: {
            from: { transform: [{ scaleY: 0 }] },
            to: { transform: [{ scaleY: 1 }] },
          },
          animationDuration: wait,
          animationTimingFunction: "linear",
        },
      ]}
    />
  );
}

/** The open place for the dragged card. */
function Slot({ at, height }: { at: "before" | "after" | null; height: number }) {
  const colors = useColors();
  if (!at) return null;
  return (
    <View
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        top: at === "before" ? 0 : "100%",
        marginTop: at === "before" ? 0 : GAP,
        height,
        borderWidth: 1,
        borderStyle: "dashed",
        borderRadius: 8,
        borderColor: colors.lineStrong,
        backgroundColor: colors.hover,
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
