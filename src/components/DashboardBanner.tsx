// Full-width dashboard banner — navy (#1d3557, the site's French-blue) with
// layered wave nuances. Shared by the teacher and student dashboards so they
// stay identical. The avatar is Yves' portrait by default (teacher); pass
// `initials` to show an initials circle instead (student — their own initials).
import portrait from "@/assets/yves-trionnaire-real.jpg";

export function DashboardBanner({
  title,
  subtitle,
  initials,
  hue,
}: {
  title: string;
  subtitle: string;
  initials?: string;
  hue?: number;
}) {
  return (
    <div className="relative overflow-hidden bg-[#1d3557] text-white">
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full"
        preserveAspectRatio="none"
        viewBox="0 0 1440 200"
      >
        <path d="M0 130 C 240 90, 480 170, 720 130 S 1200 90, 1440 140 V200 H0 Z" fill="#ffffff" opacity="0.08" />
        <path d="M0 160 C 300 120, 560 190, 860 150 S 1240 120, 1440 165 V200 H0 Z" fill="#0f2238" opacity="0.55" />
        <path d="M0 100 C 360 70, 620 120, 960 95 S 1300 75, 1440 105 V200 H0 Z" fill="#ffffff" opacity="0.05" />
      </svg>
      <div className="container relative mx-auto flex items-center gap-4 px-4 py-6">
        {initials ? (
          <div
            className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl text-xl font-semibold text-white ring-2 ring-white/40"
            style={{ backgroundColor: `hsl(${hue ?? 210}, 65%, 50%)` }}
          >
            {initials}
          </div>
        ) : (
          <img
            src={portrait}
            alt="Yves Trionnaire"
            className="h-16 w-16 rounded-2xl object-cover object-top ring-2 ring-white/40"
          />
        )}
        <div>
          <div className="text-2xl font-bold tracking-tight">{title}</div>
          <div className="text-sm text-white/80">{subtitle}</div>
        </div>
      </div>
    </div>
  );
}
