-- Library extras: uploads linked to a textbook chapter, update checks.
alter table public.books add column if not exists linked_chapter_id uuid references public.chapters(id) on delete set null;
alter table public.books add column if not exists update_available boolean not null default false;
alter table public.books add column if not exists last_checked_at timestamptz;
alter table public.books add column if not exists medium text;
create index if not exists books_class_idx on public.books (class_id, subject_id);
create index if not exists chapters_book_idx on public.chapters (book_id, number);
