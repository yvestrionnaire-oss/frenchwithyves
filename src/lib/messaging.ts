import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

// Data layer for in-platform messaging. One conversation per student; every
// message carries the thread's student_id plus who sent it. Attachments live in
// the private "message-attachments" Storage bucket, keyed by student/message.

export type SenderRole = "student" | "teacher";

export type Attachment = {
  id: string;
  message_id: string;
  storage_path: string;
  file_name: string;
  file_size: number;
  mime_type: string | null;
};

export type Message = {
  id: string;
  student_id: string;
  sender_id: string;
  sender_role: SenderRole;
  body: string;
  created_at: string;
  read_at: string | null;
  attachments: Attachment[];
};

const BUCKET = "message-attachments";

export function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

type RawMessage = Omit<Message, "attachments"> & { message_attachments: Attachment[] | null };

function normalize(rows: RawMessage[]): Message[] {
  return rows.map(({ message_attachments, ...m }) => ({
    ...m,
    attachments: message_attachments ?? [],
  }));
}

/** Every message in a thread (student_id), oldest first, with attachments. */
export async function fetchThread(studentId: string): Promise<Message[]> {
  const { data, error } = await supabase
    .from("messages")
    .select("*, message_attachments(*)")
    .eq("student_id", studentId)
    .order("created_at", { ascending: true });
  if (error) throw error;
  return normalize((data ?? []) as RawMessage[]);
}

/** Every message across all threads (teacher only), oldest first. */
export async function fetchAllMessages(): Promise<Message[]> {
  const { data, error } = await supabase
    .from("messages")
    .select("*, message_attachments(*)")
    .order("created_at", { ascending: true });
  if (error) throw error;
  return normalize((data ?? []) as RawMessage[]);
}

/**
 * Insert a message, then upload any files and record them. Files are stored at
 * {studentId}/{messageId}/{uuid-filename} so Storage RLS can gate them by the
 * leading student_id folder.
 */
export async function sendMessage(opts: {
  studentId: string;
  senderId: string;
  senderRole: SenderRole;
  body: string;
  files: File[];
}): Promise<void> {
  const { studentId, senderId, senderRole, body, files } = opts;

  const { data: msg, error } = await supabase
    .from("messages")
    .insert({ student_id: studentId, sender_id: senderId, sender_role: senderRole, body })
    .select("id")
    .single();
  if (error) throw error;

  if (files.length) {
    const rows: Omit<Attachment, "id">[] = [];
    for (const file of files) {
      const safe = file.name.replace(/[^\w.\-]+/g, "_").slice(-120);
      const path = `${studentId}/${msg.id}/${crypto.randomUUID()}-${safe}`;
      const { error: upErr } = await supabase.storage
        .from(BUCKET)
        .upload(path, file, { contentType: file.type || undefined, upsert: false });
      if (upErr) throw upErr;
      rows.push({
        message_id: msg.id,
        storage_path: path,
        file_name: file.name,
        file_size: file.size,
        mime_type: file.type || null,
      });
    }
    const { error: aErr } = await supabase.from("message_attachments").insert(rows);
    if (aErr) throw aErr;
  }
}

/** Mark the caller's incoming messages in this thread as read. */
export async function markRead(studentId: string): Promise<void> {
  const { error } = await supabase.rpc("mark_messages_read", { _student_id: studentId });
  if (error) throw error;
}

/** Short-lived signed URL to download/open an attachment. */
export async function attachmentUrl(storagePath: string): Promise<string> {
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(storagePath, 300);
  if (error) throw error;
  return data.signedUrl;
}

/**
 * Subscribe to INSERTs on the messages table. Pass a studentId to watch one
 * thread, or omit it (teacher) to watch every thread. Returns an unsubscribe fn.
 */
export function subscribeMessages(onInsert: () => void, studentId?: string): () => void {
  const channel = supabase
    .channel(`messages-${studentId ?? "all"}-${crypto.randomUUID()}`)
    .on(
      "postgres_changes",
      {
        event: "INSERT",
        schema: "public",
        table: "messages",
        ...(studentId ? { filter: `student_id=eq.${studentId}` } : {}),
      },
      () => onInsert(),
    )
    .subscribe();
  return () => {
    void supabase.removeChannel(channel);
  };
}

/**
 * Live count of unread INCOMING messages for the current role, for a nav badge.
 * Teacher: unread messages sent by students across all threads. Student: unread
 * messages sent by the teacher in their own thread (RLS scopes the query). Updates
 * in realtime as messages arrive or are marked read. Returns 0 until role is known.
 */
export function useUnreadCount(role: SenderRole | null | undefined): number {
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (!role) {
      setCount(0);
      return;
    }
    const fromRole: SenderRole = role === "teacher" ? "student" : "teacher";
    let active = true;
    const load = async () => {
      const { count: c } = await supabase
        .from("messages")
        .select("id", { count: "exact", head: true })
        .eq("sender_role", fromRole)
        .is("read_at", null);
      if (active) setCount(c ?? 0);
    };
    void load();
    const channel = supabase
      .channel(`unread-${role}-${crypto.randomUUID()}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "messages" }, () => void load())
      .subscribe();
    return () => {
      active = false;
      void supabase.removeChannel(channel);
    };
  }, [role]);
  return count;
}
