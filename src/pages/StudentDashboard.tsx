import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Banknote,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  Landmark,
  Loader2,
  LogOut,
  Mail,
  MailQuestion,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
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
import { LessonsView, type LessonItem, hueFromString, isLessonOver } from "@/components/LessonsView";
import { PayPalScriptProvider, PayPalButtons } from "@paypal/react-paypal-js";

const PAYPAL_CLIENT_ID = import.meta.env.VITE_PAYPAL_CLIENT_ID as string;

type Lesson = {
  id: string;
  scheduled_at: string;
  duration_minutes: number;
  lesson_type: string;
  status: string;
  meet_link: string | null;
};
type Pkg = {
  id: string;
  slug: string;
  name: string;
  description: string;
  price_cents: number;
  is_free: boolean;
  is_recommended: boolean;
  credits: number;
  sort_order: number;
};
type Request = {
  id: string;
  status: "pending" | "payment_link_sent" | "approved" | "paid" | "cancelled";
  credits_granted: number;
  created_at: string;
  package_id: string;
};
type Proposal = {
  id: string;
  lesson_id: string;
  message: string | null;
  proposed_slot: string | null;
  status: string;
  created_at: string;
};

export default function StudentDashboard() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  // Note: trial query-param flow removed.
  const [credits, setCredits] = useState(0);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [packages, setPackages] = useState<Pkg[]>([]);
  const [requests, setRequests] = useState<Request[]>([]);
  const [proposals, setProposals] = useState<Proposal[]>([]);
  const [loading, setLoading] = useState(true);
  const [cancelTarget, setCancelTarget] = useState<string | null>(null);
  const [payMethod, setPayMethod] = useState<"paypal" | "bank">("paypal");
  type LessonsFilter = "upcoming" | "completed";
  const [lessonsFilter, setLessonsFilter] = useState<LessonsFilter>(() => {
    if (typeof window === "undefined") return "upcoming";
    const v = window.localStorage.getItem("fwy.studentLessonsFilter");
    return v === "upcoming" || v === "completed" ? v : "upcoming";
  });
  useEffect(() => {
    window.localStorage.setItem("fwy.studentLessonsFilter", lessonsFilter);
  }, [lessonsFilter]);

  useEffect(() => {
    if (!user) return;
    void loadAll();
    const ch = supabase
      .channel("student-dash")
      .on("postgres_changes", { event: "*", schema: "public", table: "reschedule_proposals" }, () => void loadAll())
      .on("postgres_changes", { event: "*", schema: "public", table: "lessons" }, () => void loadAll())
      .subscribe();
    return () => { void supabase.removeChannel(ch); };
  }, [user]);

  // (Free trial auto-request flow removed.)

  async function loadAll() {
    setLoading(true);
    const [bal, l, p, r, prop] = await Promise.all([
      supabase.rpc("credit_balance"),
      supabase
        .from("lessons")
        .select("id, scheduled_at, duration_minutes, lesson_type, status, meet_link")
        .order("scheduled_at"),
      supabase.from("packages").select("*").eq("is_active", true).order("sort_order"),
      supabase
        .from("purchase_requests")
        .select("id, status, credits_granted, created_at, package_id")
        .order("created_at", { ascending: false }),
      supabase
        .from("reschedule_proposals")
        .select("id, lesson_id, message, proposed_slot, status, created_at")
        .eq("status", "pending")
        .order("created_at", { ascending: false }),
    ]);
    if (typeof bal.data === "number") setCredits(bal.data);
    setLessons((l.data ?? []) as Lesson[]);
    setPackages((p.data ?? []) as Pkg[]);
    setRequests((r.data ?? []) as Request[]);
    setProposals((prop.data ?? []) as Proposal[]);
    setLoading(false);
  }

  async function cancelRequest(id: string) {
    const { error } = await supabase.rpc("cancel_request", { _request_id: id });
    if (error) {
      toast({ title: "Can't cancel", description: error.message, variant: "destructive" });
      return;
    }
    await loadAll();
  }

  function cancelLesson(id: string) {
    setCancelTarget(id);
  }

  async function executeCancel() {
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
        description: "The lesson status is now cancelled, but the Google Calendar event could not be removed automatically. Please contact Yves.",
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

  async function acceptProposal(id: string) {
    const { data: proposal } = await supabase
      .from("reschedule_proposals")
      .select("lesson_id")
      .eq("id", id)
      .maybeSingle();
    const { error } = await supabase.rpc("student_accept_proposal", { _proposal_id: id });
    if (error) {
      toast({ title: "Failed", description: error.message, variant: "destructive" });
      return;
    }
    if (proposal?.lesson_id) {
      const { error: calErr } = await supabase.functions.invoke("reschedule-lesson-event", {
        body: { lessonId: proposal.lesson_id },
      });
      if (calErr) {
        console.error("Failed to update calendar event:", calErr);
        toast({
          title: "Reschedule accepted",
          description: "But the calendar event couldn't be updated — please contact Yves.",
          variant: "destructive",
        });
        await loadAll();
        return;
      }
    }
    toast({ title: "Reschedule accepted" });
    await loadAll();
  }
  async function declineProposal(id: string) {
    const { error } = await supabase.rpc("student_decline_proposal", { _proposal_id: id });
    if (error) {
      toast({ title: "Failed", description: error.message, variant: "destructive" });
      return;
    }
    toast({ title: "Declined — pick a new time yourself" });
    await loadAll();
  }

  // Lessons with a pending reschedule proposal — awaiting a new time, so they
  // are neither "completed" nor a finished lesson.
  const pendingLessonIds = useMemo(
    () => new Set(proposals.map((p) => p.lesson_id)),
    [proposals],
  );
  const past = useMemo(
    // "Lessons completed" counts only lessons that are actually over (end time
    // reached) and not awaiting a reschedule, so a class in progress — or one
    // pending a new time — isn't counted as done.
    () => lessons.filter((l) => l.status !== "cancelled" && isLessonOver(l) && !pendingLessonIds.has(l.id)),
    [lessons, pendingLessonIds],
  );
  const activeRequests = requests.filter((r) => r.status !== "cancelled");
  // Free trial removed — never show free packages in the request list.
  const visiblePackages = packages.filter((p) => !p.is_free);

  // Build LessonItem[] for the unified view, filtered by the dropdown
  const filteredLessonItems: LessonItem[] = useMemo(() => {
    const matches = lessons.filter((l) => {
      if (l.status === "cancelled") return false;
      // Bucket by whether the lesson is actually over (shared helper: end time +
      // grace, or an explicit completed status) — so an in-progress class stays
      // under "Upcoming" and keeps its Join link until it truly finishes.
      // A lesson awaiting a reschedule is NOT "over": it stays under "Upcoming"
      // (with its amber badge + the reschedule card above) and never shows as
      // "Completed" until a new time is picked.
      const over = isLessonOver(l) && !pendingLessonIds.has(l.id);
      if (lessonsFilter === "upcoming") return !over;
      if (lessonsFilter === "completed") return over;
      return false;
    });
    matches.sort((a, b) => {
      const at = new Date(a.scheduled_at).getTime();
      const bt = new Date(b.scheduled_at).getTime();
      return lessonsFilter === "completed" ? bt - at : at - bt;
    });
    return matches.map((l) => ({
      ...l,
      counterpartName: "Yves",
      initials: "Y",
      colorHue: hueFromString("Yves"),
      reschedulePending: pendingLessonIds.has(l.id),
    }));
  }, [lessons, lessonsFilter, proposals, pendingLessonIds]);

  return (
    <PayPalScriptProvider options={{ clientId: PAYPAL_CLIENT_ID, currency: "USD" }}>
    <div className="min-h-dvh bg-background">
      <div className="h-1 bg-primary" />
      <header className="border-b bg-card">
        <div className="container mx-auto flex items-center justify-between px-4 py-4">
          <Link to="/" className="flex items-center gap-2 text-lg font-semibold tracking-tight">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">Y</span>
            French with Yves
          </Link>
          <div className="flex items-center gap-2 text-sm sm:gap-3">
            <Button asChild variant="ghost" size="sm">
              <Link to="/about">About Yves</Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <a href="mailto:yvestrionnaire@gmail.com?subject=Question%20about%20my%20French%20lessons">
                <Mail className="h-4 w-4" /> Email Yves
              </a>
            </Button>
            <span className="text-muted-foreground hidden sm:inline">{user?.email}</span>
            <Button variant="ghost" size="sm" onClick={signOut}>
              <LogOut className="h-4 w-4" /> Sign out
            </Button>
          </div>
        </div>
      </header>

      <main className="container mx-auto max-w-6xl px-4 py-8 space-y-8">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Your dashboard</h1>
          <p className="mt-1 text-muted-foreground">Manage lessons, buy packages, and book your slots.</p>
        </div>

        {/* Credits + Book CTA */}
        <div className="grid gap-4 md:grid-cols-3">
          <Card className="md:col-span-2 border-primary/40 bg-primary/5 shadow-sm">
            <CardContent className="flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="text-sm font-medium text-secondaryText">Available lessons</div>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="text-5xl font-bold tracking-tight text-primary">{credits}</span>
                  <span className="text-sm font-medium text-secondaryText">
                    {credits === 1 ? "lesson remaining" : "lessons remaining"}
                  </span>
                </div>
                <p className="mt-2 text-xs text-secondaryText">
                  💡 Each lesson is 60 minutes. Book them all at once, or one at a time.
                </p>
              </div>
              <Button asChild size="lg" disabled={credits < 1}>
                <Link to="/book">
                  <CalendarDays className="h-4 w-4" />
                  {credits > 0 ? `Book ${credits} lesson${credits === 1 ? "" : "s"}` : "No lessons"}
                </Link>
              </Button>
            </CardContent>
          </Card>
          <Card className="transition hover:border-primary/30 hover:shadow-sm">
            <CardContent className="flex items-center gap-4 p-6">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <div>
                <div className="text-4xl font-bold tracking-tight text-foreground">{past.length}</div>
                <div className="text-sm font-medium text-secondaryText">Lessons completed</div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Reschedule proposals from teacher */}
        {proposals.length > 0 && (
          <section>
            <h2 className="mb-3 text-xl font-semibold">📩 Reschedule requests from Yves</h2>
            <div className="space-y-3">
              {proposals.map((p) => {
                const lesson = lessons.find((l) => l.id === p.lesson_id);
                return (
                  <Card key={p.id} className="border-primary/40 bg-primary/5">
                    <CardContent className="space-y-3 p-4">
                      {lesson && (
                        <div className="text-sm">
                          <span className="text-muted-foreground">Currently:</span>{" "}
                          <span className="font-medium">
                            {new Date(lesson.scheduled_at).toLocaleString(undefined, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}
                          </span>
                        </div>
                      )}
                      {p.message && (
                        <div className="rounded-lg border bg-background p-3 text-sm italic">"{p.message}"</div>
                      )}
                      {p.proposed_slot ? (
                        <div className="rounded-lg border border-primary bg-background p-3">
                          <div className="text-xs text-muted-foreground">Suggested time</div>
                          <div className="text-base font-semibold">
                            {new Date(p.proposed_slot).toLocaleString(undefined, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}
                          </div>
                          <div className="mt-3 flex flex-wrap gap-2">
                            <Button size="sm" onClick={() => acceptProposal(p.id)}>
                              <CheckCircle2 className="h-4 w-4" /> Accept
                            </Button>
                            <Button asChild size="sm" variant="outline">
                              <Link to={`/book?reschedule=${p.lesson_id}`}>Pick another time</Link>
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-background p-3">
                          <div className="text-sm text-muted-foreground">Yves asked you to pick a new time.</div>
                          <Button asChild size="sm">
                            <Link to={`/book?reschedule=${p.lesson_id}`}>Pick new time</Link>
                          </Button>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </section>
        )}

        {/* Lessons (left) + Requests history (right) */}
        <section className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <h2 className="mb-3 text-xl font-semibold">Lessons</h2>
            {loading ? (
              <Card>
                <CardContent className="flex items-center justify-center py-10 text-muted-foreground">
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading…
                </CardContent>
              </Card>
            ) : (
              <LessonsView
                lessons={filteredLessonItems}
                onReschedule={(id) => navigate(`/book?reschedule=${id}`)}
                onCancel={cancelLesson}
                rescheduleLabel="Reschedule"
                emptyText={
                  lessonsFilter === "upcoming"
                    ? "No upcoming lessons. Pick a slot from your calendar."
                    : "No completed lessons yet."
                }
                headerExtra={
                  <Select value={lessonsFilter} onValueChange={(v) => setLessonsFilter(v as typeof lessonsFilter)}>
                    <SelectTrigger className="w-full sm:w-[180px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="upcoming">Upcoming</SelectItem>
                      <SelectItem value="completed">Completed</SelectItem>
                    </SelectContent>
                  </Select>
                }
              />
            )}
          </div>

          <aside className="lg:col-span-1">
            <h2 className="mb-3 text-xl font-semibold">Your requests</h2>
            {activeRequests.length === 0 ? (
              <Card>
                <CardContent className="py-6 text-center text-sm text-muted-foreground">
                  No active requests.
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-3">
                {activeRequests.map((r) => {
                  const pkg = packages.find((p) => p.id === r.package_id);
                  return (
                    <Card key={r.id} className="overflow-hidden border-l-4 border-l-primary/60">
                      <CardContent className="space-y-2 p-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <CreditCard className="h-4 w-4 shrink-0 text-primary" />
                            <div className="min-w-0">
                              <div className="truncate text-sm font-semibold">{pkg?.name ?? "Package"}</div>
                              <div className="text-xs text-muted-foreground">
                                {new Date(r.created_at).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
                              </div>
                            </div>
                          </div>
                          {(r.status === "pending" || r.status === "payment_link_sent") && (
                            <Button variant="ghost" size="icon" className="h-6 w-6 shrink-0" aria-label="Cancel request" onClick={() => cancelRequest(r.id)}>
                              <X className="h-3.5 w-3.5" />
                            </Button>
                          )}
                        </div>
                        <RequestStatusLine status={r.status} />
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </aside>
        </section>

        {/* Packages */}
        <section>
          <h2 className="mb-3 text-xl font-semibold">Buy lesson credits</h2>

          {/* Payment-method switch: card/PayPal (instant) vs bank transfer (Wise). */}
          <div className="mb-4 inline-flex rounded-lg border bg-muted/40 p-1">
            <button
              type="button"
              onClick={() => setPayMethod("paypal")}
              className={`inline-flex items-center gap-2 rounded-md px-4 py-2 text-sm font-medium transition ${
                payMethod === "paypal" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <CreditCard className="h-4 w-4" /> Card / PayPal
            </button>
            <button
              type="button"
              onClick={() => setPayMethod("bank")}
              className={`inline-flex items-center gap-2 rounded-md px-4 py-2 text-sm font-medium transition ${
                payMethod === "bank" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Landmark className="h-4 w-4" /> Bank transfer
            </button>
          </div>

          {payMethod === "paypal" ? (
            <>
              <p className="mb-4 text-sm text-muted-foreground">
                Pay securely with PayPal — your lessons are added to your account instantly.
              </p>
              <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
                {visiblePackages.map((pkg) => (
                  <PackagePayCard key={pkg.id} pkg={pkg} onPaid={loadAll} />
                ))}
              </div>
            </>
          ) : (
            <BankTransferPanel packages={visiblePackages} reference={user?.email ?? null} onRequested={loadAll} />
          )}
        </section>
      </main>

      <AlertDialog open={!!cancelTarget} onOpenChange={(open) => !open && setCancelTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancel this lesson?</AlertDialogTitle>
            <AlertDialogDescription>
              This will mark the lesson as cancelled and remove the event from Yves' Google Calendar. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setCancelTarget(null)}>Keep lesson</AlertDialogCancel>
            <AlertDialogAction onClick={executeCancel} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Yes, cancel lesson
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
    </PayPalScriptProvider>
  );
}

function PackagePayCard({ pkg, onPaid }: { pkg: Pkg; onPaid: () => void | Promise<void> }) {
  const [purchasing, setPurchasing] = useState(false);
  const [paid, setPaid] = useState(false);

  async function createOrder() {
    const { data, error } = await supabase.functions.invoke("paypal-create-order", {
      body: { packageSlug: pkg.slug },
    });
    if (error || data?.error) throw new Error(data?.error ?? error?.message ?? "Failed to create order");
    return data.orderId as string;
  }

  async function onApprove(data: { orderID: string }) {
    setPurchasing(true);
    try {
      const { data: result, error } = await supabase.functions.invoke("paypal-capture-order", {
        body: { orderId: data.orderID, packageSlug: pkg.slug },
      });
      if (error || result?.error) {
        toast({ title: "Payment failed", description: result?.error ?? error?.message, variant: "destructive" });
        return;
      }
      setPaid(true);
      toast({
        title: "Payment successful! 🎉",
        description: `${pkg.credits} lesson${pkg.credits > 1 ? "s" : ""} added to your account.`,
      });
      setTimeout(() => void onPaid(), 1500);
    } finally {
      setPurchasing(false);
    }
  }

  return (
    <Card className={pkg.is_recommended ? "border-primary" : ""}>
      <CardHeader>
        <div className="flex items-start justify-between">
          <CardTitle className="text-base">{pkg.name}</CardTitle>
          {pkg.is_recommended && <Badge>Popular</Badge>}
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="text-2xl font-semibold">${(pkg.price_cents / 100).toFixed(0)}</div>
        <p className="text-xs text-muted-foreground">{pkg.description}</p>
        {paid ? (
          <div className="rounded-md bg-emerald-50 p-2 text-center text-sm font-semibold text-emerald-700">
            ✓ Added to your account
          </div>
        ) : (
          <div className={purchasing ? "pointer-events-none opacity-60" : ""}>
            <PayPalButtons
              style={{ layout: "vertical", label: "pay", height: 40 }}
              createOrder={createOrder}
              onApprove={onApprove}
              onError={(err) => {
                console.error("PayPal error", err);
                toast({ title: "PayPal error", description: "Something went wrong. Please try again.", variant: "destructive" });
              }}
            />
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// Wise (bank-transfer) accounts — Yves' own business accounts, shown to students
// who prefer paying by bank transfer instead of PayPal. Pricing is in USD; EUR
// payers send the equivalent at the day's ECB reference rate.
const WISE_ACCOUNTS = {
  USD: {
    name: "US dollars (USD)",
    symbol: "$",
    fields: [
      ["Account holder", "Yves Trionnaire"],
      ["Bank", "Community Federal Savings Bank"],
      ["Routing number (ACH / ABA)", "026073150"],
      ["Account number", "8310656464"],
      ["Account type", "Checking"],
      ["SWIFT / BIC", "CMFGUS33"],
    ],
  },
  EUR: {
    name: "Euros (EUR)",
    symbol: "€",
    fields: [
      ["Account holder", "Yves Trionnaire"],
      ["IBAN", "BE53 9671 5897 2353"],
      ["SWIFT / BIC", "TRWIBEB1XXX"],
      ["Bank", "Wise"],
    ],
  },
} as const;

type Currency = keyof typeof WISE_ACCOUNTS;

function CopyRow({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard?.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    } catch {
      /* clipboard unavailable */
    }
  }
  return (
    <div className="flex items-center justify-between gap-3 border-b py-2 last:border-b-0">
      <div className="min-w-0">
        <div className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</div>
        <div className="truncate font-mono text-sm font-medium">{value}</div>
      </div>
      <button
        type="button"
        onClick={copy}
        className="shrink-0 rounded-md border px-2 py-1 text-xs text-muted-foreground transition hover:text-foreground"
        aria-label={`Copy ${label}`}
      >
        {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
      </button>
    </div>
  );
}

export function BankTransferPanel({
  packages,
  reference,
  onRequested,
}: {
  packages: Pkg[];
  reference: string | null;
  onRequested: () => void | Promise<void>;
}) {
  const [pkgId, setPkgId] = useState<string>(() => {
    const rec = packages.find((p) => p.is_recommended) ?? packages[0];
    return rec?.id ?? "";
  });
  const [currency, setCurrency] = useState<Currency>("USD");
  const [rate, setRate] = useState<number | null>(null);
  const [rateState, setRateState] = useState<"loading" | "ok" | "error">("loading");
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  // ECB reference rate (USD→EUR) via Frankfurter, which serves ECB data.
  useEffect(() => {
    let alive = true;
    setRateState("loading");
    fetch("https://api.frankfurter.dev/v1/latest?from=USD&to=EUR")
      .then((res) => res.json())
      .then((d) => {
        if (!alive) return;
        const val = Number(d?.rates?.EUR);
        if (val > 0) {
          setRate(val);
          setRateState("ok");
        } else {
          setRateState("error");
        }
      })
      .catch(() => {
        if (alive) setRateState("error");
      });
    return () => {
      alive = false;
    };
  }, []);

  const pkg = packages.find((p) => p.id === pkgId) ?? packages[0];
  const usd = pkg ? pkg.price_cents / 100 : 0;
  const eur = rate != null ? usd * rate : null;
  const acct = WISE_ACCOUNTS[currency];
  const canEur = rateState === "ok" && rate != null;
  const amountNum = currency === "USD" ? usd : eur;
  const amountStr = amountNum != null ? `${acct.symbol}${amountNum.toFixed(2)}` : "—";

  async function notifySent() {
    if (!pkg) return;
    setSubmitting(true);
    try {
      const rateNote = currency === "EUR" && rate != null ? ` (ECB rate 1 USD = ${rate.toFixed(4)} EUR)` : "";
      const notes =
        `Bank transfer via Wise — ${pkg.name}: student to send ${amountStr} ${currency}${rateNote}.` +
        (reference ? ` Reference: ${reference}.` : "") +
        ` Grant credits once the transfer arrives.`;
      const { error } = await supabase.rpc("request_package", { _package_id: pkg.id, _notes: notes });
      if (error) {
        toast({ title: "Could not notify Yves", description: error.message, variant: "destructive" });
        return;
      }
      setDone(true);
      toast({
        title: "Thanks — Yves has been notified",
        description: "Your credits are added as soon as the transfer arrives.",
      });
      void onRequested();
    } finally {
      setSubmitting(false);
    }
  }

  if (done) {
    return (
      <Card className="border-emerald-200 bg-emerald-50/60">
        <CardContent className="flex items-start gap-3 p-5">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
          <div>
            <div className="font-semibold text-emerald-800">Transfer noted — thank you!</div>
            <p className="mt-1 text-sm text-emerald-700">
              Send {amountStr} {currency} to the account details, then Yves confirms and adds your {pkg?.credits} lesson
              {pkg && pkg.credits > 1 ? "s" : ""} once it lands. You'll see it under “Your requests”.
            </p>
            <Button variant="outline" size="sm" className="mt-3" onClick={() => setDone(false)}>
              Make another transfer
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardContent className="space-y-5 p-5">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
            <Banknote className="h-5 w-5" />
          </div>
          <div>
            <div className="font-semibold">Pay by bank transfer (Wise)</div>
            <p className="text-sm text-muted-foreground">
              Prefer a transfer? Pay in US dollars or euros at the day's European Central Bank rate. Credits are added
              automatically once the money arrives.
            </p>
          </div>
        </div>

        {/* Package + currency */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-muted-foreground">Package</label>
            <Select value={pkgId} onValueChange={setPkgId}>
              <SelectTrigger>
                <SelectValue placeholder="Choose a package" />
              </SelectTrigger>
              <SelectContent>
                {packages.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name} — ${(p.price_cents / 100).toFixed(0)} · {p.credits} lesson{p.credits > 1 ? "s" : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-muted-foreground">Currency</label>
            <div className="inline-flex rounded-lg border bg-muted/40 p-1">
              {(["USD", "EUR"] as Currency[]).map((c) => {
                const disabled = c === "EUR" && !canEur;
                return (
                  <button
                    key={c}
                    type="button"
                    disabled={disabled}
                    onClick={() => setCurrency(c)}
                    className={`rounded-md px-4 py-2 text-sm font-medium transition disabled:opacity-40 ${
                      currency === c ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {c === "USD" ? "$ USD" : "€ EUR"}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Amount */}
        <div className="rounded-lg border bg-muted/30 p-4">
          <div className="text-xs uppercase tracking-wide text-muted-foreground">Amount to send</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-3xl font-bold tracking-tight">{amountStr}</span>
            <span className="text-sm text-muted-foreground">{currency}</span>
          </div>
          {currency === "EUR" ? (
            rateState === "loading" ? (
              <div className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                <Loader2 className="h-3 w-3 animate-spin" /> Fetching today's ECB rate…
              </div>
            ) : canEur && rate != null ? (
              <div className="mt-1 text-xs text-muted-foreground">
                ${usd.toFixed(2)} × {rate.toFixed(4)} — ECB reference rate, updated daily
              </div>
            ) : (
              <div className="mt-1 text-xs text-amber-600">Live rate unavailable right now — please pay in USD.</div>
            )
          ) : (
            <div className="mt-1 text-xs text-muted-foreground">Same as the list price — no conversion.</div>
          )}
        </div>

        {/* Wise account details */}
        <div className="rounded-lg border p-4">
          <div className="mb-2 flex items-center gap-2 text-sm font-semibold">
            <Landmark className="h-4 w-4 text-primary" /> Send to — {acct.name}
          </div>
          <div>
            {acct.fields.map(([label, value]) => (
              <CopyRow key={label} label={label} value={value} />
            ))}
          </div>
          {reference && (
            <p className="mt-3 text-xs text-muted-foreground">
              Add <span className="font-mono font-medium text-foreground">{reference}</span> as the payment reference so
              Yves can match it to you.
            </p>
          )}
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-muted-foreground">Already sent it? Let Yves know so he can watch for it.</p>
          <Button onClick={notifySent} disabled={submitting || !pkg}>
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
            I've sent the transfer
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function RequestStatusLine({ status }: { status: Request["status"] }) {
  const map: Record<Request["status"], { icon: React.ReactNode; label: string; tone: string }> = {
    pending: { icon: <Clock className="h-4 w-4" />, label: "Awaiting Yves' approval", tone: "text-amber-700 dark:text-amber-400" },
    payment_link_sent: { icon: <MailQuestion className="h-4 w-4" />, label: "Payment link sent — check your email", tone: "text-blue-700 dark:text-blue-400" },
    approved: { icon: <CheckCircle2 className="h-4 w-4" />, label: "Approved", tone: "text-emerald-700 dark:text-emerald-400" },
    paid: { icon: <CheckCircle2 className="h-4 w-4" />, label: "Paid — lessons added", tone: "text-emerald-700 dark:text-emerald-400" },
    cancelled: { icon: <X className="h-4 w-4" />, label: "Cancelled", tone: "text-muted-foreground" },
  };
  const s = map[status];
  return (
    <div className={`flex items-center gap-2 text-sm font-medium ${s.tone}`}>
      {s.icon} {s.label}
    </div>
  );
}
