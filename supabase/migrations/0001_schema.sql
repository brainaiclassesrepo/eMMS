-- EMMS – E Manav Mangal School
-- Core schema, RLS and helper functions.

create extension if not exists vector;
create extension if not exists pgcrypto;

-- ───────────────────────── School structure ─────────────────────────

create table public.schools (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'Manav Mangal School',
  board text not null default 'CBSE / NCERT',
  academic_year text not null default '2026-27',
  logo_url text,
  website text,
  setup_complete boolean not null default false,
  settings jsonb not null default jsonb_build_object(
    'ai_monthly_limit', 300,
    'attention_threshold', 40,
    'whatsapp_phone_number_id', null,
    'whatsapp_enabled', false
  ),
  created_at timestamptz not null default now()
);

create table public.classes (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  name text not null,
  grade int not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (school_id, grade)
);

create table public.sections (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now(),
  unique (class_id, name)
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  school_id uuid not null references public.schools(id) on delete cascade,
  email text not null,
  full_name text,
  role text not null default 'teacher' check (role in ('admin', 'teacher')),
  language text not null default 'en' check (language in ('en', 'hi')),
  created_at timestamptz not null default now()
);

create table public.invites (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  email text not null,
  role text not null default 'teacher' check (role in ('admin', 'teacher')),
  full_name text,
  section_ids uuid[] not null default '{}',
  invited_by uuid references public.profiles(id) on delete set null,
  accepted_at timestamptz,
  created_at timestamptz not null default now(),
  unique (school_id, email)
);

create table public.teacher_sections (
  teacher_id uuid not null references public.profiles(id) on delete cascade,
  section_id uuid not null references public.sections(id) on delete cascade,
  subject_id uuid,
  primary key (teacher_id, section_id)
);

create table public.subjects (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  name text not null,
  name_hi text,
  code text not null,
  color text not null default 'blue',
  sort_order int not null default 0,
  unique (class_id, code)
);

alter table public.teacher_sections
  add constraint teacher_sections_subject_fk foreign key (subject_id) references public.subjects(id) on delete set null;

-- ───────────────────────── Knowledge base ─────────────────────────

