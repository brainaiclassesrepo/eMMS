\set QUIET on
-- 1. First signup becomes admin
insert into auth.users (id, email) values ('11111111-1111-4111-8111-111111111111', 'coord@school.in');
select role = 'admin' as first_user_is_admin from public.profiles where email = 'coord@school.in';
-- 2. Uninvited signup is rejected
do $$ begin
  insert into auth.users (email) values ('stranger@x.com');
  raise exception 'FAIL: stranger allowed';
exception when others then
  if sqlerrm like 'FAIL%' then raise; end if;
  raise notice 'ok: stranger rejected';
end $$;
-- 3. Invited teacher joins with sections
insert into public.invites (school_id, email, section_ids) values ('00000000-0000-4000-8000-000000000001', 'teacher@school.in', array['00000000-0000-4000-8000-0000000006a0']::uuid[]);
insert into auth.users (id, email) values ('22222222-2222-4222-8222-222222222222', 'Teacher@School.in');
select role, (select count(*) from public.teacher_sections where teacher_id = p.id) as sections from public.profiles p where email = 'teacher@school.in';
-- 4. RLS as teacher
set role authenticated;
set request.jwt.claim.sub = '22222222-2222-4222-8222-222222222222';
select count(*) as students_visible from public.students;
select count(*) as invites_visible_to_teacher from public.invites;
do $$ begin
  update public.schools set name = 'Hacked';
  if exists (select 1 from public.schools where name = 'Hacked') then raise exception 'FAIL: teacher edited school'; end if;
  raise notice 'ok: teacher cannot edit school';
end $$;
do $$ begin
  begin update public.profiles set role = 'admin' where id = auth.uid(); exception when others then null; end;
  if public.is_admin() then raise exception 'FAIL: self promote'; end if;
  raise notice 'ok: teacher cannot self-promote';
end $$;
insert into public.materials (class_id, type, title, content) values ('00000000-0000-4000-8000-000000000006', 'worksheet', 'T', '{"questions":[{"q":"2+2","answer":"4"}]}');
select count(*) as questions_view from public.questions;
-- 5. anonymous sees nothing
reset role; set role anon;
do $$ begin perform count(*) from public.students; raise exception 'FAIL: anon read'; exception when insufficient_privilege then raise notice 'ok: anon blocked'; end $$;
reset role;
-- 6. Unrelated authenticated user (no profile) sees nothing
set role authenticated; set request.jwt.claim.sub = '33333333-3333-4333-8333-333333333333';
select count(*) as students_visible_to_outsider from public.students;
reset role;
select count(*) as marks, count(*) filter (where status='absent') as absent from public.marks;
