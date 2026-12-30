import { useRouter } from "expo-router";
import ChevronDown from "lucide-react-native/icons/chevron-down";
import Search from "lucide-react-native/icons/search";
import Trash2 from "lucide-react-native/icons/trash-2";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { FlatList, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { TaskStatus } from "@/data/types";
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
import { columnOf } from "@/features/tasks/column";
import { useTaskActions } from "@/features/tasks/useTaskActions";
import { IconButton } from "@/ui/Button";
import { LogoBars } from "@/ui/Logo";
import { Text } from "@/ui/Text";
import { useColors } from "@/ui/theme";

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
  const filtering = JSON.stringify(filters) !== JSON.stringify(NO_FILTERS);
  const tags = [
    ...new Set(
      tasks
        .filter((task) => task.project_id === project?.id && !task.deleted_at)
        .flatMap((task) => task.tags),
    ),
  ].sort((a, b) => a.localeCompare(b));
  const next = nextColumn(active);

  async function refresh() {
    setPulling(true);
    await syncer.sync();
    setPulling(false);
  }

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
          <ColumnTab
            key={status}
            label={t(labelKey)}
            count={columnOf(found, project?.id, status).length}
            color={columnColors[status]}
            active={status === active}
            onPress={() => (status === active ? setSheet("colors") : setActive(status))}
          />
        ))}
      </View>
      <FlatList
        // A new list for each column starts from the top.
        key={active}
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
              borderColor: colors.lineStrong,
            }}
          >
            <Text size={14} color="muted">
              {t(filtering ? "mobile.search.none" : "tasks.columns.empty")}
            </Text>
          </View>
        }
        renderItem={({ item }) => (
          <TaskCard
            task={item}
            now={now}
            color={columnColors[active]}
            nextLabel={t(next.titleKey)}
            onOpen={() => router.push({ pathname: "/task", params: { id: item.id } })}
            onNext={() => actions.move(item, next.status)}
            onActions={() => setActionsFor(item.id)}
          />
        )}
      />
      <NewTaskButton
        disabled={!project}
        onPress={() => router.push({ pathname: "/task", params: { status: active } })}
      />
      <ProjectSheets open={sheet} onChange={setSheet} />
      <TaskActionsSheet taskId={actionsFor} reorderable={!filtering} onClose={() => setActionsFor(null)} />
    </View>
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
          <Text
            size={12}
            font="mono"
            color={status.tone === "problem" ? "danger" : "muted"}
            numberOfLines={1}
          >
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
  onPress: () => void;
}

function ColumnTab({ label, count, color, active, onPress }: ColumnTabProps) {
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
        flexGrow: 1,
        minHeight: 44,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 6,
        paddingHorizontal: 6,
        borderRadius: 7,
        backgroundColor: active ? colors.fg : "transparent",
      }}
    >
      <Dot color={color} size={active ? 12 : 8} />
      <Text size={12.5} font="mono" color={active ? "bg" : "muted"} numberOfLines={1}>
        {label} {count}
      </Text>
    </Pressable>
  );
}
