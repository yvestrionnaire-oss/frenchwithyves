import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Mail, LogOut, Paperclip, Send, X, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/lib/auth";
import { DashboardBanner } from "@/components/DashboardBanner";
import { hueFromString, initialsFromName } from "@/components/LessonsView";
import {
  type Attachment,
  type Message,
  attachmentUrl,
  fetchThread,
  formatBytes,
  markRead,
  sendMessage,
  subscribeMessages,
} from "@/lib/messaging";

// In-platform messaging, student side. Real Supabase backend: the thread is this
// student's messages with Yves, attachments are stored files, and new messages
// arrive live. The view fills the whole window below the nav. Email stays a
// first-class fallback.

type Pending = { key: string; file: File };

function formatTime(iso: string) {
  const d = new Date(iso);
  const time = d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  const today = new Date();
  const sameDay = d.toDateString() === today.toDateString();
  return sameDay ? `Today · ${time}` : `${d.toLocaleDateString([], { month: "short", day: "numeric" })} · ${time}`;
}

function AttachmentList({ items, tone }: { items: Attachment[]; tone: "yves" | "me" }) {
  async function open(a: Attachment) {
    try {
      const url = await attachmentUrl(a.storage_path);
      window.open(url, "_blank", "noopener,noreferrer");
    } catch (e) {
      console.error("Could not open attachment:", e);
    }
  }
  return (
    <div className="mt-2 flex flex-col gap-1.5">
      {items.map((a) => (
        <button
          key={a.id}
          type="button"
          onClick={() => open(a)}
          className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-left text-[13px] transition-colors ${
            tone === "me"
              ? "border-primary-foreground/25 bg-primary-foreground/10 hover:bg-primary-foreground/20"
              : "border-border bg-card hover:bg-muted"
          }`}
        >
          <Paperclip className="h-3.5 w-3.5 shrink-0 opacity-70" />
          <span className="min-w-0 flex-1 truncate font-medium underline-offset-2 hover:underline">{a.file_name}</span>
          <span className="shrink-0 text-[11px] opacity-70">{formatBytes(a.file_size)}</span>
        </button>
      ))}
    </div>
  );
}

export default function StudentMessages() {
  const { user, signOut } = useAuth();
  const studentId = user?.id ?? "";
  // The student's own initials for the banner avatar — same as their dashboard.
  const fullName = typeof user?.user_metadata?.full_name === "string" ? user.user_metadata.full_name : "";
  const studentInitials = fullName.trim()
    ? initialsFromName(fullName)
    : ((user?.email ?? "").split("@")[0].slice(0, 2) || "YO").toUpperCase();
  const studentHue = hueFromString(user?.id ?? user?.email ?? "student");
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState<Pending[]>([]);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const threadRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const reload = useCallback(async () => {
    if (!studentId) return;
    try {
      const rows = await fetchThread(studentId);
      setMessages(rows);
      // Clear the "new reply from Yves" state for this student.
      if (rows.some((m) => m.sender_role === "teacher" && !m.read_at)) {
        await markRead(studentId);
      }
    } catch (e) {
      console.error("Failed to load messages:", e);
      setError("Couldn't load your messages. Please refresh.");
    } finally {
      setLoading(false);
    }
  }, [studentId]);

  useEffect(() => {
    void reload();
    if (!studentId) return;
    const unsub = subscribeMessages(() => void reload(), studentId);
    return unsub;
  }, [studentId, reload]);

  useEffect(() => {
    threadRef.current?.scrollTo({ top: threadRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  function onFilesPicked(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    if (files.length) {
      setPending((p) => [...p, ...files.map((file) => ({ key: crypto.randomUUID(), file }))]);
    }
    e.target.value = ""; // allow picking the same file again
  }

  function removePending(key: string) {
    setPending((p) => p.filter((x) => x.key !== key));
  }

  async function send() {
    const body = draft.trim();
    if ((!body && pending.length === 0) || sending || !studentId) return;
    setSending(true);
    setError(null);
    try {
      await sendMessage({
        studentId,
        senderId: studentId,
        senderRole: "student",
        body,
        files: pending.map((p) => p.file),
      });
      setDraft("");
      setPending([]);
      await reload();
    } catch (e) {
      console.error("Failed to send message:", e);
      setError("Your message didn't send. Please try again.");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-background">
      <header className="border-b bg-card">
        <div className="container mx-auto flex items-center justify-between px-4 py-4">
          <Link to="/" className="flex items-center gap-2 text-lg font-semibold tracking-tight">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#1d3557] text-sm font-bold text-white">Y</span>
            French with Yves
          </Link>
          <div className="flex items-center gap-2 text-sm sm:gap-3">
            <Button asChild variant="ghost" size="sm">
              <Link to="/student">Dashboard</Link>
            </Button>
            <Button asChild variant="secondary" size="sm">
              <Link to="/student/messages">Messages</Link>
            </Button>
            <span className="hidden text-muted-foreground sm:inline">{user?.email}</span>
            <Button variant="ghost" size="sm" onClick={signOut}>
              <LogOut className="h-4 w-4" /> Sign out
            </Button>
          </div>
        </div>
      </header>

      {/* Same navy banner as the dashboard, with the student's own avatar */}
      <DashboardBanner
        title="Messages"
        subtitle="Your conversation with Yves."
        initials={studentInitials}
        hue={studentHue}
      />

      {/* Full-window chat — fills everything below the banner */}
      <main className="flex min-h-0 flex-1 flex-col bg-card">
        {/* Thread */}
        <div ref={threadRef} className="min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6">
          <div className="mx-auto flex w-full max-w-3xl flex-col gap-3.5">
            {loading ? (
              <div className="flex items-center justify-center gap-2 py-10 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" /> Loading your messages…
              </div>
            ) : messages.length === 0 ? (
              <div className="py-12 text-center text-sm text-muted-foreground">
                No messages yet. Say bonjour to Yves below 👋
              </div>
            ) : (
              messages.map((m) =>
                m.sender_role === "teacher" ? (
                  <div key={m.id} className="flex max-w-[85%] gap-2.5 sm:max-w-[70%]">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">Y</span>
                    <div>
                      <div className="rounded-[4px_14px_14px_14px] border bg-background px-3.5 py-2.5 text-[14.5px] leading-relaxed">
                        {m.body && <span className="whitespace-pre-wrap">{m.body}</span>}
                        {m.attachments.length > 0 && <AttachmentList items={m.attachments} tone="yves" />}
                      </div>
                      <div className="mt-1 text-[11px] text-muted-foreground">Yves · {formatTime(m.created_at)}</div>
                    </div>
                  </div>
                ) : (
                  <div key={m.id} className="max-w-[85%] self-end sm:max-w-[70%]">
                    <div className="rounded-[14px_4px_14px_14px] bg-primary px-3.5 py-2.5 text-[14.5px] leading-relaxed text-primary-foreground">
                      {m.body && <span className="whitespace-pre-wrap">{m.body}</span>}
                      {m.attachments.length > 0 && <AttachmentList items={m.attachments} tone="me" />}
                    </div>
                    <div className="mt-1 text-right text-[11px] text-muted-foreground">
                      You · {formatTime(m.created_at)}{m.read_at ? " · Read" : ""}
                    </div>
                  </div>
                ),
              )
            )}
          </div>
        </div>

        {/* About Yves — moved down from the top; email stays a fallback */}
        <div className="border-t bg-background/60 px-4 py-2.5 sm:px-6">
          <div className="mx-auto flex w-full max-w-3xl items-center gap-2 text-[13px] text-muted-foreground">
            <Mail className="h-4 w-4 shrink-0 text-primary" />
            <span>
              You're messaging <span className="font-medium text-foreground">Yves Trionnaire</span>, your teacher — he usually replies within an hour. Prefer email?{" "}
              <a className="font-medium text-primary hover:underline" href="mailto:yvestrionnaire@gmail.com">
                yvestrionnaire@gmail.com
              </a>
              .
            </span>
          </div>
        </div>

        {/* Composer */}
        <div className="bg-card px-4 py-3 sm:px-6">
          <div className="mx-auto w-full max-w-3xl">
            {error && <div className="mb-2 text-[12.5px] text-destructive">{error}</div>}
            {/* Pending attachments */}
            {pending.length > 0 && (
              <div className="mb-2 flex flex-wrap gap-2">
                {pending.map((p) => (
                  <span key={p.key} className="flex items-center gap-2 rounded-lg border bg-background py-1 pl-2.5 pr-1 text-[12.5px]">
                    <Paperclip className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                    <span className="max-w-[160px] truncate font-medium">{p.file.name}</span>
                    <span className="text-[11px] text-muted-foreground">{formatBytes(p.file.size)}</span>
                    <button
                      type="button"
                      onClick={() => removePending(p.key)}
                      aria-label={`Remove ${p.file.name}`}
                      className="flex h-5 w-5 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </span>
                ))}
              </div>
            )}
            <div className="flex items-end gap-2 rounded-xl border bg-background py-1.5 pl-3.5 pr-1.5">
              <label htmlFor="composer" className="sr-only">Write a message to Yves</label>
              <Textarea
                id="composer"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void send();
                  }
                }}
                placeholder="Write a message to Yves…"
                rows={1}
                className="min-h-[40px] flex-1 resize-none border-0 bg-transparent p-0 py-2 text-[14.5px] shadow-none focus-visible:ring-0"
              />
              <input ref={fileInputRef} type="file" multiple className="hidden" onChange={onFilesPicked} />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Attach a file"
                className="text-muted-foreground"
                onClick={() => fileInputRef.current?.click()}
              >
                <Paperclip className="h-5 w-5" />
              </Button>
              <Button type="button" onClick={() => void send()} disabled={sending} className="gap-2 font-bold">
                {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <>Send <Send className="h-4 w-4" /></>}
              </Button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
