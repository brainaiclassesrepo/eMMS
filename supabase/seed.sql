-- EMMS seed: Manav Mangal School, Class 6 (6A, 6B), subjects, 15 dummy students,
-- sample tests with marks, and a week of attendance. Safe to run once on a fresh DB.

insert into public.schools (id, name, board, academic_year)
values ('00000000-0000-4000-8000-000000000001', 'Manav Mangal School', 'CBSE / NCERT', '2026-27')
on conflict (id) do nothing;

insert into public.classes (id, school_id, name, grade)
values ('00000000-0000-4000-8000-000000000006', '00000000-0000-4000-8000-000000000001', 'Class 6', 6)
on conflict do nothing;

insert into public.sections (id, class_id, name) values
  ('00000000-0000-4000-8000-0000000006a0', '00000000-0000-4000-8000-000000000006', '6A'),
  ('00000000-0000-4000-8000-0000000006b0', '00000000-0000-4000-8000-000000000006', '6B')
on conflict do nothing;

insert into public.subjects (id, class_id, name, name_hi, code, color, sort_order) values
  ('00000000-0000-4000-8000-00000000a001', '00000000-0000-4000-8000-000000000006', 'Mathematics', 'गणित', 'maths', 'maths', 1),
  ('00000000-0000-4000-8000-00000000a002', '00000000-0000-4000-8000-000000000006', 'Science', 'विज्ञान', 'science', 'science', 2),
  ('00000000-0000-4000-8000-00000000a003', '00000000-0000-4000-8000-000000000006', 'English', 'अंग्रेज़ी', 'english', 'english', 3),
  ('00000000-0000-4000-8000-00000000a004', '00000000-0000-4000-8000-000000000006', 'Hindi', 'हिंदी', 'hindi', 'hindi', 4),
  ('00000000-0000-4000-8000-00000000a005', '00000000-0000-4000-8000-000000000006', 'Social Science', 'सामाजिक विज्ञान', 'social_science', 'ss', 5),
  ('00000000-0000-4000-8000-00000000a006', '00000000-0000-4000-8000-000000000006', 'Sanskrit', 'संस्कृत', 'sanskrit', 'sanskrit', 6)
on conflict do nothing;

insert into public.students (section_id, roll_no, name, parent_name, parent_whatsapp) values
  ('00000000-0000-4000-8000-0000000006a0', 1, 'Aarav Sharma', 'Rakesh Sharma', '+919800000001'),
  ('00000000-0000-4000-8000-0000000006a0', 2, 'Ananya Verma', 'Sunita Verma', '+919800000002'),
  ('00000000-0000-4000-8000-0000000006a0', 3, 'Ishaan Gupta', 'Manoj Gupta', '+919800000003'),
  ('00000000-0000-4000-8000-0000000006a0', 4, 'Diya Singh', 'Harpreet Singh', '+919800000004'),
  ('00000000-0000-4000-8000-0000000006a0', 5, 'Kabir Mehta', 'Neha Mehta', '+919800000005'),
  ('00000000-0000-4000-8000-0000000006a0', 6, 'Saanvi Iyer', 'Lakshmi Iyer', '+919800000006'),
  ('00000000-0000-4000-8000-0000000006a0', 7, 'Vivaan Reddy', 'Srinivas Reddy', '+919800000007'),
  ('00000000-0000-4000-8000-0000000006a0', 8, 'Myra Kapoor', 'Ritu Kapoor', '+919800000008'),
  ('00000000-0000-4000-8000-0000000006b0', 1, 'Arjun Patel', 'Kiran Patel', '+919800000009'),
  ('00000000-0000-4000-8000-0000000006b0', 2, 'Kiara Joshi', 'Deepak Joshi', '+919800000010'),
  ('00000000-0000-4000-8000-0000000006b0', 3, 'Reyansh Yadav', 'Suresh Yadav', '+919800000011'),
  ('00000000-0000-4000-8000-0000000006b0', 4, 'Aadhya Nair', 'Priya Nair', '+919800000012'),
  ('00000000-0000-4000-8000-0000000006b0', 5, 'Vihaan Chauhan', 'Anil Chauhan', '+919800000013'),
  ('00000000-0000-4000-8000-0000000006b0', 6, 'Pari Malhotra', 'Pooja Malhotra', '+919800000014'),
  ('00000000-0000-4000-8000-0000000006b0', 7, 'Advik Banerjee', 'Sourav Banerjee', '+919800000015')
on conflict do nothing;

insert into public.assessments (id, class_id, subject_id, name, type, date, max_marks, section_ids) values
  ('00000000-0000-4000-8000-00000000b001', '00000000-0000-4000-8000-000000000006', '00000000-0000-4000-8000-00000000a001',
   'Maths Unit Test 1', 'unit_test', current_date - 21, 20,
   array['00000000-0000-4000-8000-0000000006a0', '00000000-0000-4000-8000-0000000006b0']::uuid[]),
  ('00000000-0000-4000-8000-00000000b002', '00000000-0000-4000-8000-000000000006', '00000000-0000-4000-8000-00000000a002',
   'Science Class Test', 'class_test', current_date - 14, 25,
   array['00000000-0000-4000-8000-0000000006a0', '00000000-0000-4000-8000-0000000006b0']::uuid[]),
  ('00000000-0000-4000-8000-00000000b003', '00000000-0000-4000-8000-000000000006', '00000000-0000-4000-8000-00000000a001',
   'Maths Class Test 2', 'class_test', current_date - 7, 20,
   array['00000000-0000-4000-8000-0000000006a0', '00000000-0000-4000-8000-0000000006b0']::uuid[]),
  ('00000000-0000-4000-8000-00000000b004', '00000000-0000-4000-8000-000000000006', '00000000-0000-4000-8000-00000000a003',
   'English Reading Test', 'class_test', current_date - 3, 20,
   array['00000000-0000-4000-8000-0000000006a0', '00000000-0000-4000-8000-0000000006b0']::uuid[])
on conflict do nothing;

-- Deterministic pseudo-random marks; one absentee and two low scorers to exercise "needs attention".
insert into public.marks (assessment_id, student_id, score, status)
select a.id, s.id,
  case
    when s.name = 'Reyansh Yadav' and a.name = 'Science Class Test' then null
    when s.name in ('Vihaan Chauhan', 'Ishaan Gupta') then round(a.max_marks * (0.22 + ((s.roll_no * 7 + length(a.name)) % 10) / 100.0))
    else round(a.max_marks * (0.55 + ((s.roll_no * 13 + length(a.name) * 3) % 40) / 100.0))
  end,
  case when s.name = 'Reyansh Yadav' and a.name = 'Science Class Test' then 'absent' else 'present' end
from public.assessments a
cross join public.students s
where a.class_id = '00000000-0000-4000-8000-000000000006'
on conflict do nothing;

-- Attendance for the last 5 weekdays.
insert into public.attendance (student_id, date, status)
select s.id, d::date,
  case when (s.roll_no + extract(day from d)::int) % 11 = 0 then 'absent' else 'present' end
from public.students s
cross join generate_series(current_date - 7, current_date - 1, interval '1 day') d
where extract(isodow from d) < 6
on conflict do nothing;

update public.schools set setup_complete = false where id = '00000000-0000-4000-8000-000000000001';
