// Teacher weekly schedule (Verbling-style, drag to paint).
//
// Availability is RECURRING by weekday, stored in `weekly_availability`
// (weekday + start_min/end_min, Peru local minutes) and applies to every week.
//
// Editing: with "Add Time" / "Remove Time" active, press on a cell and drag up
// or down a day's column to paint a time range. Cells recolor live as you drag
// and the "Hours available" counter updates with them; on release the whole
// gesture is saved once (one DB write per weekday), instead of a slow write +
// reload on every single cell. Booked lessons (blue) are locked and skipped.
// All times shown in Peru time (America/Lima), the teacher's reference.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Loader2, Video } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { initialsFromName } from "@/components/LessonsView";
import { cn } from "@/lib/utils";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
// Column order left→right is Mon..Sun; map to JS getDay() (0=Sun..6=Sat).
const COL_TO_WEEKDAY = [1, 2, 3, 4, 5, 6, 0];

// Grid rows: full day, midnight → midnight Peru time, 30-min slots.
const GRID_START_MIN = 0; // 12:00 AM
const GRID_END_MIN = 24 * 60; // 12:00 AM next day (1440)
const SLOT = 30;

type Lesson = {
  id: string;
  scheduled_at: string;
  duration_minutes: number;
  lesson_type: string;
  status: string;
  meet_link: string | null;
  student_id: string;
};
type Profile = { id: string; full_name: string | null };
type WeeklyBlock = { id: string; weekday: number; start_min: number; end_min: number };
export type CalendarMode = "idle" | "add" | "remove";

// An in-progress paint gesture, locked to the column it started in.
type Drag = { col: number; mode: "add" | "remove"; fromMin: number; toMin: number };

function startOfWeekMonday(d: Date) {
  const out = new Date(d);
  const day = out.getDay(); // 0=Sun
  const diff = day === 0 ? -6 : 1 - day;
  out.setDate(out.getDate() + diff);
  out.setHours(0, 0, 0, 0);
  return out;
}
function addDays(d: Date, n: number) {
  const out = new Date(d);
  out.setDate(out.getDate() + n);
  return out;
}
function fmtRowLabel(min: number) {
  const h = Math.floor(min / 60);
  const m = min % 60;
  const ampm = h < 12 ? "AM" : "PM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${m.toString().padStart(2, "0")} ${ampm}`;
}
function slotKey(weekday: number, min: number) {
  return `${weekday}:${min}`;
}
// Turn stored blocks into a flat set of available 30-min slots ("weekday:min").
function blocksToSlots(blocks: WeeklyBlock[]): Set<string> {
  const s = new Set<string>();
  for (const b of blocks) {
    for (let m = b.start_min; m + SLOT <= b.end_min; m += SLOT) s.add(slotKey(b.weekday, m));
  }
  return s;
}
// Merge a weekday's available slot-minutes into contiguous [start,end) ranges.
function mergeRanges(mins: number[]): [number, number][] {
  const sorted = [...mins].sort((a, b) => a - b);
  const ranges: [number, number][] = [];
  let start: number | null = null;
  let prev = -1;
  for (const m of sorted) {
    if (start === null) {
      start = m;
      prev = m;
    } else if (m === prev + SLOT) {
      prev = m;
    } else {
      ranges.push([start, prev + SLOT]);
      start = m;
      prev = m;
    }
  }
  if (start !== null) ranges.push([start, prev + SLOT]);
  return ranges;
}

