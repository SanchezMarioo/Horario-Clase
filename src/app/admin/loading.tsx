export default function AdminLoading() {
  return (
    <div className="w-full max-w-[1440px] flex flex-col gap-4" aria-busy="true">
      <div className="pb-3 border-b-2 border-[var(--rule-medium)] flex items-end justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="tech-skeleton h-8 w-32 block" />
          <div className="flex flex-col gap-1.5">
            <span className="tech-skeleton h-5 w-56 block" />
            <span className="tech-skeleton h-3.5 w-72 block" />
          </div>
        </div>
        <span className="tech-skeleton h-9 w-44 block" />
      </div>

      <span className="tech-skeleton h-9 w-96 block" />

      <div className="grid grid-cols-2 lg:grid-cols-4 divide-x divide-[var(--rule-hairline)] border-y border-[var(--rule-medium)] bg-[var(--bg-panel)]">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="p-4 flex flex-col gap-2">
            <span className="tech-skeleton h-3.5 w-28 block" />
            <span className="tech-skeleton h-6 w-16 block" />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <span className="tech-skeleton h-80 w-full block" />
        <span className="tech-skeleton h-80 w-full lg:col-span-2 block" />
      </div>
    </div>
  );
}
