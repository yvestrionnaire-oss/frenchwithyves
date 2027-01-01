import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Paperclip, Search, Send, X, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { TeacherNav } from "@/components/TeacherNav";
import { DashboardBanner } from "@/components/DashboardBanner";
import { hueFromString, initialsFromName } from "@/components/LessonsView";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import {
  type Attachment,
  type Message,
  attachmentUrl,
  fetchAllMessages,
  formatBytes,
  markRead,
  sendMessage,
  subscribeMessages,
} from "@/lib/messaging";

// Teacher inbox, real Supabase backend. Every student's thread is loaded (the
// teacher can read all messages); conversations are grouped by student, newest
// activity first. Opening a thread clears its unread count; new messages arrive
// live. The inbox fills the whole window below the nav + banner.

type Pending = { key: string; file: File };
type Profile = { full_name: string | null; email: string | null };
type Conversation = {
  studentId: string;
  name: string;
  email: string;
  messages: Message[];
  last: Message;
  unread: number;
};

function formatTime(iso: string) {
  const d = new Date(iso);
  const time = d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  const sameDay = d.toDateString() === new Date().toDateString();
  return sameDay ? `Today · ${time}` : `${d.toLocaleDateString([], { month: "short", day: "numeric" })} · ${time}`;
}

function listTime(iso: string) {
  const d = new Date(iso);
  if (d.toDateString() === new Date().toDateString()) {
    return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  }
  return d.toLocaleDateString([], { month: "short", day: "numeric" });
}

