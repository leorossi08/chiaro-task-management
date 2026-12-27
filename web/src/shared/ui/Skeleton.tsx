export function BoardSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-6 md:grid-cols-3" aria-label="Carregando tarefas">
      {["A FAZER", "FAZENDO", "FEITO"].map((label) => (
        <div key={label} className="flex flex-col gap-3">
          <div className="font-mono text-xs uppercase tracking-wider text-[#a1a1aa]">{label}</div>
          <div className="h-24 rounded-[8px] border border-[#262626] bg-[#0a0a0a] animate-pulse" />
          <div className="h-24 rounded-[8px] border border-[#262626] bg-[#0a0a0a] animate-pulse" />
        </div>
      ))}
    </div>
  );
}