export function TeacherCalendar({
  profiles,
  mode = "idle",
}: {
  profiles: Profile[];
  mode?: CalendarMode;
}) {
  const [weekOffset, setWeekOffset] = useState(0);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  // Availability as a flat slot set — the single source of truth for rendering,
  // the counter, and saving. Reset from the DB on every load, mutated
  // optimistically on each completed drag.
  const [slots, setSlots] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [drag, setDrag] = useState<Drag | null>(null);
  const dragRef = useRef<Drag | null>(null);
  dragRef.current = drag;

  const weekStart = useMemo(
    () => addDays(startOfWeekMonday(new Date()), weekOffset * 7),
    [weekOffset],
  );
  const weekEnd = useMemo(() => addDays(weekStart, 7), [weekStart]);
  const profileMap = useMemo(() => new Map(profiles.map((p) => [p.id, p])), [profiles]);

  const load = useCallback(async () => {
    setLoading(true);
    const [l, wa] = await Promise.all([
      supabase
        .from("lessons")
        .select("id, scheduled_at, duration_minutes, lesson_type, status, meet_link, student_id")
        .neq("status", "cancelled")
        .gte("scheduled_at", weekStart.toISOString())
        .lt("scheduled_at", weekEnd.toISOString())
        .order("scheduled_at"),
      supabase.from("weekly_availability").select("id, weekday, start_min, end_min"),
    ]);
    setLessons((l.data ?? []) as Lesson[]);
    setSlots(blocksToSlots((wa.data ?? []) as WeeklyBlock[]));
    setLoading(false);
  }, [weekStart, weekEnd]);

  useEffect(() => {
    void load();
    const ch = supabase
      .channel(`teacher-cal-${weekStart.toISOString()}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "lessons" }, () => void load())
      .on("postgres_changes", { event: "*", schema: "public", table: "weekly_availability" }, () => void load())
      .subscribe();
    return () => { void supabase.removeChannel(ch); };
  }, [load, weekStart]);

  // Rows to render (whole day, 30-min steps).
  const rows = useMemo(() => {
    const out: number[] = [];
    for (let m = GRID_START_MIN; m < GRID_END_MIN; m += SLOT) out.push(m);
    return out;
  }, []);

  // The UTC Date for a given column/row in the currently-viewed week.
  const cellDate = useCallback(
    (col: number, min: number): Date => {
      const d = addDays(weekStart, col);
      d.setHours(0, 0, 0, 0);
      return new Date(d.getTime() + min * 60_000);
    },
    [weekStart],
  );

  // Booked lesson covering this specific cell (this week), if any.
  const lessonCoveringCell = useCallback(
    (col: number, min: number): Lesson | null => {
      const t = cellDate(col, min).getTime();
      for (const l of lessons) {
        const s = new Date(l.scheduled_at).getTime();
        const e = s + l.duration_minutes * 60_000;
        if (s <= t && t < e) return l;
      }
      return null;
    },
    [lessons, cellDate],
  );

  // Apply a drag's range onto a slot set (skipping booked cells). Shared by the
  // live preview and the committed save so they can never disagree.
  const applyDrag = useCallback(
    (base: Set<string>, d: Drag): Set<string> => {
      const weekday = COL_TO_WEEKDAY[d.col];
      const lo = Math.min(d.fromMin, d.toMin);
      const hi = Math.max(d.fromMin, d.toMin);
      const next = new Set(base);
      for (let m = lo; m <= hi; m += SLOT) {
        if (lessonCoveringCell(d.col, m)) continue;
        const k = slotKey(weekday, m);
        if (d.mode === "add") next.add(k);
        else next.delete(k);
      }
      return next;
    },
    [lessonCoveringCell],
  );

  // Slots as they look right now, including the in-progress drag preview.
  const effectiveSlots = useMemo(
    () => (drag ? applyDrag(slots, drag) : slots),
    [slots, drag, applyDrag],
  );

  const isAvailable = useCallback(
    (weekday: number, min: number) => effectiveSlots.has(slotKey(weekday, min)),
    [effectiveSlots],
  );

  // Persist one weekday: rebuild it from the authoritative slot set (delete that
  // weekday's rows, re-insert merged ranges). Idempotent.
  async function persistWeekday(weekday: number, finalSlots: Set<string>) {
    const prefix = `${weekday}:`;
    const mins = [...finalSlots]
      .filter((k) => k.startsWith(prefix))
      .map((k) => Number(k.slice(prefix.length)));
    const ranges = mergeRanges(mins);
    setSaving(true);
    try {
      await supabase.from("weekly_availability").delete().eq("weekday", weekday);
      if (ranges.length) {
        await supabase
          .from("weekly_availability")
          .insert(ranges.map(([s, e]) => ({ weekday, start_min: s, end_min: e })));
      }
    } finally {
      setSaving(false);
    }
  }

  const commitDrag = useCallback(
    (d: Drag) => {
      const next = applyDrag(slots, d);
      setSlots(next); // optimistic — the grid already shows this
      void persistWeekday(COL_TO_WEEKDAY[d.col], next);
    },
    // persistWeekday is stable enough for our use; deps kept minimal on purpose.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [slots, applyDrag],
  );

  // End a drag anywhere the pointer is released (even outside the grid).
  useEffect(() => {
    if (mode === "idle") return;
    function onUp() {
      const d = dragRef.current;
      if (d) {
        commitDrag(d);
        setDrag(null);
      }
    }
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, [mode, commitDrag]);

  const interactive = mode !== "idle";
  const tz = "America/Lima";

  // Live total (reflects the drag preview too).
  const weeklyHours = effectiveSlots.size * 0.5;

  function onCellDown(col: number, min: number, e: React.PointerEvent) {
    if (!interactive || mode === "idle") return;
    if (lessonCoveringCell(col, min)) return; // locked
    e.preventDefault();
    setDrag({ col, mode, fromMin: min, toMin: min });
  }
  function onCellEnter(col: number, min: number) {
    const d = dragRef.current;
    if (!d || d.col !== col) return; // column-locked, like Verbling
    if (d.toMin !== min) setDrag({ ...d, toMin: min });
  }

  return (
    <Card className="overflow-hidden">
      <div className="flex items-center justify-between border-b p-3">
        <Button variant="outline" size="sm" onClick={() => setWeekOffset((w) => w - 1)}>
          <ChevronLeft className="h-4 w-4" /> Prev
        </Button>
        <div className="text-sm font-medium">
          Week of {weekStart.toLocaleDateString(undefined, { month: "long", day: "numeric" })}
          {(loading || saving) && <Loader2 className="ml-2 inline h-3 w-3 animate-spin" />}
          <span className="ml-3 text-xs text-muted-foreground">
            Hours available: <strong className="text-primary">{weeklyHours.toFixed(1)}</strong>/week
          </span>
        </div>
        <Button variant="outline" size="sm" onClick={() => setWeekOffset((w) => w + 1)}>
          Next <ChevronRight className="h-4 w-4" />
        </Button>
      </div>

      <div className="border-b bg-muted/20 px-3 py-2 text-xs text-muted-foreground">
        Times shown in <strong className="text-foreground">Peru time</strong> ({tz}). Availability repeats every week.
        {interactive && (
          <span className="ml-2 italic text-primary">
            · Drag up or down a day to {mode === "add" ? "add" : "remove"} a block of time
          </span>
        )}
      </div>

      <div className="overflow-x-auto">
        <table
          className={cn("w-full min-w-[560px] border-collapse text-xs", interactive && "select-none")}
          style={interactive ? { touchAction: "none" } : undefined}
        >
          <thead>
            <tr>
              <th className="w-16 border-b bg-muted/10 p-1" />
              {DAYS.map((d, col) => {
                const date = addDays(weekStart, col);
                return (
                  <th key={d} className="border-b border-l bg-muted/10 p-1 font-medium">
                    <div>{d}</div>
                    <div className="text-[10px] font-normal text-muted-foreground">
                      {date.toLocaleDateString(undefined, { month: "numeric", day: "numeric" })}
                    </div>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {rows.map((min) => (
              <tr key={min}>
                <td className="w-16 whitespace-nowrap border-b pr-2 text-right text-[10px] text-muted-foreground">
                  {fmtRowLabel(min)}
                </td>
                {DAYS.map((_, col) => {
                  const weekday = COL_TO_WEEKDAY[col];
                  const available = isAvailable(weekday, min);
                  const lesson = lessonCoveringCell(col, min);
                  const isLessonStart =
                    lesson && new Date(lesson.scheduled_at).getTime() === cellDate(col, min).getTime();
                  const student = lesson ? profileMap.get(lesson.student_id) : null;
                  // Is this cell currently inside the paint preview?
                  const previewing =
                    !!drag &&
                    drag.col === col &&
                    !lesson &&
                    min >= Math.min(drag.fromMin, drag.toMin) &&
                    min <= Math.max(drag.fromMin, drag.toMin);
                  return (
                    <td
                      key={col}
                      onPointerDown={(e) => onCellDown(col, min, e)}
                      onPointerEnter={() => onCellEnter(col, min)}
                      className={cn(
                        "h-8 border-b border-l text-center align-top transition-colors",
                        interactive && !lesson && "cursor-pointer",
                        lesson
                          ? "bg-[#0C447C] text-white"
                          : available
                            ? "bg-[#00B383]/90 hover:bg-[#00B383]"
                            : "bg-background hover:bg-muted/40",
                        previewing &&
                          (drag!.mode === "add"
                            ? "ring-2 ring-inset ring-emerald-700"
                            : "ring-2 ring-inset ring-destructive"),
                      )}
                    >
                      {isLessonStart && (
                        <div className="flex items-center justify-center gap-1 px-1 py-0.5 text-[10px] leading-tight">
                          <Video className="h-3 w-3 shrink-0" />
                          {/* Initials only (e.g. "DS") so a long student name can't
                              stretch the calendar cell/column. Full name is on hover. */}
                          <span className="truncate" title={student?.full_name ?? undefined}>
                            {student ? initialsFromName(student.full_name) : "Lesson"}
                          </span>
                        </div>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center gap-5 border-t p-3 text-xs">
        <div className="flex items-center gap-2">
          <span className="inline-block h-3.5 w-3.5 rounded bg-[#00B383]" />
          <span className="text-muted-foreground">Available</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-block h-3.5 w-3.5 rounded bg-[#0C447C]" />
          <span className="text-muted-foreground">Lesson booked</span>
        </div>
      </div>
    </Card>
  );
}
