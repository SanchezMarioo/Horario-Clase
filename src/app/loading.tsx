export default function Loading() {
  return (
    <div className="w-full max-w-[1440px] flex flex-col gap-4" aria-busy="true">
      <div className="pb-3 border-b-2 border-[var(--rule-medium)] flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-2">
          <span className="tech-skeleton h-3.5 w-44 block" />
          <span className="tech-skeleton h-6 w-64 block" />
        </div>
        <div className="flex items-center gap-2">
          <span className="tech-skeleton h-8 w-56 block" />
          <span className="tech-skeleton h-8 w-28 block" />
          <span className="tech-skeleton h-8 w-32 block" />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[360px_1fr] xl:grid-cols-[385px_1fr] gap-6 items-start">
        <div className="lg:border-r lg:border-[var(--rule-medium)] lg:pr-6">
          <div className="pb-3 border-b border-[var(--rule-medium)] flex items-center justify-between">
            <span className="tech-skeleton h-5 w-44 block" />
            <span className="tech-skeleton h-4 w-20 block" />
          </div>
          <div className="divide-y divide-[var(--rule-hairline)]">
            {Array.from({ length: 9 }).map((_, idx) => (
              <div key={idx} className="py-3 flex items-center justify-between gap-3">
                <span className="tech-skeleton h-4 w-48 block" />
                <span className="tech-skeleton h-4 w-20 block" />
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-3.5">
          <span className="tech-skeleton h-9 w-full block" />
          <span className="tech-skeleton h-[440px] w-full block" />
          <span className="tech-skeleton h-20 w-full block" />
        </div>
      </div>
    </div>
  );
}
