// Verbling-style lesson list/calendar toggle. Used by both student & teacher dashboards.
import { useMemo, useState } from "react";
import { CalendarPlus, ChevronLeft, ChevronRight, Video } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { LESSON_MINUTES } from "@/lib/packages";

export type LessonItem = {
  id: string;
  scheduled_at: string; // empty string when the item still needs scheduling
  duration_minutes: number;
  lesson_type: string;
  status: string;
  meet_link: string | null;
  // Display
  counterpartName: string; // student name (for teacher) or teacher name (for student)
  initials: string;
  colorHue: number; // 0-360, for the avatar
  reschedulePending?: boolean; // a reschedule proposal is awaiting a response
  // A paid lesson that hasn't been placed on the calendar yet (an unbooked
  // credit, or a lesson whose time is being re-picked). It has no date, so it
  // renders at the top of the list and never on the calendar.
  needsScheduling?: boolean;
  scheduleLabel?: string; // button text on a needs-scheduling card
};

type Props = {
  lessons: LessonItem[];
  onReschedule?: (id: string) => void;
  onCancel?: (id: string) => void;
  onSchedule?: (id: string) => void; // clicked the action on a needs-scheduling card
  rescheduleLabel?: string; // e.g. "Reschedule" or "Request reschedule"
  emptyText?: string;
  headerExtra?: React.ReactNode; // rendered to the left of the List/Calendar toggle
  scrollableList?: boolean;
  hideScheduleCount?: boolean; // hide the "· N" count on the "To schedule" header (it's shown in a stat tile already)
  hideScheduleHeader?: boolean; // hide the whole "To schedule" group header (redundant when the filter dropdown + card badges already say it)
};

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function startOfMonth(d: Date) {
  const o = new Date(d.getFullYear(), d.getMonth(), 1);
  return o;
}

export function LessonsView({ lessons, onReschedule, onCancel, onSchedule, rescheduleLabel = "Reschedule", emptyText = "No lessons yet.", headerExtra, scrollableList, hideScheduleCount, hideScheduleHeader }: Props) {
  const [view, setView] = useState<"list" | "calendar">("list");

  return (
    <div>
      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        {/* The filter dropdown only applies to the list; hide it in calendar view. */}
        <div className="min-w-0">{view === "list" ? headerExtra : null}</div>
        <div className="inline-flex self-end rounded-lg border bg-muted/30 p-1 sm:self-auto">
          <button
            type="button"
            onClick={() => setView("list")}
            className={cn(
              "rounded-md px-4 py-1.5 text-sm font-medium transition-colors",
              view === "list" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
            )}
          >
            List
          </button>
          <button
            type="button"
            onClick={() => setView("calendar")}
            className={cn(
              "rounded-md px-4 py-1.5 text-sm font-medium transition-colors",
              view === "calendar" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
            )}
          >
            Calendar
          </button>
        </div>
      </div>

      {view === "list" ? (
        <ListView lessons={lessons} onReschedule={onReschedule} onCancel={onCancel} onSchedule={onSchedule} rescheduleLabel={rescheduleLabel} emptyText={emptyText} scrollable={scrollableList} hideScheduleCount={hideScheduleCount} hideScheduleHeader={hideScheduleHeader} />
      ) : (
        <MonthCalendar lessons={lessons.filter((l) => !l.needsScheduling)} />
      )}
    </div>
  );
}

