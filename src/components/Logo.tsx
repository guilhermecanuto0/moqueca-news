export function Logo({ light = false }: { light?: boolean }) {
  return (
    <span className="flex items-center gap-2 select-none">
      {/* panela de barro estilizada */}
      <svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true">
        <path d="M9 9c0-2 1.5-3 3-3M17 8c0-2.5 1.5-3.5 3-3.5M24 9c0-2 1.5-3 3-3" stroke="#40c3d6" strokeWidth="2" fill="none" strokeLinecap="round" />
        <ellipse cx="17" cy="14" rx="14" ry="3.2" fill="#c92a7c" />
        <path d="M3.5 14.5c0 8.5 6 14 13.5 14s13.5-5.5 13.5-14" fill="#ec3f97" />
        <rect x="0.5" y="13" width="4" height="2.6" rx="1.3" fill="#c92a7c" />
        <rect x="29.5" y="13" width="4" height="2.6" rx="1.3" fill="#c92a7c" />
      </svg>
      <span className={`headline text-2xl sm:text-[28px] font-extrabold leading-none ${light ? "text-white" : "text-foreground"}`}>
        moqueca<span className="text-brand">.news</span>
      </span>
    </span>
  );
}
