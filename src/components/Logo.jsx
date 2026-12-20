export function LogoMark({ className = "brand-mark" }) {
  return (
    <svg className={className} viewBox="0 0 32 32" aria-hidden="true">
      <circle cx="16" cy="16" r="2.35" fill="currentColor" />
      <path
        d="M17.7 12.15c4.15-1.35 8.55 1.55 8.85 5.7.28 3.85-2.7 7.15-6.55 7.55"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.85"
        strokeLinecap="round"
      />
      <path
        d="M14.3 19.85c-4.15 1.35-8.55-1.55-8.85-5.7-.28-3.85 2.7-7.15 6.55-7.55"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.85"
        strokeLinecap="round"
      />
      <path
        d="M19.55 14.55c2.05.35 3.45 2.15 3.2 4.15"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinecap="round"
        opacity="0.72"
      />
      <path
        d="M12.45 17.45c-2.05-.35-3.45-2.15-3.2-4.15"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinecap="round"
        opacity="0.72"
      />
      <circle cx="25.6" cy="8.3" r="0.85" fill="currentColor" />
      <circle cx="6.5" cy="23.5" r="0.7" fill="currentColor" />
      <circle cx="23.4" cy="25.4" r="0.55" fill="currentColor" />
      <circle cx="8.8" cy="7.2" r="0.5" fill="currentColor" />
    </svg>
  )
}
