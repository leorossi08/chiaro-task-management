import { SORT_OPTIONS } from "@web/features/tasks/types";
import Search from "lucide-react-native/icons/search";
import SlidersHorizontal from "lucide-react-native/icons/sliders-horizontal";
import X from "lucide-react-native/icons/x";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { TextInput, View } from "react-native";
import { Button, IconButton } from "@/ui/Button";
import { Choice } from "@/ui/Choice";
import { Sheet } from "@/ui/Sheet";
import { FONTS, Text } from "@/ui/Text";
import { useColors } from "@/ui/theme";
import { activeCount, NO_FILTERS, type Filters } from "./filter";

interface SearchBarProps {
  filters: Filters;
  /** Every tag of the project. */
  tags: string[];
  onChange: (filters: Filters) => void;
  onClose: () => void;
}

export function SearchBar({ filters, tags, onChange, onClose }: SearchBarProps) {
  const { t } = useTranslation();
  const colors = useColors();
  const [open, setOpen] = useState(false);
  const count = activeCount(filters);
  const edit = (changes: Partial<Filters>) => onChange({ ...filters, ...changes });

  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        margin: 16,
        marginBottom: 0,
        paddingLeft: 14,
        borderWidth: 1,
        borderRadius: 8,
        borderColor: colors.line,
        backgroundColor: colors.surface,
      }}
    >
      <Search size={18} color={colors.subtle} />
      <TextInput
        autoFocus
        aria-label={t("tasks.filters.searchLabel")}
        placeholder={t("tasks.filters.searchPlaceholder")}
        placeholderTextColor={colors.subtle}
        value={filters.search}
        onChangeText={(search) => edit({ search })}
        autoCorrect={false}
        returnKeyType="search"
        style={{
          flex: 1,
          minWidth: 0,
          minHeight: 48,
          paddingHorizontal: 10,
          fontFamily: FONTS.regular,
          fontSize: 16,
          color: colors.fg,
          outlineStyle: "none" as "solid",
        }}
      />
      {count > 0 ? (
        <Text size={13} font="mono">
          {count}
        </Text>
      ) : null}
      <IconButton
        icon={SlidersHorizontal}
        label={
          count > 0
            ? t("tasks.filters.activeCount", { count, formattedCount: count })
            : t("tasks.filters.toggleButton")
        }
        onPress={() => setOpen(true)}
      />
      <IconButton icon={X} label={t("common.close")} onPress={onClose} />
      <Sheet open={open} title={t("tasks.filters.toggleButton")} onClose={() => setOpen(false)}>
        {tags.length > 0 ? (
          <Choice
            wrap
            label={t("tasks.filters.tagLabel")}
            value={filters.tag}
            options={[
              { value: "", label: t("tasks.filters.allTags") },
              ...tags.map((tag) => ({ value: tag, label: tag })),
            ]}
            onChange={(tag) => edit({ tag })}
          />
        ) : null}
        <Button
          role="switch"
          aria-checked={filters.overdue}
          variant={filters.overdue ? "danger" : "outline"}
          label={t("tasks.filters.overdueOnly")}
          onPress={() => edit({ overdue: !filters.overdue })}
        />
        <Choice
          wrap
          label={t("tasks.sort.ariaLabel")}
          value={filters.sort}
          options={SORT_OPTIONS.map(({ value, labelKey }) => ({ value, label: t(labelKey) }))}
          onChange={(sort) => edit({ sort })}
        />
        <Button
          label={t("common.clear")}
          disabled={count === 0}
          onPress={() => onChange({ ...NO_FILTERS, search: filters.search })}
        />
      </Sheet>
    </View>
  );
}
