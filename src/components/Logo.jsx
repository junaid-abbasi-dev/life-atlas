export function LogoMark({ className = "brand-mark" }) {
  return (
    <svg className={className} viewBox="0 0 28 28" aria-hidden="true">
      <circle cx="14" cy="14" r="11" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <ellipse cx="14" cy="14" rx="5" ry="11" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <path d="M3 14h22" fill="none" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  )
}
