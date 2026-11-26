export default function AdminLoading() {
  return (
    <div className="w-full max-w-[1480px] flex flex-col gap-4" aria-busy="true">
      <div className="bg-[var(--bg-panel)] border border-[var(--rule-medium)] border-t-2 border-t-[var(--sig-active)] rounded-[4px] px-5 py-4 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="tech-skeleton h-9 w-36 block" />
          <div className="flex flex-col gap-1.5">
            <span className="tech-skeleton h-5 w-56 block" />
            <span className="tech-skeleton h-3 w-72 block" />
          </div>
        </div>
        <span className="tech-skeleton h-10 w-44 block" />
      </div>

      <span className="tech-skeleton h-10 w-96 block" />
      <span className="tech-skeleton h-16 w-full block" />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className="tech-skeleton h-20 w-full block" />
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <span className="tech-skeleton h-80 w-full block" />
        <span className="tech-skeleton h-80 w-full lg:col-span-2 block" />
      </div>
    </div>
  );
}
