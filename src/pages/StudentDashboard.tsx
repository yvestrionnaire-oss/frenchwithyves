import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Banknote,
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
  MessageCircle,
  Wallet,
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
import { useUnreadCount } from "@/lib/messaging";
import { LessonsView, type LessonItem, hueFromString, initialsFromName, isLessonOver } from "@/components/LessonsView";
import { useCurrency, priceFor, formatPrice } from "@/lib/currency";
import { DashboardBanner } from "@/components/DashboardBanner";
import { PayPalScriptProvider, PayPalButtons, FUNDING } from "@paypal/react-paypal-js";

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
export default function StudentDashboard() {
  const { user, signOut } = useAuth();
  const unread = useUnreadCount("student");
  const navigate = useNavigate();
  // Note: trial query-param flow removed.
  const [credits, setCredits] = useState(0);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [packages, setPackages] = useState<Pkg[]>([]);
  const [requests, setRequests] = useState<Request[]>([]);
  const [loading, setLoading] = useState(true);
  const [cancelTarget, setCancelTarget] = useState<string | null>(null);
  const [payMethod, setPayMethod] = useState<"card" | "paypal" | "bank">("card");
  // Site-wide currency (USD / EUR). Drives PayPal, the prices shown here, and the
  // Wise bank-transfer panel; shared with the homepage via localStorage.
  const { currency, setCurrency } = useCurrency();

  // The signed-in student's own initials for the banner avatar (their name from
  // the signup, falling back to the email handle).
  const fullName = typeof user?.user_metadata?.full_name === "string" ? user.user_metadata.full_name : "";
  const studentInitials = fullName.trim()
    ? initialsFromName(fullName)
    : ((user?.email ?? "").split("@")[0].slice(0, 2) || "YO").toUpperCase();
  const studentHue = hueFromString(user?.id ?? user?.email ?? "student");
  type LessonsFilter = "to-schedule" | "upcoming" | "completed";
  const [lessonsFilter, setLessonsFilter] = useState<LessonsFilter>(() => {
    if (typeof window === "undefined") return "to-schedule";
    const v = window.localStorage.getItem("fwy.studentLessonsFilter");
    return v === "to-schedule" || v === "upcoming" || v === "completed" ? v : "to-schedule";
  });
  useEffect(() => {
    window.localStorage.setItem("fwy.studentLessonsFilter", lessonsFilter);
  }, [lessonsFilter]);

  useEffect(() => {
    if (!user) return;
    void loadAll();
    const ch = supabase
      .channel("student-dash")
      .on("postgres_changes", { event: "*", schema: "public", table: "lessons" }, () => void loadAll())
      .subscribe();
    return () => { void supabase.removeChannel(ch); };
  }, [user]);

  // (Free trial auto-request flow removed.)

  async function loadAll() {
    setLoading(true);
    const [bal, l, p, r] = await Promise.all([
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
    ]);
    if (typeof bal.data === "number") setCredits(bal.data);
    setLessons((l.data ?? []) as Lesson[]);
    setPackages((p.data ?? []) as Pkg[]);
    setRequests((r.data ?? []) as Request[]);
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

  const past = useMemo(
    // "Lessons completed" counts only lessons that are actually over (end time
    // reached), so a class in progress isn't counted as done.
    () => lessons.filter((l) => l.status !== "cancelled" && isLessonOver(l)),
    [lessons],
  );
  // No free/trial lessons for now, so the legacy "Approved" status (a free lesson
  // Yves granted without payment) is hidden from the student's request list.
  // Trials are retired and nothing creates new "approved" requests; if trials ever
  // return, drop the `!== "approved"` check to show them again.
  const activeRequests = requests.filter((r) => r.status !== "cancelled" && r.status !== "approved");
  // Free trial removed — never show free packages in the request list.
  const visiblePackages = packages.filter((p) => !p.is_free);

  // Everything a student still has to put on the calendar: each unbooked credit.
  const toScheduleCount = credits;
  // Dated lessons still ahead (scheduled or in progress), excluding finished ones.
  const upcomingCount = useMemo(
    () => lessons.filter((l) => l.status !== "cancelled" && !isLessonOver(l)).length,
    [lessons],
  );

  // Build LessonItem[] for the unified view, filtered by the dropdown.
  const filteredLessonItems: LessonItem[] = useMemo(() => {
    const toItem = (l: Lesson): LessonItem => ({
      ...l,
      counterpartName: "Yves",
      initials: "Y",
      colorHue: hueFromString("Yves"),
    });

    if (lessonsFilter === "completed") {
      // Only lessons that are actually finished (end time + grace), never one
      // that's in progress.
      return lessons
        .filter((l) => l.status !== "cancelled" && isLessonOver(l))
        .sort((a, b) => new Date(b.scheduled_at).getTime() - new Date(a.scheduled_at).getTime())
        .map(toItem);
    }

    if (lessonsFilter === "to-schedule") {
      // One "Needs scheduling" card per unbooked credit — the lessons the student
      // has bought but not yet put on the calendar.
      return Array.from({ length: credits }, (_, i) => ({
        id: `credit-${i}`,
        scheduled_at: "",
        duration_minutes: 60,
        lesson_type: "french",
        status: "needs_scheduling",
        meet_link: null,
        counterpartName: "Yves",
        initials: "Y",
        colorHue: hueFromString("Yves"),
        needsScheduling: true,
        scheduleLabel: "Schedule",
      }) as LessonItem);
    }

    // Upcoming view — only dated lessons still ahead (scheduled or in progress).
    return lessons
      .filter((l) => l.status !== "cancelled" && !isLessonOver(l))
      .sort((a, b) => new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime())
      .map(toItem);
  }, [lessons, lessonsFilter, credits]);

  // A needs-scheduling card was tapped → open the booking picker (every card is
  // an unbooked credit now, so all 10 can be booked in one visit).
  function handleSchedule(_id: string) {
    navigate("/book");
  }

  return (
    <div className="min-h-dvh bg-background">
      <header className="border-b bg-card">
        <div className="container mx-auto flex items-center justify-between px-4 py-4">
          <Link to="/" className="flex items-center gap-2 text-lg font-semibold tracking-tight">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#1d3557] text-sm font-bold text-white">Y</span>
            French with Yves
          </Link>
          <div className="flex items-center gap-2 text-sm sm:gap-3">
            <Button asChild variant="outline" size="sm">
              <Link to="/student/messages">
                <MessageCircle className="h-4 w-4" /> Messages
                {unread > 0 && (
                  <span
                    aria-label={`${unread} unread message${unread === 1 ? "" : "s"}`}
                    className="ml-0.5 inline-flex h-5 min-w-[1.25rem] items-center justify-center rounded-full bg-[#e63946] px-1.5 text-xs font-bold leading-none text-white"
                  >
                    {unread > 9 ? "9+" : unread}
                  </span>
                )}
              </Link>
            </Button>
            <span className="text-muted-foreground hidden sm:inline">{user?.email}</span>
            <Button variant="ghost" size="sm" onClick={signOut}>
              <LogOut className="h-4 w-4" /> Sign out
            </Button>
          </div>
        </div>
      </header>

      <DashboardBanner
        title="Your dashboard"
        subtitle="Manage lessons, buy packages, and book your slots."
        initials={studentInitials}
        hue={studentHue}
      />

      <main className="container mx-auto max-w-6xl px-4 py-8 space-y-8">
        {/* Lesson summary — a count of each card type, not a credit balance. */}
        <div className="grid grid-cols-3 gap-3 sm:gap-4">
          <SummaryStat value={toScheduleCount} label="To schedule" tone="red" highlight={toScheduleCount > 0} />
          <SummaryStat value={upcomingCount} label="Upcoming" tone="blue" />
          <SummaryStat value={past.length} label="Completed" tone="muted" />
        </div>
        {toScheduleCount === 0 && (
          <Card className="border-dashed">
            <CardContent className="flex flex-col items-center gap-3 py-8 text-center sm:flex-row sm:justify-between sm:text-left">
              <div>
                <div className="font-medium">No lessons waiting to be scheduled</div>
                <p className="mt-1 text-sm text-muted-foreground">
                  Buy a package below and each lesson shows up here, ready to book — one at a time or all at once.
                </p>
              </div>
              <Button asChild variant="outline">
                <a href="#buy-credits">
                  <CreditCard className="h-4 w-4" /> Buy lessons
                </a>
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Lessons (left) + Requests history (right) */}
        <section className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <h2 className="dash-h mb-3 text-xl font-semibold">Lessons</h2>
            {loading ? (
              <Card>
                <CardContent className="flex items-center justify-center py-10 text-muted-foreground">
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading…
                </CardContent>
              </Card>
            ) : (
              <LessonsView
                lessons={filteredLessonItems}
                hideScheduleCount
                hideScheduleHeader
                onReschedule={(id) => navigate(`/book?reschedule=${id}`)}
                onCancel={cancelLesson}
                onSchedule={handleSchedule}
                rescheduleLabel="Reschedule"
                emptyText={
                  lessonsFilter === "to-schedule"
                    ? "Nothing waiting to be scheduled. Buy a package below to add lessons."
                    : lessonsFilter === "upcoming"
                      ? "Nothing on your calendar yet. Pick a lesson from “To schedule” to book your slot."
                      : "No completed lessons yet."
                }
                headerExtra={
                  <Select value={lessonsFilter} onValueChange={(v) => setLessonsFilter(v as typeof lessonsFilter)}>
                    <SelectTrigger className="w-full sm:w-[180px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="to-schedule">To schedule</SelectItem>
                      <SelectItem value="upcoming">Upcoming</SelectItem>
                      <SelectItem value="completed">Completed</SelectItem>
                    </SelectContent>
                  </Select>
                }
              />
            )}
          </div>

          <aside className="lg:col-span-1">
            <h2 className="dash-h mb-3 text-xl font-semibold">Your requests</h2>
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
                  // Name the package by its lesson count (e.g. "10 lessons"), matching the
                  // teacher notification. Fall back to credits already granted (covers a
                  // package that's since been deactivated), then to a generic label.
                  const pkgLabel = pkg
                    ? `${pkg.credits} lesson${pkg.credits === 1 ? "" : "s"}` +
                      (pkg.name && !/^\s*\d+\s*lesson/i.test(pkg.name) ? ` (${pkg.name})` : "")
                    : r.credits_granted > 0
                      ? `${r.credits_granted} lesson${r.credits_granted === 1 ? "" : "s"}`
                      : "Package";
                  return (
                    <Card key={r.id} className="overflow-hidden border-l-4 border-l-primary/60">
                      <CardContent className="space-y-2 p-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <CreditCard className="h-4 w-4 shrink-0 text-primary" />
                            <div className="min-w-0">
                              <div className="truncate text-sm font-semibold">{pkgLabel}</div>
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
        <section id="buy-credits" className="scroll-mt-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <h2 className="dash-h text-xl font-semibold">Buy lesson credits</h2>
            <CurrencyToggle currency={currency} onChange={setCurrency} />
          </div>

          {/* Payment-method switch: card, PayPal, or bank transfer (Wise). */}
          <div className="mb-4 inline-flex flex-wrap rounded-lg border bg-muted/40 p-1">
            {([
              { key: "card", label: "Card", Icon: CreditCard },
              { key: "paypal", label: "PayPal", Icon: Wallet },
              { key: "bank", label: "Bank transfer", Icon: Landmark },
            ] as const).map(({ key, label, Icon }) => (
              <button
                key={key}
                type="button"
                onClick={() => setPayMethod(key)}
                className={`inline-flex items-center gap-2 rounded-md px-4 py-2 text-sm font-medium transition ${
                  payMethod === key ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Icon className="h-4 w-4" /> {label}
              </button>
            ))}
          </div>

          {payMethod === "bank" ? (
            <BankTransferPanel packages={visiblePackages} reference={user?.email ?? null} onRequested={loadAll} />
          ) : (
            <>
              <p className="mb-4 text-sm text-muted-foreground">
                {payMethod === "card"
                  ? "Pay by debit or credit card — secure checkout, no PayPal account needed. Your lessons are added instantly."
                  : "Pay with your PayPal account — your lessons are added to your account instantly."}
                {currency === "EUR" && " Prices are in euros, and you're charged in euros — no extra step."}
              </p>
              {/* Re-mounting on `currency` reloads the PayPal SDK in the chosen
                  currency, so buttons and the charge match the prices shown. */}
              <PayPalScriptProvider
                key={currency}
                options={{ clientId: PAYPAL_CLIENT_ID, currency, intent: "capture", enableFunding: "card" }}
              >
                <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
                  {visiblePackages.map((pkg) => (
                    <PackagePayCard
                      key={`${pkg.id}-${payMethod}`}
                      pkg={pkg}
                      currency={currency}
                      fundingSource={payMethod === "card" ? FUNDING.CARD : FUNDING.PAYPAL}
                      onPaid={loadAll}
                    />
                  ))}
                </div>
              </PayPalScriptProvider>
            </>
          )}
        </section>
      </main>

      {/* About Yves lives at the bottom — students rarely need it, so it stays
          out of the way. */}
      <footer className="mt-4 border-t bg-card">
        <div className="container mx-auto flex flex-wrap items-center justify-center gap-x-2 px-4 py-6 text-sm text-muted-foreground">
          <span>New to French with Yves?</span>
          <Link to="/about" className="font-medium text-primary hover:underline">
            About Yves
          </Link>
        </div>
      </footer>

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
  );
}

function PackagePayCard({ pkg, currency, fundingSource, onPaid }: { pkg: Pkg; currency: Currency; fundingSource?: string; onPaid: () => void | Promise<void> }) {
  const [purchasing, setPurchasing] = useState(false);
  const [paid, setPaid] = useState(false);

  async function createOrder() {
    const { data, error } = await supabase.functions.invoke("paypal-create-order", {
      body: { packageSlug: pkg.slug, currency },
    });
    if (error || data?.error) throw new Error(data?.error ?? error?.message ?? "Failed to create order");
    return data.orderId as string;
  }

  async function onApprove(data: { orderID: string }) {
    setPurchasing(true);
    try {
      const { data: result, error } = await supabase.functions.invoke("paypal-capture-order", {
        body: { orderId: data.orderID, packageSlug: pkg.slug, currency },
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
        <div className="text-2xl font-semibold">{formatPrice(pkg.slug, pkg.price_cents, currency)}</div>
        <p className="text-xs text-muted-foreground">{pkg.description}</p>
        {paid ? (
          <div className="rounded-md bg-emerald-50 p-2 text-center text-sm font-semibold text-emerald-700">
            ✓ Added to your account
          </div>
        ) : (
          <div className={purchasing ? "pointer-events-none opacity-60" : ""}>
            <PayPalButtons
              fundingSource={fundingSource}
              style={{ layout: "vertical", label: "pay", height: 44 }}
              createOrder={createOrder}
              onApprove={onApprove}
              onError={(err) => {
                console.error("PayPal error", err);
                toast({ title: "Payment error", description: "Something went wrong. Please try again.", variant: "destructive" });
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

// Official Wise wordmark (single-path mark) — shown as a trust signal on the
// bank-transfer option so students recognise the provider.
function WiseBadge() {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#9FE870]/30 px-2.5 py-1 text-[#163300]">
      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="currentColor" aria-hidden="true">
        <path d="M6.488 7.469 0 15.05h11.585l1.301-3.576H7.922l3.033-3.507.01-.092L8.993 4.48h8.873l-6.878 18.925h4.706L24 .595H2.543l3.945 6.874Z" />
      </svg>
      <span className="text-xs font-bold tracking-tight">Wise</span>
    </span>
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
  // Currency comes from the site-wide toggle at the top of the buy section.
  const { currency } = useCurrency();
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  const pkg = packages.find((p) => p.id === pkgId) ?? packages[0];
  const acct = WISE_ACCOUNTS[currency];
  const amountNum = pkg ? priceFor(pkg.slug, pkg.price_cents, currency) : null;
  const amountStr = amountNum != null ? `${acct.symbol}${amountNum.toFixed(2)}` : "—";

  async function notifySent() {
    if (!pkg) return;
    setSubmitting(true);
    try {
      const notes =
        `Bank transfer via Wise — ${pkg.name}: student to send ${amountStr} ${currency}.` +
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
            <div className="flex flex-wrap items-center gap-2 font-semibold">
              Pay by bank transfer <WiseBadge />
            </div>
            <p className="text-sm text-muted-foreground">
              Prefer a transfer? Send {currency === "EUR" ? "euros" : "US dollars"} to the account below — switch currency
              with the toggle above. Payments are handled securely through Wise; credits are added once the money arrives.
            </p>
          </div>
        </div>

        {/* Package */}
        <div>
          <label className="mb-1.5 block text-xs font-medium text-muted-foreground">Package</label>
          <Select value={pkgId} onValueChange={setPkgId}>
            <SelectTrigger>
              <SelectValue placeholder="Choose a package" />
            </SelectTrigger>
            <SelectContent>
              {packages.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.name} — {formatPrice(p.slug, p.price_cents, currency)} · {p.credits} lesson{p.credits > 1 ? "s" : ""}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Amount */}
        <div className="rounded-lg border bg-muted/30 p-4">
          <div className="text-xs uppercase tracking-wide text-muted-foreground">Amount to send</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-3xl font-bold tracking-tight">{amountStr}</span>
            <span className="text-sm text-muted-foreground">{currency}</span>
          </div>
          <div className="mt-1 text-xs text-muted-foreground">
            {currency === "EUR" ? "Fixed euro price — no conversion." : "List price — no conversion."}
          </div>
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

function CurrencyToggle({ currency, onChange }: { currency: Currency; onChange: (c: Currency) => void }) {
  return (
    <div className="inline-flex shrink-0 rounded-lg border bg-muted/40 p-1" role="group" aria-label="Currency">
      {(["USD", "EUR"] as Currency[]).map((c) => (
        <button
          key={c}
          type="button"
          onClick={() => onChange(c)}
          className={`rounded-md px-3 py-1.5 text-sm font-medium transition ${
            currency === c ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
          }`}
        >
          {c === "USD" ? "$ USD" : "€ EUR"}
        </button>
      ))}
    </div>
  );
}

function SummaryStat({
  value,
  label,
  tone,
  highlight,
}: {
  value: number;
  label: string;
  tone: "red" | "blue" | "muted";
  highlight?: boolean;
}) {
  // Values in the site palette: to-schedule = red, upcoming = French-blue,
  // completed = neutral.
  const valueTone =
    tone === "red" && highlight
      ? "text-[#e63946]"
      : tone === "blue"
        ? "text-[#1d3557]"
        : "text-foreground";
  const ring = tone === "red" && highlight ? "border-[#e63946]/35 bg-[#e63946]/[0.05]" : "";
  return (
    <Card className={ring}>
      <CardContent className="flex flex-col items-center justify-center gap-0.5 p-4 text-center sm:p-5">
        <span className={"text-3xl font-bold tracking-tight sm:text-4xl " + valueTone}>{value}</span>
        <span className="text-xs font-medium text-secondaryText sm:text-sm">{label}</span>
      </CardContent>
    </Card>
  );
}

function RequestStatusLine({ status }: { status: Request["status"] }) {
  const map: Record<Request["status"], { icon: React.ReactNode; label: string; tone: string }> = {
    pending: { icon: <Clock className="h-4 w-4" />, label: "Awaiting Yves' approval", tone: "text-amber-700 dark:text-amber-400" },
    payment_link_sent: { icon: <MailQuestion className="h-4 w-4" />, label: "Payment link sent — check your email", tone: "text-blue-700 dark:text-blue-400" },
    approved: { icon: <CheckCircle2 className="h-4 w-4" />, label: "Approved — lessons added", tone: "text-emerald-700 dark:text-emerald-400" },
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