create table public.books (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete set null,
  title text not null,
  source_type text not null check (source_type in ('fetched', 'uploaded')),
  kind text not null default 'textbook' check (kind in ('textbook', 'reference', 'notes', 'sample_paper', 'other')),
  source_url text,
  ncert_code text,
  cover_url text,
  edition text,
  file_hash text,
  storage_path text,
  downloaded_at timestamptz,
  status text not null default 'pending'
    check (status in ('pending', 'downloading', 'extracting', 'splitting', 'indexing', 'ready', 'error', 'not_available')),
  progress int not null default 0,
  status_detail text,
  chapter_count int not null default 0,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.chapters (
  id uuid primary key default gen_random_uuid(),
  book_id uuid not null references public.books(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete set null,
  number int not null,
  title text not null,
  page_start int,
  page_end int,
  page_count int,
  source_url text,
  storage_path text,
  file_hash text,
  text_content text,
  status text not null default 'pending'
    check (status in ('pending', 'downloading', 'extracting', 'indexing', 'ready', 'error')),
  status_detail text,
  created_at timestamptz not null default now(),
  unique (book_id, number)
);

create table public.topics (
  id uuid primary key default gen_random_uuid(),
  chapter_id uuid not null references public.chapters(id) on delete cascade,
  title text not null,
  sort_order int not null default 0
);

create table public.chunks (
  id bigserial primary key,
  chapter_id uuid not null references public.chapters(id) on delete cascade,
  book_id uuid not null references public.books(id) on delete cascade,
  topic_id uuid references public.topics(id) on delete set null,
  seq int not null,
  page int,
  content text not null,
  embedding vector(768),
  created_at timestamptz not null default now()
);

create index chunks_chapter_idx on public.chunks (chapter_id, seq);
create index chunks_embedding_idx on public.chunks using hnsw (embedding vector_cosine_ops);

-- ───────────────────────── Materials (generators) ─────────────────────────
-- One table for every generated output (worksheet, exam, cheat sheet, explainer).
-- The structured JSON (questions with short answer + explanation steps, blueprint, etc.)
-- lives in `content`; every save keeps a row in material_versions.

create table public.materials (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  type text not null check (type in ('worksheet', 'exam', 'cheat_sheet', 'explainer', 'remedial')),
  title text not null,
  subject_id uuid references public.subjects(id) on delete set null,
  chapter_ids uuid[] not null default '{}',
  section_ids uuid[] not null default '{}',
  language text not null default 'en' check (language in ('en', 'hi', 'bilingual')),
  difficulty text not null default 'mixed' check (difficulty in ('easy', 'medium', 'hard', 'mixed')),
  options jsonb not null default '{}',
  content jsonb not null default '{}',
  version int not null default 1,
  status text not null default 'draft' check (status in ('draft', 'final')),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index materials_type_idx on public.materials (type, created_at desc);
create index materials_subject_idx on public.materials (subject_id);

create table public.material_versions (
  id uuid primary key default gen_random_uuid(),
  material_id uuid not null references public.materials(id) on delete cascade,
  version int not null,
  title text not null,
  content jsonb not null,
  note text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (material_id, version)
);

-- Friendly views matching the spec's data model names.
create view public.worksheets with (security_invoker = true) as
  select * from public.materials where type in ('worksheet', 'remedial');
create view public.exams with (security_invoker = true) as
  select *, content -> 'blueprint' as blueprint from public.materials where type = 'exam';
create view public.cheat_sheets with (security_invoker = true) as
  select * from public.materials where type = 'cheat_sheet';
create view public.explainers with (security_invoker = true) as
  select * from public.materials where type = 'explainer';
create view public.questions with (security_invoker = true) as
  select m.id as material_id, m.type, q.ordinality as position, q.value as question,
         q.value ->> 'answer' as short_answer, q.value -> 'explanation_steps' as explanation_steps
  from public.materials m,
       lateral jsonb_array_elements(coalesce(m.content -> 'questions', '[]'::jsonb)) with ordinality q
  where m.type in ('worksheet', 'exam', 'remedial');

-- ───────────────────────── Students, marks, attendance ─────────────────────────

create table public.students (
  id uuid primary key default gen_random_uuid(),
  section_id uuid not null references public.sections(id) on delete cascade,
  roll_no int not null,
  name text not null,
  parent_name text,
  parent_whatsapp text,
  notes text,
  created_at timestamptz not null default now(),
  unique (section_id, roll_no)
);

create table public.assessments (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete set null,
  material_id uuid references public.materials(id) on delete set null,
  name text not null,
  type text not null default 'class_test'
    check (type in ('class_test', 'unit_test', 'periodic_test', 'half_yearly', 'annual', 'worksheet', 'other')),
  date date not null default current_date,
  max_marks numeric not null check (max_marks > 0),
  section_ids uuid[] not null default '{}',
  -- [{ chapter_id, weight }] weights sum to 100; links marks to chapters.
  chapter_weights jsonb not null default '[]',
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.marks (
  assessment_id uuid not null references public.assessments(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  score numeric,
  status text not null default 'present' check (status in ('present', 'absent', 'not_submitted')),
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (assessment_id, student_id)
);

create table public.attendance (
  student_id uuid not null references public.students(id) on delete cascade,
  date date not null,
  status text not null check (status in ('present', 'absent', 'late')),
  marked_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (student_id, date)
);

-- ───────────────────────── Messages, planner, AI usage ─────────────────────────

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  template text not null default 'free_text',
  language text not null default 'en',
  body text not null,
  channel text not null default 'share' check (channel in ('share', 'cloud_api')),
  section_ids uuid[] not null default '{}',
  student_ids uuid[] not null default '{}',
  material_id uuid references public.materials(id) on delete set null,
  status text not null default 'shared'
    check (status in ('draft', 'scheduled', 'shared', 'sent', 'delivered', 'read', 'failed')),
  delivery jsonb not null default '[]',
  scheduled_at timestamptz,
  sent_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.lesson_plans (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  section_id uuid references public.sections(id) on delete cascade,
  date date not null,
  subject_id uuid references public.subjects(id) on delete set null,
  chapter_id uuid references public.chapters(id) on delete set null,
  topic text,
  notes text,
  material_ids uuid[] not null default '{}',
  done boolean not null default false,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create index lesson_plans_date_idx on public.lesson_plans (date);

create table public.ai_usage (
  id bigserial primary key,
  school_id uuid not null references public.schools(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete set null,
  feature text not null,
  model text,
  input_tokens int not null default 0,
  output_tokens int not null default 0,
  created_at timestamptz not null default now()
);

create index ai_usage_month_idx on public.ai_usage (school_id, created_at);

-- ───────────────────────── Helper functions ─────────────────────────

create or replace function public.my_school_id() returns uuid
language sql stable security definer set search_path = public as $$
  select school_id from public.profiles where id = auth.uid()
$$;

create or replace function public.is_member() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid())
$$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
$$;

create or replace function public.class_in_my_school(cid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.classes c join public.profiles p on p.school_id = c.school_id
    where c.id = cid and p.id = auth.uid()
  )
$$;

-- New auth user → profile. Only invited emails may join, except the very first
-- user, who becomes the admin (class coordinator) of the seeded school.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  inv public.invites%rowtype;
  sid uuid;
begin
  if not exists (select 1 from public.profiles) then
    select id into sid from public.schools order by created_at limit 1;
    if sid is null then
      insert into public.schools default values returning id into sid;
    end if;
    insert into public.profiles (id, school_id, email, full_name, role)
    values (new.id, sid, lower(new.email), coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)), 'admin');
    return new;
  end if;

  select * into inv from public.invites where lower(email) = lower(new.email) limit 1;
  if inv.id is null then
    raise exception 'EMMS: % has not been invited. Ask the class coordinator for an invite.', new.email;
  end if;

  insert into public.profiles (id, school_id, email, full_name, role)
  values (new.id, inv.school_id, lower(new.email),
          coalesce(inv.full_name, new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)), inv.role);

  insert into public.teacher_sections (teacher_id, section_id)
  select new.id, unnest(inv.section_ids) on conflict do nothing;

  update public.invites set accepted_at = now() where id = inv.id;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Semantic search over chapter chunks.
create or replace function public.match_chunks(
  query_embedding vector(768),
  chapter_filter uuid[],
  match_count int default 12
) returns table (id bigint, chapter_id uuid, seq int, page int, content text, similarity float)
language sql stable as $$
  select c.id, c.chapter_id, c.seq, c.page, c.content, 1 - (c.embedding <=> query_embedding) as similarity
  from public.chunks c
  where c.chapter_id = any(chapter_filter) and c.embedding is not null
  order by c.embedding <=> query_embedding
  limit match_count
$$;

-- AI usage this calendar month for the caller's school.
create or replace function public.ai_usage_this_month() returns int
language sql stable security definer set search_path = public as $$
  select count(*)::int from public.ai_usage
  where school_id = public.my_school_id() and created_at >= date_trunc('month', now())
$$;

create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end; $$;

create trigger books_touch before update on public.books for each row execute function public.touch_updated_at();
create trigger materials_touch before update on public.materials for each row execute function public.touch_updated_at();

-- ───────────────────────── Row Level Security ─────────────────────────

alter table public.schools enable row level security;
alter table public.classes enable row level security;
alter table public.sections enable row level security;
alter table public.profiles enable row level security;
alter table public.invites enable row level security;
alter table public.teacher_sections enable row level security;
alter table public.subjects enable row level security;
alter table public.books enable row level security;
alter table public.chapters enable row level security;
alter table public.topics enable row level security;
alter table public.chunks enable row level security;
alter table public.materials enable row level security;
alter table public.material_versions enable row level security;
alter table public.students enable row level security;
alter table public.assessments enable row level security;
alter table public.marks enable row level security;
alter table public.attendance enable row level security;
alter table public.messages enable row level security;
alter table public.lesson_plans enable row level security;
alter table public.ai_usage enable row level security;

-- schools
create policy schools_read on public.schools for select to authenticated using (id = public.my_school_id());
create policy schools_admin_update on public.schools for update to authenticated
  using (id = public.my_school_id() and public.is_admin()) with check (id = public.my_school_id());

-- classes / sections / subjects: members read, admin writes
create policy classes_read on public.classes for select to authenticated using (school_id = public.my_school_id());
create policy classes_admin on public.classes for all to authenticated
  using (school_id = public.my_school_id() and public.is_admin()) with check (school_id = public.my_school_id() and public.is_admin());

create policy sections_read on public.sections for select to authenticated using (public.class_in_my_school(class_id));
create policy sections_admin on public.sections for all to authenticated
  using (public.class_in_my_school(class_id) and public.is_admin()) with check (public.class_in_my_school(class_id) and public.is_admin());

create policy subjects_read on public.subjects for select to authenticated using (public.class_in_my_school(class_id));
create policy subjects_admin on public.subjects for all to authenticated
  using (public.class_in_my_school(class_id) and public.is_admin()) with check (public.class_in_my_school(class_id) and public.is_admin());

-- profiles: members see colleagues; you edit yourself; admin edits anyone in school
create policy profiles_read on public.profiles for select to authenticated using (school_id = public.my_school_id());
create policy profiles_self_update on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- Only an admin may change anyone's role or school (blocks self-promotion).
create or replace function public.guard_profile_update() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (new.role is distinct from old.role or new.school_id is distinct from old.school_id)
     and auth.uid() is not null and not public.is_admin() then
    raise exception 'EMMS: only the admin can change roles';
  end if;
  return new;
end; $$;
create trigger profiles_guard before update on public.profiles for each row execute function public.guard_profile_update();
create policy profiles_admin on public.profiles for all to authenticated
  using (school_id = public.my_school_id() and public.is_admin()) with check (school_id = public.my_school_id());

-- invites: admin only
create policy invites_admin on public.invites for all to authenticated
  using (school_id = public.my_school_id() and public.is_admin()) with check (school_id = public.my_school_id() and public.is_admin());

create policy teacher_sections_read on public.teacher_sections for select to authenticated using (public.is_member());
create policy teacher_sections_admin on public.teacher_sections for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- class-scoped tables: any member of the school can read and write
create policy books_rw on public.books for all to authenticated
  using (public.class_in_my_school(class_id)) with check (public.class_in_my_school(class_id));
create policy chapters_rw on public.chapters for all to authenticated
  using (exists (select 1 from public.books b where b.id = book_id and public.class_in_my_school(b.class_id)))
  with check (exists (select 1 from public.books b where b.id = book_id and public.class_in_my_school(b.class_id)));
create policy topics_rw on public.topics for all to authenticated
  using (exists (select 1 from public.chapters c join public.books b on b.id = c.book_id where c.id = chapter_id and public.class_in_my_school(b.class_id)))
  with check (exists (select 1 from public.chapters c join public.books b on b.id = c.book_id where c.id = chapter_id and public.class_in_my_school(b.class_id)));
create policy chunks_rw on public.chunks for all to authenticated
  using (exists (select 1 from public.books b where b.id = book_id and public.class_in_my_school(b.class_id)))
  with check (exists (select 1 from public.books b where b.id = book_id and public.class_in_my_school(b.class_id)));

create policy materials_rw on public.materials for all to authenticated
  using (public.class_in_my_school(class_id)) with check (public.class_in_my_school(class_id));
create policy material_versions_rw on public.material_versions for all to authenticated
  using (exists (select 1 from public.materials m where m.id = material_id and public.class_in_my_school(m.class_id)))
  with check (exists (select 1 from public.materials m where m.id = material_id and public.class_in_my_school(m.class_id)));

create policy students_rw on public.students for all to authenticated
  using (exists (select 1 from public.sections s where s.id = section_id and public.class_in_my_school(s.class_id)))
  with check (exists (select 1 from public.sections s where s.id = section_id and public.class_in_my_school(s.class_id)));

create policy assessments_rw on public.assessments for all to authenticated
  using (public.class_in_my_school(class_id)) with check (public.class_in_my_school(class_id));
create policy marks_rw on public.marks for all to authenticated
  using (exists (select 1 from public.assessments a where a.id = assessment_id and public.class_in_my_school(a.class_id)))
  with check (exists (select 1 from public.assessments a where a.id = assessment_id and public.class_in_my_school(a.class_id)));
create policy attendance_rw on public.attendance for all to authenticated
  using (exists (select 1 from public.students st join public.sections s on s.id = st.section_id where st.id = student_id and public.class_in_my_school(s.class_id)))
  with check (exists (select 1 from public.students st join public.sections s on s.id = st.section_id where st.id = student_id and public.class_in_my_school(s.class_id)));

create policy messages_rw on public.messages for all to authenticated
  using (public.class_in_my_school(class_id)) with check (public.class_in_my_school(class_id));
create policy lesson_plans_rw on public.lesson_plans for all to authenticated
  using (public.class_in_my_school(class_id)) with check (public.class_in_my_school(class_id));

create policy ai_usage_read on public.ai_usage for select to authenticated using (school_id = public.my_school_id());
create policy ai_usage_insert on public.ai_usage for insert to authenticated
  with check (school_id = public.my_school_id() and user_id = auth.uid());

-- ───────────────────────── Storage ─────────────────────────
-- Private buckets: books (PDFs) and exports (generated PDFs/PNGs). Members only.

insert into storage.buckets (id, name, public) values ('books', 'books', false) on conflict do nothing;
insert into storage.buckets (id, name, public) values ('exports', 'exports', false) on conflict do nothing;
insert into storage.buckets (id, name, public) values ('branding', 'branding', true) on conflict do nothing;

create policy storage_members_read on storage.objects for select to authenticated
  using (bucket_id in ('books', 'exports', 'branding') and public.is_member());
create policy storage_members_write on storage.objects for insert to authenticated
  with check (bucket_id in ('books', 'exports', 'branding') and public.is_member());
create policy storage_members_update on storage.objects for update to authenticated
  using (bucket_id in ('books', 'exports', 'branding') and public.is_member());
create policy storage_members_delete on storage.objects for delete to authenticated
  using (bucket_id in ('books', 'exports', 'branding') and public.is_member());
