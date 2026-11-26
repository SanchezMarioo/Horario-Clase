export default function Loading() {
  return (
    <div className="w-full max-w-[1480px] flex flex-col gap-3" aria-busy="true">
      {/* Skeleton cabecera */}
      <div className="bg-[var(--bg-panel)] border border-[var(--rule-medium)] border-t-2 border-t-[var(--sig-active)] rounded-[4px] px-5 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-2">
          <span className="tech-skeleton h-3 w-40 block" />
          <span className="tech-skeleton h-6 w-64 block" />
        </div>
        <div className="flex items-center gap-2">
          <span className="tech-skeleton h-8 w-28 block" />
          <span className="tech-skeleton h-8 w-32 block" />
        </div>
      </div>

      {/* Skeleton tabs */}
      <div className="tech-skeleton h-9 w-80" />

      {/* Skeleton grid principal asimétrico */}
      <div className="grid grid-cols-1 lg:grid-cols-[410px_1fr] xl:grid-cols-[460px_1fr] gap-4 items-start">
        <div className="bg-[var(--bg-panel)] border border-[var(--rule-medium)] rounded-[4px] p-3 flex flex-col gap-3">
          <span className="tech-skeleton h-10 w-full block" />
          <span className="tech-skeleton h-16 w-full block" />
          <div className="grid grid-cols-2 gap-2">
            {Array.from({ length: 9 }).map((_, idx) => (
              <span key={idx} className="tech-skeleton h-20 w-full block" />
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-2.5">
          <span className="tech-skeleton h-24 w-full block" />
          <span className="tech-skeleton h-10 w-full block" />
          <span className="tech-skeleton h-[460px] w-full block" />
        </div>
      </div>
    </div>
  );
}