function ListView({ lessons, onReschedule, onCancel, onSchedule, rescheduleLabel, emptyText, scrollable, hideScheduleCount, hideScheduleHeader }: Required<Pick<Props, "lessons" | "rescheduleLabel" | "emptyText">> & Pick<Props, "onReschedule" | "onCancel" | "onSchedule"> & { scrollable?: boolean; hideScheduleCount?: boolean; hideScheduleHeader?: boolean }) {
  // Needs-scheduling items have no date, so they sit in their own section at the
  // top; everything else is grouped by day.
  const toSchedule = useMemo(() => lessons.filter((l) => l.needsScheduling), [lessons]);
  const dated = useMemo(() => lessons.filter((l) => !l.needsScheduling), [lessons]);

  // Group dated lessons by date label
  const groups = useMemo(() => {
    const map = new Map<string, LessonItem[]>();
    for (const l of dated) {
      const d = new Date(l.scheduled_at);
      const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(l);
    }
    return Array.from(map.entries()).map(([key, items]) => ({
      key,
      label: new Date(items[0].scheduled_at).toLocaleDateString(undefined, {
        weekday: "long", month: "long", day: "numeric", year: "numeric",
      }),
      items: items.sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at)),
    }));
  }, [dated]);

  if (lessons.length === 0) {
    return (
      <Card>
        <CardContent className="py-10 text-center text-muted-foreground">{emptyText}</CardContent>
      </Card>
    );
  }

  return (
    <div className={cn("space-y-6", scrollable && "max-h-[600px] overflow-y-auto pr-1")}>
      {toSchedule.length > 0 && (
        <div>
          {!hideScheduleHeader && (
            <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-[#e63946]">
              <span className="inline-block h-2 w-2 rounded-full bg-[#e63946]" />
              To schedule{hideScheduleCount ? "" : ` · ${toSchedule.length}`}
            </div>
          )}
          <div className="space-y-2">
            {toSchedule.map((l) => (
              <LessonRow
                key={l.id}
                lesson={l}
                onReschedule={onReschedule}
                onCancel={onCancel}
                onSchedule={onSchedule}
                rescheduleLabel={rescheduleLabel}
              />
            ))}
          </div>
        </div>
      )}
      {groups.map((g) => (
        <div key={g.key}>
          <div className="mb-2 text-sm font-semibold text-muted-foreground">{g.label}</div>
          <div className="space-y-2">
            {g.items.map((l) => (
              <LessonRow
                key={l.id}
                lesson={l}
                onReschedule={onReschedule}
                onCancel={onCancel}
                onSchedule={onSchedule}
                rescheduleLabel={rescheduleLabel}
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function LessonRow({ lesson, onReschedule, onCancel, onSchedule, rescheduleLabel }: { lesson: LessonItem; onReschedule?: (id: string) => void; onCancel?: (id: string) => void; onSchedule?: (id: string) => void; rescheduleLabel: string }) {
  // --- Needs-scheduling card: a paid lesson that isn't on the calendar yet. ---
  // No date/time, amber accent, and a single "Schedule" action.
  if (lesson.needsScheduling) {
    return (
      <Card className="overflow-hidden border-l-4 border-l-[#e63946]">
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
          <div
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-sm font-semibold text-primary-foreground"
            style={{ backgroundColor: `hsl(${lesson.colorHue}, 70%, 55%)` }}
          >
            {lesson.initials}
          </div>
          <div className="flex-1 min-w-0">
            <Badge className="bg-[#e63946] text-white hover:bg-[#e63946]">To schedule</Badge>
            <div className="mt-1 text-lg font-semibold text-muted-foreground">—</div>
            <div className="text-xs text-muted-foreground">
              {lesson.counterpartName} · {LESSON_MINUTES}-Minute Lesson
            </div>
          </div>
          {onSchedule && (
            <div className="flex items-center gap-2">
              <Button size="sm" onClick={() => onSchedule(lesson.id)}>
                <CalendarPlus className="h-4 w-4" /> {lesson.scheduleLabel ?? "Schedule"}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    );
  }

  const d = new Date(lesson.scheduled_at);
  const time = d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  // A lesson is only "over" when it's actually finished (end time + grace, or an
  // explicit completed/cancelled status) — NOT the instant its start time passes.
  // This keeps the Join link available to a student who connects late, and stops
  // an in-progress class from being mislabelled "Completed" (see Ryan, 2:05 join).
  const over = isLessonOver(lesson);
  const started = d.getTime() <= Date.now();
  const inProgress = started && !over;
  // Reschedule stays available right through the live window (a student can
  // message mid-class that they can't make it); cancel stays pre-start only.
  // Joining also stays open through the live window.
  const canJoin = Boolean(lesson.meet_link) && !over;
  // Left accent reflects the status, in the site palette: completed = grey,
  // in progress = brand green, scheduled = French-blue.
  const accent = over ? "border-l-muted-foreground/40" : inProgress ? "border-l-primary" : "border-l-[#1d3557]";
  return (
    <Card className={cn("overflow-hidden border-l-4", accent)}>
      <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
        <div
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-sm font-semibold text-primary-foreground"
          style={{ backgroundColor: `hsl(${lesson.colorHue}, 70%, 55%)` }}
        >
          {lesson.initials}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            {lesson.reschedulePending ? (
              <Badge className="bg-[#e63946] text-white hover:bg-[#e63946]">Reschedule pending</Badge>
            ) : over ? (
              <Badge variant="secondary">Completed</Badge>
            ) : inProgress ? (
              <Badge className="bg-primary text-primary-foreground hover:bg-primary">In progress</Badge>
            ) : (
              <Badge className="bg-[#1d3557] text-white hover:bg-[#1d3557]">Scheduled</Badge>
            )}
          </div>
          <div className="mt-1 text-lg font-semibold">{time}</div>
          <div className="text-xs text-muted-foreground">
            {lesson.counterpartName} · {LESSON_MINUTES}-Minute Lesson
          </div>
        </div>
        <div className="flex items-center gap-2">
          {canJoin && (
            <Button asChild variant={started ? "default" : "outline"} size="sm">
              <a href={lesson.meet_link!} target="_blank" rel="noreferrer">
                <Video className="h-4 w-4" /> Join
              </a>
            </Button>
          )}
          {!over && onReschedule && (
            <Button variant="outline" size="sm" onClick={() => onReschedule(lesson.id)}>
              {rescheduleLabel}
            </Button>
          )}
          {!started && onCancel && (
            <Button variant="ghost" size="sm" onClick={() => onCancel(lesson.id)}>
              Cancel
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

function MonthCalendar({ lessons }: { lessons: LessonItem[] }) {
  const [monthOffset, setMonthOffset] = useState(0);
  const today = new Date();
  const monthStart = useMemo(() => {
    const d = startOfMonth(today);
    d.setMonth(d.getMonth() + monthOffset);
    return d;
  }, [monthOffset]);
  const monthLabel = `${MONTHS[monthStart.getMonth()]} ${monthStart.getFullYear()}`;

  const cells = useMemo(() => {
    // 6 weeks * 7 days
    const firstDow = monthStart.getDay(); // 0 sun
    const days: { date: Date; inMonth: boolean }[] = [];
    const start = new Date(monthStart);
    start.setDate(start.getDate() - firstDow);
    for (let i = 0; i < 42; i++) {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      days.push({ date: d, inMonth: d.getMonth() === monthStart.getMonth() });
    }
    return days;
  }, [monthStart]);

  const lessonsByDay = useMemo(() => {
    const map = new Map<string, LessonItem[]>();
    for (const l of lessons) {
      const d = new Date(l.scheduled_at);
      const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(l);
    }
    return map;
  }, [lessons]);

  return (
    <Card className="overflow-hidden">
      <div className="flex items-center justify-between border-b p-3">
        <Button variant="outline" size="icon" onClick={() => setMonthOffset((m) => m - 1)} aria-label="Previous month">
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <div className="text-base font-semibold">{monthLabel}</div>
        <Button variant="outline" size="icon" onClick={() => setMonthOffset((m) => m + 1)} aria-label="Next month">
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>
      <div className="grid grid-cols-7 border-b bg-muted/20">
        {DAYS.map((d) => (
          <div key={d} className="p-2 text-center text-xs font-medium text-muted-foreground">{d}</div>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {cells.map((c, i) => {
          const key = `${c.date.getFullYear()}-${c.date.getMonth()}-${c.date.getDate()}`;
          const dayLessons = lessonsByDay.get(key) ?? [];
          const isToday = c.date.toDateString() === new Date().toDateString();
          return (
            <div
              key={i}
              className={cn(
                "min-h-[90px] border-b border-r p-1.5 text-xs",
                !c.inMonth && "bg-muted/30 text-muted-foreground/50",
                isToday && "bg-primary/5",
              )}
            >
              <div className={cn("mb-1 font-medium", isToday && "text-primary font-bold")}>
                {c.date.getDate()}
              </div>
              <div className="flex flex-wrap gap-1">
                {dayLessons.slice(0, 6).map((l) => (
                  <div
                    key={l.id}
                    title={`${new Date(l.scheduled_at).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })} · ${l.counterpartName}`}
                    className="flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-semibold text-primary-foreground"
                    style={{ backgroundColor: `hsl(${l.colorHue}, 70%, 55%)` }}
                  >
                    {l.initials}
                  </div>
                ))}
                {dayLessons.length > 6 && (
                  <div className="flex h-6 items-center justify-center px-1 text-[10px] text-muted-foreground">
                    +{dayLessons.length - 6}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

// Minutes after a lesson's scheduled end during which it still counts as "live":
// the Join link stays available and it isn't marked Completed yet. Covers a
// student joining late or a class that runs a little over.
export const LESSON_GRACE_MIN = 15;

/** UTC ms of a lesson's scheduled end. */
export function lessonEndMs(l: { scheduled_at: string; duration_minutes: number | null }): number {
  return new Date(l.scheduled_at).getTime() + (l.duration_minutes ?? 60) * 60_000;
}

/**
 * Whether a lesson is finished. True when it's explicitly completed/cancelled,
 * or once its end time plus the grace window has passed. Crucially this is based
 * on the END time, not the start — so a lesson stays joinable (and out of the
 * "Completed" bucket) while it's actually running. Both dashboards and the row
 * renderer share this one definition so they can never disagree.
 */
export function isLessonOver(
  l: { scheduled_at: string; duration_minutes: number | null; status: string },
  now: number = Date.now(),
): boolean {
  if (l.status === "cancelled" || l.status === "completed") return true;
  return now >= lessonEndMs(l) + LESSON_GRACE_MIN * 60_000;
}

// Helpers exported for callers
export function initialsFromName(name: string | null | undefined): string {
  if (!name) return "??";
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function hueFromString(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 360;
  return h;
}
