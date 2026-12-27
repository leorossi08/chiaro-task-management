import { useTranslation } from "react-i18next";

const SKELETON_COLUMNS = ["tasks.columns.todo", "tasks.columns.doing", "tasks.columns.done"] as const;

export function BoardSkeleton() {
  const { t } = useTranslation();

  return (
    <div
      className="flex gap-4 overflow-hidden lg:grid lg:grid-cols-3 lg:gap-6"
      aria-label={t("tasks.loadingBoard")}
    >
      {SKELETON_COLUMNS.map((key, idx) => (
        <div
          key={key}
          className={`flex w-full shrink-0 flex-col gap-3 sm:w-[320px] lg:w-auto ${
            idx > 0 ? "hidden sm:flex" : "flex"
          }`}
        >
          <div className="font-mono text-xs uppercase tracking-wider text-[#a1a1aa]">{t(key)}</div>
          <div className="h-24 rounded-[8px] border border-[#262626] bg-[#0a0a0a] animate-pulse" />
          <div className="h-24 rounded-[8px] border border-[#262626] bg-[#0a0a0a] animate-pulse" />
        </div>
      ))}
    </div>
  );
}
