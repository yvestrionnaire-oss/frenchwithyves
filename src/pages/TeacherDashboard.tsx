import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { DashboardBanner } from "@/components/DashboardBanner";
import { TeacherNav } from "@/components/TeacherNav";
import {
  Bell,
  CalendarDays,
  CalendarClock,
  CheckCircle2,
  Copy,
  Loader2,
  Mail,
  MinusCircle,
  PlusCircle,
  Users,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { toast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { TeacherCalendar, type CalendarMode } from "@/components/TeacherCalendar";
import { LessonsView, type LessonItem, hueFromString, initialsFromName, isLessonOver } from "@/components/LessonsView";
import { EarningsSection } from "@/components/teacher/EarningsSection";
import { cn } from "@/lib/utils";

type Pkg = { id: string; name: string; price_cents: number; is_free: boolean; credits: number };
type Profile = { id: string; full_name: string | null; email: string | null };
type Request = {
  id: string;
  student_id: string;
  package_id: string;
  status: "pending" | "payment_link_sent" | "approved" | "paid" | "cancelled";
  credits_granted: number;
  created_at: string;
  paid_at: string | null;
  notes: string | null;
};
type Lesson = {
  id: string;
  student_id: string;
  scheduled_at: string;
  duration_minutes: number;
  lesson_type: string;
  status: string;
  meet_link: string | null;
};
type StudentRow = { id: string; full_name: string | null; email: string | null; credits: number; lessonsCount: number };
type Notification = {
  id: string;
  kind: "request_created" | "lesson_booked" | "lesson_cancelled" | "lesson_rescheduled";
  student_id: string;
  lesson_id: string | null;
  request_id: string | null;
  payload: Record<string, unknown>;
  read_at: string | null;
  created_at: string;
};

const fmtDateTime = (iso: string) =>
  new Date(iso).toLocaleString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

export default function TeacherDashboard() {
  const { user } = useAuth();
  const [packages, setPackages] = useState<Pkg[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [requests, setRequests] = useState<Request[]>([]);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [rescheduleTarget, setRescheduleTarget] = useState<string | null>(null);
  const [cancelTarget, setCancelTarget] = useState<string | null>(null);
  const [calendarMode, setCalendarMode] = useState<CalendarMode>("idle");
  const navigate = useNavigate();
  type LessonsFilter = "upcoming" | "completed" | "needs-scheduling";
  const [lessonsFilter, setLessonsFilter] = useState<LessonsFilter>(() => {
    if (typeof window === "undefined") return "upcoming";
    const v = window.localStorage.getItem("fwy.teacherLessonsFilter");
    return v === "upcoming" || v === "completed" || v === "needs-scheduling" ? v : "upcoming";
  });
  const [studentNameFilter, setStudentNameFilter] = useState("");
  useEffect(() => {
    window.localStorage.setItem("fwy.teacherLessonsFilter", lessonsFilter);
  }, [lessonsFilter]);

  useEffect(() => {
    if (!user) return;
    void loadAll();

    const ch = supabase
      .channel("teacher-dash")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "purchase_requests" },
        () => void loadAll(),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "lessons" },
        () => void loadAll(),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "teacher_notifications" },
        () => void loadAll(),
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(ch);
    };
  }, [user]);

  async function loadAll() {
    setLoading(true);
    const [p, pr, l, prof, n] = await Promise.all([
      supabase.from("packages").select("id, name, price_cents, is_free, credits").order("sort_order"),
      supabase
        .from("purchase_requests")
        .select("id, student_id, package_id, status, credits_granted, created_at, paid_at, notes")
        .order("created_at", { ascending: false }),
      supabase
        .from("lessons")
        .select("id, student_id, scheduled_at, duration_minutes, lesson_type, status, meet_link")
        .order("scheduled_at"),
      supabase
        .from("profiles")
        .select("id, full_name, email")
        .order("created_at", { ascending: false })
        .limit(500),
      supabase
        .from("teacher_notifications")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(50),
    ]);
    setPackages((p.data ?? []) as Pkg[]);
    setRequests((pr.data ?? []) as Request[]);
    setLessons((l.data ?? []) as Lesson[]);
    setProfiles((prof.data ?? []) as Profile[]);
    setNotifications((n.data ?? []) as Notification[]);
    setLoading(false);
  }

  async function markAllRead() {
    const unread = notifications.filter((x) => !x.read_at).map((x) => x.id);
    if (unread.length === 0) return;
    await supabase
      .from("teacher_notifications")
      .update({ read_at: new Date().toISOString() })
      .in("id", unread);
    await loadAll();
  }

  // Mark a single activity item read when it's clicked, so the unread count
  // ticks down one at a time. Update locally first for an instant response,
  // then persist (realtime reconciles if the write is slow).
  async function markOneRead(id: string) {
    const target = notifications.find((x) => x.id === id);
    if (!target || target.read_at) return;
    const ts = new Date().toISOString();
    setNotifications((prev) => prev.map((x) => (x.id === id ? { ...x, read_at: ts } : x)));
    await supabase
      .from("teacher_notifications")
      .update({ read_at: ts })
      .eq("id", id);
  }

  const profileMap = useMemo(() => new Map(profiles.map((p) => [p.id, p])), [profiles]);
  const pkgMap = useMemo(() => new Map(packages.map((p) => [p.id, p])), [packages]);

  const pendingRequests = requests.filter((r) => r.status === "pending" || r.status === "payment_link_sent");
  const upcoming = lessons.filter(
    (l) => l.status !== "cancelled" && new Date(l.scheduled_at).getTime() > Date.now(),
  );

  const students: StudentRow[] = useMemo(() => {
    // All users that have a profile and are not the teacher
    const rows: StudentRow[] = profiles
      .filter((p) => p.id !== user?.id)
      .map((p) => {
        const credits =
          requests
            .filter((r) => r.student_id === p.id && (r.status === "paid" || r.status === "approved"))
            .reduce((sum, r) => sum + r.credits_granted, 0) -
          lessons.filter((l) => l.student_id === p.id && l.status !== "cancelled").length;
        const lessonsCount = lessons.filter(
          (l) => l.student_id === p.id && l.status === "completed",
        ).length;
        return { id: p.id, full_name: p.full_name, email: p.email, credits, lessonsCount };
      });
    return rows;
  }, [profiles, requests, lessons, user]);

  // Students with credits bought but not yet booked ("need scheduling").
  const toSchedule = useMemo(
    () => students.filter((s) => s.credits > 0).sort((a, b) => b.credits - a.credits),
    [students],
  );
  const totalToSchedule = useMemo(
    () => toSchedule.reduce((sum, s) => sum + s.credits, 0),
    [toSchedule],
  );
  // Lessons awaiting a new time after a reschedule was proposed. These are
  // pulled out of both Upcoming and Completed, so without an explicit count +
  // alert they can silently pile up unnoticed (original time passes, credit
  // stays held, student may never pick a new slot).
  const awaitingReschedule = useMemo(
    () => lessons.filter((l) => l.status !== "cancelled" && pendingReschedule.has(l.id)),
    [lessons, pendingReschedule],
  );

  async function action(name: "mark_payment_link_sent" | "confirm_paid" | "cancel_request", id: string) {
    setBusy(id);
    const { error } = await supabase.rpc(name, { _request_id: id });
    setBusy(null);
    if (error) {
      toast({ title: "Failed", description: error.message, variant: "destructive" });
      return;
    }
    const labels: Record<typeof name, string> = {
      mark_payment_link_sent: "Marked as sent",
      confirm_paid: "Payment confirmed — credits granted",
      cancel_request: "Request cancelled",
    };
    toast({ title: labels[name] });
    await loadAll();
  }

  function copyEmail(email: string | null) {
    if (!email) return;
    void navigator.clipboard.writeText(email);
    toast({ title: "Email copied", description: email });
  }

  async function confirmCancel() {
    if (!cancelTarget) return;
    const id = cancelTarget;
    const { error } = await supabase.rpc("cancel_lesson", { _lesson_id: id });
    if (error) {
      toast({
        title: "Cancellation failed",
        description: error.message,
        variant: "destructive",
      });
      setCancelTarget(null);
      return;
    }
    const { error: calErr } = await supabase.functions.invoke("cancel-lesson-event", {
      body: { lessonId: id },
    });
    if (calErr) {
      toast({
        title: "Lesson cancelled, but calendar not updated",
        description: "The lesson status is now cancelled, but the Google Calendar event could not be removed automatically. Please remove it manually.",
        variant: "destructive",
      });
    } else {
      toast({
        title: "Lesson cancelled",
        description: "The lesson has been cancelled and the Google Calendar event was removed.",
      });
    }
    setCancelTarget(null);
    await loadAll();
  }

  // "Request reschedule": move a booked class back to the student's "Need
  // scheduling" list (free the slot + return the credit) so they re-book it
  // whenever they like. No proposals, no suggested time.
  async function confirmReschedule() {
    if (!rescheduleTarget) return;
    const id = rescheduleTarget;
    const { error } = await supabase.rpc("cancel_lesson", { _lesson_id: id });
    if (error) {
      toast({ title: "Couldn't request reschedule", description: error.message, variant: "destructive" });
      setRescheduleTarget(null);
      return;
    }
    const { error: calErr } = await supabase.functions.invoke("cancel-lesson-event", {
      body: { lessonId: id },
    });
    if (calErr) {
      toast({
        title: "Reschedule requested — calendar not updated",
        description: "The class is back in the student's To schedule list to re-book, but the old Google Calendar event couldn't be removed automatically. Please remove it manually.",
        variant: "destructive",
      });
    } else {
      toast({
        title: "Reschedule requested",
        description: "The class is back in To schedule — the student can pick a new time.",
      });
    }
    setRescheduleTarget(null);
    await loadAll();
  }

  return (
    <div className="min-h-dvh bg-background">
      <TeacherNav />

      <DashboardBanner title="Yves" subtitle="Teacher dashboard" />

      <main className="container mx-auto max-w-6xl px-4 py-8 space-y-8">
        <div>
          <div className="eyebrow-bar" />
          <h2 className="text-xl font-semibold tracking-tight">At a glance</h2>
          <p className="mt-1 text-sm text-muted-foreground">Everything that needs you, in one place.</p>
        </div>

        {awaitingReschedule.length > 0 && (
          <button
            type="button"
            onClick={() => {
              setLessonsFilter("needs-scheduling");
              requestAnimationFrame(() =>
                document.getElementById("teacher-lessons")?.scrollIntoView({ behavior: "smooth", block: "start" }),
              );
            }}
            className="flex w-full items-center gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-left text-amber-900 transition hover:bg-amber-100"
          >
            <CalendarClock className="h-5 w-5 shrink-0 text-amber-600" />
            <span className="text-sm font-medium">
              {awaitingReschedule.length} lesson{awaitingReschedule.length === 1 ? "" : "s"} awaiting a new time from the student — tap to review under “Need scheduling.”
            </span>
          </button>
        )}

        {/* Stats */}
        <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
          <Stat icon={<Users />} value={students.length} label="Students" onClick={() => navigate("/teacher/students")} />
          <Stat icon={<Mail />} value={pendingRequests.length} label="Pending requests" highlight={pendingRequests.length > 0} />
          <Stat icon={<CalendarDays />} value={upcoming.length} label="Upcoming lessons" />
          <Stat icon={<CalendarClock />} value={totalToSchedule + awaitingReschedule.length} label="Need scheduling" highlight={totalToSchedule + awaitingReschedule.length > 0} />
          <Stat icon={<Bell />} value={notifications.filter((n) => !n.read_at).length} label="New notifications" />
        </div>

        {/* Upcoming lessons (left) + Recent activity (right) */}
        <section id="teacher-lessons" className="scroll-mt-4 grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <h2 className="dash-h mb-3 text-xl font-semibold">Lessons</h2>
            {(() => {
              const nameQuery = studentNameFilter.trim().toLowerCase();

              const controls = (
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Input
                    placeholder="Filter by student name…"
                    value={studentNameFilter}
                    onChange={(e) => setStudentNameFilter(e.target.value)}
                    className="w-full sm:w-[200px]"
                  />
                  <Select value={lessonsFilter} onValueChange={(v) => setLessonsFilter(v as typeof lessonsFilter)}>
                    <SelectTrigger className="w-full sm:w-[180px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="upcoming">Upcoming</SelectItem>
                      <SelectItem value="completed">Completed</SelectItem>
                      <SelectItem value="needs-scheduling">To schedule</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              );

              // "Need scheduling" view: one card per unbooked class (a student
              // with 10 bought-but-not-booked classes shows 10 cards). Read-only
              // on the teacher side — the student books the times themselves.
              if (lessonsFilter === "needs-scheduling") {
                const rows = toSchedule.filter(
                  (s) => !nameQuery || (s.full_name ?? s.email ?? "").toLowerCase().includes(nameQuery),
                );
                const cards: LessonItem[] = rows.flatMap((s) => {
                  const name = s.full_name ?? s.email ?? "Student";
                  return Array.from({ length: s.credits }, (_, i) => ({
                    id: `${s.id}-need-${i}`,
                    scheduled_at: "",
                    duration_minutes: 60,
                    lesson_type: "french",
                    status: "needs_scheduling",
                    meet_link: null,
                    counterpartName: name,
                    initials: initialsFromName(name),
                    colorHue: hueFromString(s.id),
                    needsScheduling: true,
                  } as LessonItem));
                });
                return (
                  <LessonsView
                    lessons={cards}
                    scrollableList
                    emptyText="Everyone's booked — no lessons waiting to be scheduled."
                    headerExtra={controls}
                    hideScheduleHeader
                  />
                );
              }

              const matches = lessons.filter((l) => {
                if (l.status === "cancelled") return false;
                // Bucket by whether the lesson is actually over (shared helper:
                // end time + grace, or an explicit completed status) — an
                // in-progress class stays under "Upcoming" and keeps its Join link.
                return lessonsFilter === "upcoming" ? !isLessonOver(l) : isLessonOver(l);
              }).filter((l) => {
                if (!nameQuery) return true;
                const p = profileMap.get(l.student_id);
                const name = (p?.full_name ?? p?.email ?? "").toLowerCase();
                return name.includes(nameQuery);
              });
              matches.sort((a, b) => {
                const at = new Date(a.scheduled_at).getTime();
                const bt = new Date(b.scheduled_at).getTime();
                return lessonsFilter === "completed" ? bt - at : at - bt;
              });
              return (
                <LessonsView
                  lessons={matches.map((l) => {
                    const p = profileMap.get(l.student_id);
                    const name = p?.full_name ?? p?.email ?? "Student";
                    return {
                      ...l,
                      counterpartName: name,
                      initials: initialsFromName(name),
                      colorHue: hueFromString(p?.id ?? l.student_id),
                    } as LessonItem;
                  })}
                  scrollableList
                  onReschedule={(id) => setRescheduleTarget(id)}
                  onCancel={(id) => setCancelTarget(id)}
                  rescheduleLabel="Request reschedule"
                  emptyText={
                    lessonsFilter === "upcoming"
                      ? "No upcoming lessons booked yet."
                      : "No completed lessons yet."
                  }
                  headerExtra={controls}
                />
              );
            })()}
          </div>

          <aside className="lg:col-span-1">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="dash-h text-xl font-semibold">Recent activity</h2>
              {notifications.some((n) => !n.read_at) && (
                <Button variant="ghost" size="sm" onClick={markAllRead}>Mark read</Button>
              )}
            </div>
            {notifications.length === 0 ? (
              <Card>
                <CardContent className="py-6 text-center text-sm text-muted-foreground">
                  No activity yet.
                </CardContent>
              </Card>
            ) : (
              <Card>
                <CardContent className="divide-y p-0 max-h-[400px] overflow-y-auto">
                  {notifications.map((n) => {
                    const profile = profileMap.get(n.student_id);
                    const isUnread = !n.read_at;
                    let label = "";
                    const who = profile?.full_name ?? "Student";
                    if (n.kind === "request_created") {
                      // Name which package was requested (e.g. "10 lessons"), not just "a package".
                      const pid = typeof n.payload?.package_id === "string" ? n.payload.package_id : null;
                      const pkg = pid ? pkgMap.get(pid) : undefined;
                      const pkgLabel = pkg
                        ? `${pkg.credits} lesson${pkg.credits === 1 ? "" : "s"}` +
                          (pkg.name && !/^\s*\d+\s*lesson/i.test(pkg.name) ? ` (${pkg.name})` : "")
                        : "a package";
                      label = `${who} requested ${pkgLabel}`;
                    }
                    else if (n.kind === "lesson_booked") {
                      const when = typeof n.payload?.scheduled_at === "string" ? n.payload.scheduled_at : null;
                      label = `${who} booked a lesson${when ? ` for ${fmtDateTime(when)}` : ""}`;
                    }
                    // Either side can cancel; the notification doesn't record who,
                    // so phrase it neutrally rather than always blaming the student.
                    else if (n.kind === "lesson_cancelled") label = `Lesson with ${who} cancelled`;
                    else if (n.kind === "lesson_rescheduled") {
                      // The reschedule RPC stores the new slot in payload.to.
                      const to =
                        typeof n.payload?.to === "string"
                          ? n.payload.to
                          : typeof n.payload?.scheduled_at === "string"
                            ? n.payload.scheduled_at
                            : null;
                      label = `${who} rescheduled a lesson${to ? ` to ${fmtDateTime(to)}` : ""}`;
                    }
                    return (
                      <div
                        key={n.id}
                        onClick={isUnread ? () => markOneRead(n.id) : undefined}
                        onKeyDown={
                          isUnread
                            ? (e) => {
                                if (e.key === "Enter" || e.key === " ") {
                                  e.preventDefault();
                                  markOneRead(n.id);
                                }
                              }
                            : undefined
                        }
                        role={isUnread ? "button" : undefined}
                        tabIndex={isUnread ? 0 : undefined}
                        title={isUnread ? "Mark as read" : undefined}
                        className={`flex items-start gap-2 p-3 text-xs ${isUnread ? "cursor-pointer bg-primary/5 hover:bg-primary/10" : ""}`}
                      >
                        {isUnread && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary" />}
                        <div className="flex-1 min-w-0">
                          <div className={isUnread ? "font-medium" : ""}>{label}</div>
                          <div className="mt-0.5 text-[11px] text-muted-foreground">
                            {new Date(n.created_at).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </CardContent>
              </Card>
            )}

            <div className="mt-6">
              <h2 className="dash-h mb-3 text-xl font-semibold">
                Action needed
                {pendingRequests.length > 0 && (
                  <Badge className="ml-2" variant="destructive">
                    {pendingRequests.length}
                  </Badge>
                )}
              </h2>
              {loading ? (
                <Card>
                  <CardContent className="flex items-center justify-center py-10 text-muted-foreground">
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading…
                  </CardContent>
                </Card>
              ) : pendingRequests.length === 0 ? (
                <Card>
                  <CardContent className="py-6 text-center text-sm text-muted-foreground">
                    Nothing waiting on you. ☕
                  </CardContent>
                </Card>
              ) : (
                <div className="space-y-3">
                  {pendingRequests.map((r) => {
                    const profile = profileMap.get(r.student_id);
                    const pkg = pkgMap.get(r.package_id);
                    return (
                      <Card key={r.id} className="border-l-4 border-l-primary/60">
                        <CardContent className="space-y-3 p-3">
                          <div>
                            <div className="text-sm font-medium">
                              {profile?.full_name ?? "Student"}
                            </div>
                            <div className="text-xs text-muted-foreground">
                              {pkg?.name} {pkg && `· $${(pkg.price_cents / 100).toFixed(0)}`}
                            </div>
                            <button
                              onClick={() => copyEmail(profile?.email ?? null)}
                              className="mt-1 inline-flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground"
                            >
                              <Copy className="h-3 w-3" /> {profile?.email}
                            </button>
                            {r.notes && (
                              <div className="mt-2 rounded-md border border-amber-200 bg-amber-50 px-2 py-1.5 text-[11px] leading-snug text-amber-800">
                                {r.notes}
                              </div>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            {/* Students normally pay via PayPal (auto-granted). This
                                "Paid" button is a manual fallback for off-PayPal
                                payments (cash, bank transfer, etc.). */}
                            {r.status === "payment_link_sent" && <Badge variant="outline" className="text-[10px]">Link sent ✓</Badge>}
                            <Button size="sm" disabled={busy === r.id} onClick={() => action("confirm_paid", r.id)}>
                              <CheckCircle2 className="h-4 w-4" /> Mark paid
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              aria-label="Cancel request"
                              disabled={busy === r.id}
                              onClick={() => action("cancel_request", r.id)}
                            >
                              <X className="h-4 w-4" />
                            </Button>
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              )}
            </div>
          </aside>
        </section>

        {/* Weekly schedule (full width). The student list lives in a dialog
            opened from here or the "Students" stat tile, so it scales as the
            roster grows instead of a long right-hand sidebar. */}
        <section id="weekly-schedule" className="scroll-mt-4">
          <div className="mb-3">
            <h2 className="dash-h text-xl font-semibold">Weekly schedule</h2>
          </div>
            <p className="mb-3 text-sm text-muted-foreground">
              Set the times you're available to teach each week. Your availability repeats every week — students can only book inside it. Booked lessons appear in blue.
            </p>
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                variant={calendarMode === "add" ? "default" : "outline"}
                onClick={() => setCalendarMode((m) => (m === "add" ? "idle" : "add"))}
                className={cn(calendarMode === "add" && "bg-emerald-600 hover:bg-emerald-700 text-white")}
              >
                <PlusCircle className="h-4 w-4" /> Add Time
              </Button>
              <Button
                size="sm"
                variant={calendarMode === "remove" ? "default" : "outline"}
                onClick={() => setCalendarMode((m) => (m === "remove" ? "idle" : "remove"))}
                className={cn(calendarMode === "remove" && "bg-destructive hover:bg-destructive/90 text-destructive-foreground")}
              >
                <MinusCircle className="h-4 w-4" /> Remove Time
              </Button>
              {calendarMode !== "idle" && (
                <Button size="sm" variant="ghost" onClick={() => setCalendarMode("idle")}>
                  Done
                </Button>
              )}
            </div>
            <TeacherCalendar profiles={profiles} mode={calendarMode} />
        </section>

        {/* Earnings (bottom) */}
        <EarningsSection lessons={lessons} requests={requests} packages={packages} />
      </main>

      <AlertDialog open={!!cancelTarget} onOpenChange={(open) => !open && setCancelTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancel this lesson?</AlertDialogTitle>
            <AlertDialogDescription>
              This will mark the lesson as cancelled and remove the event from your Google Calendar. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setCancelTarget(null)}>Keep lesson</AlertDialogCancel>
            <AlertDialogAction onClick={confirmCancel} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Yes, cancel lesson
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={!!rescheduleTarget} onOpenChange={(open) => !open && setRescheduleTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Request a reschedule?</AlertDialogTitle>
            <AlertDialogDescription>
              This moves the class back to “To schedule” and removes it from your Google Calendar. The student keeps the credit and can pick a new time whenever they like.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setRescheduleTarget(null)}>Keep as is</AlertDialogCancel>
            <AlertDialogAction onClick={confirmReschedule}>Yes, request reschedule</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function Stat({
  icon,
  value,
  label,
  highlight,
  onClick,
}: {
  icon: React.ReactNode;
  value: number;
  label: string;
  highlight?: boolean;
  onClick?: () => void;
}) {
  return (
    <Card
      onClick={onClick}
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={onClick ? (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onClick(); } } : undefined}
      className={cn(
        highlight
          ? "border-[#e63946]/35 bg-[#e63946]/[0.05] shadow-sm"
          : "border-border transition hover:border-primary/30 hover:shadow-sm",
        onClick && "cursor-pointer",
      )}
    >
      <CardContent className="flex items-center gap-4 p-6">
        <div
          className={
            "flex h-12 w-12 shrink-0 items-center justify-center rounded-xl " +
            (highlight ? "bg-[#e63946] text-white" : "bg-primary/10 text-primary")
          }
        >
          {icon}
        </div>
        <div>
          <div
            className={
              "text-3xl font-bold tracking-tight " + (highlight ? "text-[#e63946]" : "text-foreground")
            }
          >
            {value}
          </div>
          <div className="text-sm font-medium text-secondaryText">{label}</div>
        </div>
      </CardContent>
    </Card>
  );
}

