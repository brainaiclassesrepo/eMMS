export function Logo({ size = 40 }: { size?: number }) {
  const id = `emms-lg-${size}`;
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-label="EMMS logo" role="img">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fb923c" />
          <stop offset="1" stopColor="#f43f5e" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="18" fill="#f97316" />
      <rect width="64" height="64" rx="18" fill={`url(#${id})`} />
      <path d="M14 40 L32 22 L50 40" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M20 44 h24" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
      <circle cx="32" cy="15" r="4" fill="#fde68a" />
    </svg>
  );
}
