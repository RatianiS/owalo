/** Four bottles, one per size — 16, 24, 32 and 40oz. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={className}>
      <rect x="3" y="15" width="5.5" height="14" rx="2.75" fill="#f472b6" />
      <rect x="10" y="11" width="5.5" height="18" rx="2.75" fill="#38bdf8" />
      <rect x="17" y="7" width="5.5" height="22" rx="2.75" fill="#a78bfa" />
      <rect x="24" y="3" width="5.5" height="26" rx="2.75" fill="#34d399" />
    </svg>
  );
}
