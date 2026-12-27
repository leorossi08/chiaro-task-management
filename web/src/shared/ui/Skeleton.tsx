export function BoardSkeleton() {
  return (
    <div
      className="flex gap-4 overflow-hidden lg:grid lg:grid-cols-3 lg:gap-6"
      aria-label="Carregando tarefas"
    >
      {["A FAZER", "FAZENDO", "FEITO"].map((label, idx) => (
        <div
          key={label}
          className={`flex w-full shrink-0 flex-col gap-3 sm:w-[320px] lg:w-auto ${
            idx > 0 ? "hidden sm:flex" : "flex"
          }`}
        >
          <div className="font-mono text-xs uppercase tracking-wider text-[#a1a1aa]">{label}</div>
          <div className="h-24 rounded-[8px] border border-[#262626] bg-[#0a0a0a] animate-pulse" />
          <div className="h-24 rounded-[8px] border border-[#262626] bg-[#0a0a0a] animate-pulse" />
        </div>
      ))}
    </div>
  );
}
