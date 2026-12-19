export default function HeroBackground() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      <div
        className="hero-orb-a absolute -left-[12%] -top-[18%] h-[68vh] w-[68vw] rounded-full opacity-90 blur-3xl"
        style={{
          background:
            'radial-gradient(circle, rgba(16, 185, 129, 0.28) 0%, rgba(16, 185, 129, 0.06) 45%, transparent 72%)',
        }}
      />
      <div
        className="hero-orb-b absolute -right-[14%] top-[8%] h-[64vh] w-[62vw] rounded-full opacity-85 blur-3xl"
        style={{
          background:
            'radial-gradient(circle, rgba(56, 189, 248, 0.24) 0%, rgba(14, 165, 233, 0.05) 48%, transparent 74%)',
        }}
      />
      <div
        className="hero-orb-c absolute -bottom-[22%] left-[22%] h-[58vh] w-[58vw] rounded-full opacity-75 blur-3xl"
        style={{
          background:
            'radial-gradient(circle, rgba(20, 184, 166, 0.22) 0%, rgba(16, 185, 129, 0.04) 52%, transparent 74%)',
        }}
      />

      <svg
        className="absolute inset-0 h-full w-full opacity-[0.45]"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <pattern id="fb-dot-grid" width="28" height="28" patternUnits="userSpaceOnUse">
            <circle cx="1.5" cy="1.5" r="1" fill="var(--fb-line-strong)" fillOpacity="0.65" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#fb-dot-grid)" />
      </svg>

      <svg
        className="absolute inset-0 h-full w-full"
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <linearGradient id="fb-wave-a" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="var(--fb-accent)" stopOpacity="0" />
            <stop offset="28%" stopColor="var(--fb-accent)" stopOpacity="0.55" />
            <stop offset="72%" stopColor="var(--fb-accent-2)" stopOpacity="0.5" />
            <stop offset="100%" stopColor="var(--fb-accent-2)" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="fb-wave-b" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="var(--fb-accent-2)" stopOpacity="0" />
            <stop offset="35%" stopColor="var(--fb-accent-2)" stopOpacity="0.35" />
            <stop offset="68%" stopColor="var(--fb-accent)" stopOpacity="0.4" />
            <stop offset="100%" stopColor="var(--fb-accent)" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="fb-wave-fill" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="var(--fb-accent)" stopOpacity="0.14" />
            <stop offset="100%" stopColor="var(--fb-accent)" stopOpacity="0" />
          </linearGradient>
        </defs>

        <g className="hero-wave-a">
          <path
            d="M-80 650 C 120 560, 260 710, 460 610 C 660 510, 810 660, 1020 520 C 1200 400, 1340 480, 1540 360 L 1540 940 L -80 940 Z"
            fill="url(#fb-wave-fill)"
          />
          <path
            d="M-80 650 C 120 560, 260 710, 460 610 C 660 510, 810 660, 1020 520 C 1200 400, 1340 480, 1540 360"
            stroke="url(#fb-wave-a)"
            strokeWidth="2.25"
          />
        </g>
        <path
          className="hero-wave-b"
          d="M-80 710 C 140 620, 300 760, 500 660 C 700 560, 840 700, 1060 565 C 1240 455, 1360 525, 1540 415"
          stroke="url(#fb-wave-b)"
          strokeWidth="1.5"
        />
        <path
          className="hero-wave-c"
          d="M-80 590 C 130 500, 280 650, 470 550 C 660 450, 790 590, 990 450 C 1180 320, 1330 410, 1540 290"
          stroke="url(#fb-wave-b)"
          strokeWidth="1.25"
          strokeDasharray="6 6"
          opacity="0.7"
        />
        <path
          className="hero-wave-b"
          d="M-80 230 C 160 320, 320 120, 560 220 C 800 320, 960 110, 1200 185 C 1340 230, 1440 160, 1540 130"
          stroke="url(#fb-wave-a)"
          strokeWidth="1.6"
          opacity="0.65"
        />
        <path
          className="hero-wave-a"
          d="M-80 175 C 180 265, 340 75, 580 170 C 820 265, 980 60, 1220 135 C 1360 180, 1450 115, 1540 85"
          stroke="url(#fb-wave-b)"
          strokeWidth="1.15"
          opacity="0.5"
        />
      </svg>

      <div
        className="absolute inset-0 opacity-[0.045]"
        style={{
          backgroundImage:
            "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 240 240' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")",
        }}
      />
    </div>
  );
}
