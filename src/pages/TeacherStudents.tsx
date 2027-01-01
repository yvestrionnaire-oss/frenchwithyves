import { useEffect, useMemo, useState } from "react";
import { Search, Copy, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DashboardBanner } from "@/components/DashboardBanner";
import { TeacherNav } from "@/components/TeacherNav";
import { initialsFromName, hueFromString } from "@/components/LessonsView";

type Pkg = { id: string; price_cents: number; credits: number };
type Profile = { id: string; full_name: string | null; email: string | null };
type Request = {
  student_id: string;
  package_id: string;
  status: "pending" | "payment_link_sent" | "approved" | "paid" | "cancelled";
  credits_granted: number;
  created_at: string;
};
type Lesson = { student_id: string; scheduled_at: string; status: string };

type Row = {
  id: string;
  name: string;
  email: string | null;
  initials: string;
  hue: number;
  rate: number | null; // per-lesson price in USD dollars
  upcoming: number;
  past: number;
  needsScheduling: number;
  lastLesson: string | null; // ISO
};

const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });

export default function TeacherStudents() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [packages, setPackages] = useState<Pkg[]>([]);
  const [requests, setRequests] = useState<Request[]>([]);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [search, setSearch] = useState("");

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      const [p, pr, l, prof] = await Promise.all([
        supabase.from("packages").select("id, price_cents, credits"),
        supabase
          .from("purchase_requests")
          .select("student_id, package_id, status, credits_granted, created_at")
          .order("created_at", { ascending: false }),
        supabase.from("lessons").select("student_id, scheduled_at, status"),
        supabase.from("profiles").select("id, full_name, email").limit(1000),
      ]);
      if (!active) return;
      setPackages((p.data ?? []) as Pkg[]);
      setRequests((pr.data ?? []) as Request[]);
      setLessons((l.data ?? []) as Lesson[]);
      setProfiles((prof.data ?? []) as Profile[]);
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, []);

  const rows: Row[] = useMemo(() => {
    const pkgMap = new Map(packages.map((p) => [p.id, p]));
    const now = Date.now();
    return profiles
      .filter((p) => p.id !== user?.id)
      .map((p) => {
        const myLessons = lessons.filter((l) => l.student_id === p.id);
        const notCancelled = myLessons.filter((l) => l.status !== "cancelled");
        const upcoming = notCancelled.filter((l) => new Date(l.scheduled_at).getTime() > now).length;
        const pastLessons = notCancelled.filter((l) => new Date(l.scheduled_at).getTime() <= now);
        const past = pastLessons.length;
        const granted = requests
          .filter((r) => r.student_id === p.id && (r.status === "paid" || r.status === "approved"))
          .reduce((sum, r) => sum + r.credits_granted, 0);
        const needsScheduling = Math.max(0, granted - notCancelled.length);
        // Per-lesson rate from the most recent paid/approved package (requests are newest-first).
        const latestPaid = requests.find(
          (r) =>
            r.student_id === p.id &&
            (r.status === "paid" || r.status === "approved") &&
            pkgMap.get(r.package_id) &&
            (pkgMap.get(r.package_id)!.credits ?? 0) > 0,
        );
        const pkg = latestPaid ? pkgMap.get(latestPaid.package_id) : undefined;
        const rate = pkg ? pkg.price_cents / pkg.credits / 100 : null;
        const lastLesson = pastLessons.length
          ? pastLessons.reduce((a, b) => (new Date(a.scheduled_at) > new Date(b.scheduled_at) ? a : b)).scheduled_at
          : null;
        const name = p.full_name ?? p.email ?? "—";
        return {
          id: p.id,
          name: p.full_name ?? (p.email ? p.email.split("@")[0] : "—"),
          email: p.email,
          initials: initialsFromName(name),
          hue: hueFromString(p.id),
          rate,
          upcoming,
          past,
          needsScheduling,
          lastLesson,
        };
      });
  }, [profiles, requests, lessons, packages, user]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = q
      ? rows.filter(
          (r) => r.name.toLowerCase().includes(q) || (r.email ?? "").toLowerCase().includes(q),
        )
      : rows;
    return [...list].sort((a, b) => a.name.localeCompare(b.name));
  }, [rows, search]);

  function copyEmail(email: string | null) {
    if (!email) return;
    navigator.clipboard.writeText(email).then(
      () => toast({ title: "Email copied", description: email }),
      () => toast({ title: "Couldn't copy", variant: "destructive" }),
    );
  }

  return (
    <div className="min-h-dvh bg-background">
      <TeacherNav />

      <DashboardBanner title="Students" subtitle="Everyone you teach, in one list." />

      <main className="container mx-auto max-w-6xl px-4 py-8">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="text-3xl font-bold tracking-tight">{rows.length}</div>
            <div className="text-sm font-medium text-muted-foreground">Students</div>
          </div>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-48 pl-9 sm:w-64"
            />
          </div>
        </div>

        <div className="overflow-hidden rounded-xl border bg-card">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead>
                <tr className="border-b bg-muted/40 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  <th className="px-4 py-3">Student</th>
                  <th className="px-4 py-3 text-right">Rate</th>
                  <th className="px-4 py-3 text-center">Upcoming</th>
                  <th className="px-4 py-3 text-center">Past</th>
                  <th className="px-4 py-3 text-center">Needs scheduling</th>
                  <th className="px-4 py-3">Last lesson</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-16 text-center text-muted-foreground">
                      <Loader2 className="mr-2 inline h-4 w-4 animate-spin" /> Loading…
                    </td>
                  </tr>
                ) : filtered.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-16 text-center text-muted-foreground">
                      {rows.length === 0 ? "No students yet." : "No students match your search."}
                    </td>
                  </tr>
                ) : (
                  filtered.map((r) => (
                    <tr key={r.id} className="transition hover:bg-muted/30">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div
                            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-sm font-semibold text-white"
                            style={{ backgroundColor: `hsl(${r.hue}, 65%, 50%)` }}
                          >
                            {r.initials}
                          </div>
                          <div className="min-w-0">
                            <div className="truncate font-medium text-foreground">{r.name}</div>
                            {r.email && (
                              <button
                                onClick={() => copyEmail(r.email)}
                                className="inline-flex max-w-full items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
                              >
                                <Copy className="h-3 w-3 shrink-0" /> <span className="truncate">{r.email}</span>
                              </button>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        {r.rate != null ? `$${r.rate.toFixed(2)}` : "—"}
                      </td>
                      <td className="px-4 py-3 text-center tabular-nums">{r.upcoming}</td>
                      <td className="px-4 py-3 text-center tabular-nums">{r.past}</td>
                      <td className="px-4 py-3 text-center tabular-nums">
                        {r.needsScheduling > 0 ? (
                          <span className="inline-flex min-w-6 items-center justify-center rounded-full bg-[#e63946]/10 px-2 py-0.5 font-semibold text-[#e63946]">
                            {r.needsScheduling}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">0</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {r.lastLesson ? fmtDate(r.lastLesson) : "—"}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </div>
  );
}
