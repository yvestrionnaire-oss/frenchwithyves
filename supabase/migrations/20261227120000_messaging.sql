-- In-platform messaging between students and the teacher (Yves).
--
-- There is exactly one teacher, so a conversation is identified by the student:
-- every message carries the student_id of the thread it belongs to, plus the
-- sender (sender_id / sender_role) so the UI can tell which side wrote it.
-- read_at is set on the recipient's behalf by mark_messages_read(). Attachments
-- live in a private Storage bucket; message_attachments holds their metadata.
-- A student->teacher message drops a 'message_received' entry into the existing
-- teacher_notifications feed (same pattern as bookings/cancellations), and the
-- messages table is published for realtime so threads update live.

-- ============================================================= messages
create table public.messages (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references auth.users(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  sender_role public.app_role not null,
  body text not null default '' check (char_length(body) <= 5000),
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index messages_student_created_idx on public.messages (student_id, created_at);
create index messages_unread_idx on public.messages (student_id) where read_at is null;

alter table public.messages enable row level security;

-- A student sees only their own thread; the teacher sees every thread.
create policy "read own thread or teacher reads all" on public.messages
  for select to authenticated
  using (student_id = auth.uid() or public.has_role(auth.uid(), 'teacher'::public.app_role));

-- A student may only post into their own thread, as themselves.
create policy "student sends in own thread" on public.messages
  for insert to authenticated
  with check (
    sender_id = auth.uid()
    and sender_role = 'student'::public.app_role
    and student_id = auth.uid()
  );

-- The teacher may post into any thread, as themselves.
create policy "teacher sends in any thread" on public.messages
  for insert to authenticated
  with check (
    sender_id = auth.uid()
    and sender_role = 'teacher'::public.app_role
    and public.has_role(auth.uid(), 'teacher'::public.app_role)
  );

-- No direct UPDATE/DELETE: read receipts go through mark_messages_read() so
-- callers can never edit another person's message body.

grant select, insert on public.messages to authenticated;
grant all on public.messages to service_role;

-- ============================================= message_attachments
create table public.message_attachments (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null references public.messages(id) on delete cascade,
  storage_path text not null,
  file_name text not null check (char_length(file_name) <= 255),
  file_size bigint not null default 0,
  mime_type text,
  created_at timestamptz not null default now()
);
create index message_attachments_message_idx on public.message_attachments (message_id);

alter table public.message_attachments enable row level security;

-- Visible to anyone who can see the parent message.
create policy "read attachments of visible messages" on public.message_attachments
  for select to authenticated
  using (
    exists (
      select 1 from public.messages m
      where m.id = message_id
        and (m.student_id = auth.uid() or public.has_role(auth.uid(), 'teacher'::public.app_role))
    )
  );

-- Can only attach to your own just-sent message.
create policy "attach to own message" on public.message_attachments
  for insert to authenticated
  with check (
    exists (select 1 from public.messages m where m.id = message_id and m.sender_id = auth.uid())
  );

grant select, insert on public.message_attachments to authenticated;
grant all on public.message_attachments to service_role;

-- ================================================= read receipts RPC
-- Marks the *incoming* messages of a thread as read for the caller. A student
-- marks the teacher's messages in their own thread (the _student_id argument is
-- ignored for students — they can only ever read their own thread). The teacher
-- marks that student's messages in the given thread.
create or replace function public.mark_messages_read(_student_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  _uid uuid := auth.uid();
begin
  if _uid is null then raise exception 'Not authenticated' using errcode = 'P0001'; end if;

  if public.has_role(_uid, 'teacher'::public.app_role) then
    update public.messages
      set read_at = now()
      where student_id = _student_id
        and sender_role = 'student'::public.app_role
        and read_at is null;
  else
    update public.messages
      set read_at = now()
      where student_id = _uid
        and sender_role = 'teacher'::public.app_role
        and read_at is null;
  end if;
end $$;

revoke execute on function public.mark_messages_read(uuid) from anon, public;
grant execute on function public.mark_messages_read(uuid) to authenticated;

-- ============================================ teacher feed notification
create or replace function public.notify_on_message()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.sender_role = 'student'::public.app_role then
    insert into public.teacher_notifications (kind, student_id, payload)
    values (
      'message_received',
      new.student_id,
      jsonb_build_object('message_id', new.id, 'preview', left(new.body, 140))
    );
  end if;
  return new;
end $$;

drop trigger if exists messages_notify on public.messages;
create trigger messages_notify
  after insert on public.messages
  for each row execute function public.notify_on_message();

-- ================================================================ realtime
alter publication supabase_realtime add table public.messages;

-- ============================================================ storage bucket
insert into storage.buckets (id, name, public)
values ('message-attachments', 'message-attachments', false)
on conflict (id) do nothing;

-- Objects are stored under {student_id}/{message_id}/{filename}. A student may
-- read/write only under their own id (= their thread); the teacher, anywhere in
-- the bucket.
create policy "msg attachments read" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'message-attachments'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or public.has_role(auth.uid(), 'teacher'::public.app_role)
    )
  );

create policy "msg attachments insert" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'message-attachments'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or public.has_role(auth.uid(), 'teacher'::public.app_role)
    )
  );