function AttachmentList({ items, tone }: { items: Attachment[]; tone: "student" | "me" }) {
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
              : "border-border bg-background hover:bg-muted"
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

export default function TeacherMessages() {
  const { user } = useAuth();
  const teacherId = user?.id ?? "";
  const [allMessages, setAllMessages] = useState<Message[]>([]);
  const [profiles, setProfiles] = useState<Record<string, Profile>>({});
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState<Pending[]>([]);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const threadRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    try {
      const [msgs, profRes] = await Promise.all([
        fetchAllMessages(),
        supabase.from("profiles").select("id, full_name, email"),
      ]);
      const map: Record<string, Profile> = {};
      for (const p of profRes.data ?? []) map[p.id] = { full_name: p.full_name, email: p.email };
      setProfiles(map);
      setAllMessages(msgs);
    } catch (e) {
      console.error("Failed to load inbox:", e);
      setError("Couldn't load messages. Please refresh.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    const unsub = subscribeMessages(() => void load());
    return unsub;
  }, [load]);

  const conversations = useMemo<Conversation[]>(() => {
    const byStudent = new Map<string, Message[]>();
    for (const m of allMessages) {
      const arr = byStudent.get(m.student_id) ?? [];
      arr.push(m);
      byStudent.set(m.student_id, arr);
    }
    const list: Conversation[] = [];
    for (const [studentId, messages] of byStudent) {
      const prof = profiles[studentId];
      list.push({
        studentId,
        name: prof?.full_name?.trim() || prof?.email || "Student",
        email: prof?.email ?? "",
        messages,
        last: messages[messages.length - 1],
        unread: messages.filter((m) => m.sender_role === "student" && !m.read_at).length,
      });
    }
    return list.sort((a, b) => new Date(b.last.created_at).getTime() - new Date(a.last.created_at).getTime());
  }, [allMessages, profiles]);

  // Keep a valid selection: default to the first conversation, and recover if the
  // selected one disappears.
  useEffect(() => {
    if (conversations.length === 0) {
      if (selectedId !== null) setSelectedId(null);
      return;
    }
    if (!selectedId || !conversations.some((c) => c.studentId === selectedId)) {
      setSelectedId(conversations[0].studentId);
    }
  }, [conversations, selectedId]);

  const selected = conversations.find((c) => c.studentId === selectedId) ?? null;
  const filtered = useMemo(
    () =>
      conversations.filter((c) => {
        const q = query.trim().toLowerCase();
        return !q || c.name.toLowerCase().includes(q) || c.email.toLowerCase().includes(q);
      }),
    [conversations, query],
  );

  useEffect(() => {
    threadRef.current?.scrollTo({ top: threadRef.current.scrollHeight, behavior: "smooth" });
  }, [selectedId, selected?.messages.length]);

  // Mark the open thread's incoming (student) messages read whenever it has unread.
  useEffect(() => {
    if (selected && selected.unread > 0) {
      void markRead(selected.studentId).then(() => void load());
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, selected?.unread]);

  function openConversation(id: string) {
    setSelectedId(id);
    setDraft("");
    setPending([]);
  }

  function onFilesPicked(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    if (files.length) {
      setPending((p) => [...p, ...files.map((file) => ({ key: crypto.randomUUID(), file }))]);
    }
    e.target.value = "";
  }

  function removePending(key: string) {
    setPending((p) => p.filter((x) => x.key !== key));
  }

  async function send() {
    const body = draft.trim();
    if ((!body && pending.length === 0) || sending || !selected || !teacherId) return;
    setSending(true);
    setError(null);
    try {
      await sendMessage({
        studentId: selected.studentId,
        senderId: teacherId,
        senderRole: "teacher",
        body,
        files: pending.map((p) => p.file),
      });
      setDraft("");
      setPending([]);
      await load();
    } catch (e) {
      console.error("Failed to send reply:", e);
      setError("Your reply didn't send. Please try again.");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-background">
      <TeacherNav />
      <DashboardBanner title="Messages" subtitle="Your conversations with students." />

      {/* Full-window inbox — fills everything below the banner */}
      <main className="flex min-h-0 flex-1">
        {/* Conversation list */}
        <aside className="flex w-[300px] shrink-0 flex-col border-r bg-card sm:w-[340px]">
          <div className="border-b p-3">
            <div className="flex items-center gap-2 rounded-lg border bg-background px-3 py-2">
              <Search className="h-4 w-4 text-muted-foreground" />
              <label htmlFor="search" className="sr-only">Search students</label>
              <input
                id="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search students…"
                className="flex-1 border-0 bg-transparent text-[13.5px] outline-none placeholder:text-muted-foreground"
              />
            </div>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-2 py-2">
            {loading ? (
              <div className="flex items-center justify-center gap-2 py-10 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" /> Loading…
              </div>
            ) : conversations.length === 0 ? (
              <div className="px-3 py-10 text-center text-sm text-muted-foreground">
                No messages yet. When a student writes, their conversation shows up here.
              </div>
            ) : (
              <>
                {filtered.map((c) => {
                  const active = c.studentId === selectedId;
                  const preview = c.last.body || (c.last.attachments.length ? "📎 Attachment" : "");
                  const prefix = c.last.sender_role === "teacher" ? "You: " : "";
                  return (
                    <button
                      key={c.studentId}
                      type="button"
                      onClick={() => openConversation(c.studentId)}
                      className={`mb-0.5 flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left transition-colors ${active ? "bg-accent" : "hover:bg-muted"}`}
                    >
                      <span
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white"
                        style={{ backgroundColor: `hsl(${hueFromString(c.studentId)}, 55%, 48%)` }}
                      >
                        {initialsFromName(c.name)}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-baseline justify-between gap-2">
                          <span className={`truncate text-sm ${c.unread ? "font-bold" : "font-semibold"}`}>{c.name}</span>
                          <span className="shrink-0 text-[11px] text-muted-foreground">{listTime(c.last.created_at)}</span>
                        </span>
                        <span className={`mt-0.5 block truncate text-[12.5px] ${c.unread ? "font-semibold text-foreground" : "text-muted-foreground"}`}>
                          {prefix}{preview}
                        </span>
                      </span>
                      {c.unread > 0 && (
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary text-[11px] font-bold text-primary-foreground">{c.unread}</span>
                      )}
                    </button>
                  );
                })}
                {filtered.length === 0 && (
                  <div className="px-3 py-6 text-center text-sm text-muted-foreground">No students match “{query}”.</div>
                )}
              </>
            )}
          </div>
        </aside>

        {/* Open thread */}
        <section className="flex min-w-0 flex-1 flex-col bg-card">
          {selected ? (
            <>
              <div className="flex items-center gap-3 border-b px-5 py-3">
                <span
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white"
                  style={{ backgroundColor: `hsl(${hueFromString(selected.studentId)}, 55%, 48%)` }}
                >
                  {initialsFromName(selected.name)}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="font-bold">{selected.name}</div>
                  <div className="truncate text-[12.5px] text-muted-foreground">{selected.email}</div>
                </div>
                <Button asChild variant="outline" size="sm">
                  <Link to="/teacher/students">View student</Link>
                </Button>
              </div>

              <div ref={threadRef} className="min-h-0 flex-1 overflow-y-auto bg-background px-5 py-5">
                <div className="mx-auto flex w-full max-w-3xl flex-col gap-3.5">
                  {selected.messages.map((m) =>
                    m.sender_role === "student" ? (
                      <div key={m.id} className="max-w-[78%] self-start">
                        <div className="rounded-[4px_14px_14px_14px] border bg-card px-3.5 py-2.5 text-[14.5px] leading-relaxed">
                          {m.body && <span className="whitespace-pre-wrap">{m.body}</span>}
                          {m.attachments.length > 0 && <AttachmentList items={m.attachments} tone="student" />}
                        </div>
                        <div className="mt-1 text-[11px] text-muted-foreground">{selected.name.split(" ")[0]} · {formatTime(m.created_at)}</div>
                      </div>
                    ) : (
                      <div key={m.id} className="max-w-[78%] self-end">
                        <div className="rounded-[14px_4px_14px_14px] bg-primary px-3.5 py-2.5 text-[14.5px] leading-relaxed text-primary-foreground">
                          {m.body && <span className="whitespace-pre-wrap">{m.body}</span>}
                          {m.attachments.length > 0 && <AttachmentList items={m.attachments} tone="me" />}
                        </div>
                        <div className="mt-1 text-right text-[11px] text-muted-foreground">You · {formatTime(m.created_at)}</div>
                      </div>
                    ),
                  )}
                </div>
              </div>

              {/* Composer */}
              <div className="border-t bg-card px-5 py-3">
                <div className="mx-auto w-full max-w-3xl">
                  {error && <div className="mb-2 text-[12.5px] text-destructive">{error}</div>}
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
                    <label htmlFor="reply" className="sr-only">Reply to {selected.name}</label>
                    <Textarea
                      id="reply"
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && !e.shiftKey) {
                          e.preventDefault();
                          void send();
                        }
                      }}
                      placeholder={`Reply to ${selected.name.split(" ")[0]}…`}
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
            </>
          ) : (
            <div className="flex flex-1 items-center justify-center p-8 text-center text-sm text-muted-foreground">
              {loading ? "Loading…" : "No conversation selected."}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
