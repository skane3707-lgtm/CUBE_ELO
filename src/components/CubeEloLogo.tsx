export function CubeEloLogo({
  size = 28,
  showText = true,
  subtitle,
}: {
  size?: number;
  showText?: boolean;
  subtitle?: string;
}) {
  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      {/* Flat minimalist vector 3x3 Rubik's cube icon */}
      <svg
        width={size}
        height={size}
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        {/* Outer rounded 3x3 grid (flat monochrome stickers) */}
        <rect x="2" y="2" width="8" height="8" rx="1.6" fill="#F5F5F7" />
        <rect x="12" y="2" width="8" height="8" rx="1.6" fill="#F5F5F7" />
        <rect x="22" y="2" width="8" height="8" rx="1.6" fill="#9CA3AF" />

        <rect x="2" y="12" width="8" height="8" rx="1.6" fill="#F5F5F7" />
        <rect x="12" y="12" width="8" height="8" rx="1.6" fill="#4B5563" />
        <rect x="22" y="12" width="8" height="8" rx="1.6" fill="#F5F5F7" />

        <rect x="2" y="22" width="8" height="8" rx="1.6" fill="#9CA3AF" />
        <rect x="12" y="22" width="8" height="8" rx="1.6" fill="#F5F5F7" />
        <rect x="22" y="22" width="8" height="8" rx="1.6" fill="#F5F5F7" />
      </svg>

      {showText && (
        <div className="flex flex-col leading-none">
          <span className="text-[15px] font-bold tracking-tight text-white sm:text-base">
            CUBE <span className="font-medium text-neutral-400">ELO</span>
          </span>
          {subtitle && (
            <span className="mt-1 text-[10px] font-medium tracking-wider text-neutral-500">
              {subtitle}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
