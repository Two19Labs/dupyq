-- Paperwise seed: SSCBS, its three programmes, three BMS courses, 12 exam papers,
-- and one fully tagged paper (Fundamentals of Management, Nov-Dec 2025).
-- Units for FOM are from the official DU UGCF BMS Sem 1 syllabus (DSC-1).
-- Units for IBA and Macroeconomics are not entered yet: add them in /admin.

insert into public.colleges (id, slug, name, short_name, is_live) values
  ('00000000-0000-4000-a000-000000000001', 'sscbs', 'Shaheed Sukhdev College of Business Studies', 'SSCBS', true),
  ('00000000-0000-4000-a000-000000000002', 'srcc',  'Shri Ram College of Commerce', 'SRCC', true)
on conflict (slug) do nothing;

insert into public.programmes (id, slug, name, short_name) values
  ('00000000-0000-4000-b000-000000000001', 'bms',      'Bachelor of Management Studies', 'BMS'),
  ('00000000-0000-4000-b000-000000000002', 'bba-fia',  'Bachelor of Business Administration (Financial Investment Analysis)', 'BBA (FIA)'),
  ('00000000-0000-4000-b000-000000000003', 'bsc-cs',   'B.Sc. (Hons) Computer Science', 'B.Sc. CS'),
  ('00000000-0000-4000-b000-000000000004', 'bcom-hons', 'B.Com (Hons)', 'B.Com (H)'),
  ('00000000-0000-4000-b000-000000000005', 'ba-economics-hons', 'B.A. (Hons) Economics', 'BA Eco (H)')
on conflict (slug) do nothing;

insert into public.college_programmes (college_id, programme_id) values
  ('00000000-0000-4000-a000-000000000001', '00000000-0000-4000-b000-000000000001'),
  ('00000000-0000-4000-a000-000000000001', '00000000-0000-4000-b000-000000000002'),
  ('00000000-0000-4000-a000-000000000001', '00000000-0000-4000-b000-000000000003'),
  ('00000000-0000-4000-a000-000000000002', '00000000-0000-4000-b000-000000000004'),
  ('00000000-0000-4000-a000-000000000002', '00000000-0000-4000-b000-000000000005')
on conflict do nothing;

insert into public.courses (id, slug, code, name, category, semester, syllabus_url) values
  ('00000000-0000-4000-c000-000000000001', 'bms-fundamentals-of-management', '2922061101', 'Fundamentals of Management', 'DSC', 1,
   'https://academicaffairs.du.ac.in/syllabus/ug/Bachelor%20of%20Management%20Studies/DSC/SEM%201.pdf'),
  ('00000000-0000-4000-c000-000000000002', 'bms-introduction-to-business-analytics', '2922062301', 'Introduction to Business Analytics', 'DSC', 3, null),
  ('00000000-0000-4000-c000-000000000003', 'bms-macroeconomics', '2922062302', 'Macroeconomics', 'DSC', 3, null)
on conflict (slug) do nothing;

insert into public.programme_courses (programme_id, course_id, semester) values
  ('00000000-0000-4000-b000-000000000001', '00000000-0000-4000-c000-000000000001', 1),
  ('00000000-0000-4000-b000-000000000001', '00000000-0000-4000-c000-000000000002', 3),
  ('00000000-0000-4000-b000-000000000001', '00000000-0000-4000-c000-000000000003', 3)
on conflict do nothing;

insert into public.units (id, course_id, number, title, description) values
  ('00000000-0000-4000-d000-000000000001', '00000000-0000-4000-c000-000000000001', 1, 'Introduction to Management',
   'Nature, process and significance; role of managers; managerial skills and roles; evolution of management thought; management as science or art; functions and functional areas.'),
  ('00000000-0000-4000-d000-000000000002', '00000000-0000-4000-c000-000000000001', 2, 'Planning and Decision Making',
   'Types and levels of planning; MBO and MBE; policy and strategy; forecasting; types of decisions; decision-making process; rational and behavioural perspectives.'),
  ('00000000-0000-4000-d000-000000000003', '00000000-0000-4000-c000-000000000001', 3, 'Organizing, Directing and Controlling',
   'Organisational structure and design; departmentation; span of control; contemporary organisational designs; delegation; centralisation vs decentralisation; directing; controlling.'),
  ('00000000-0000-4000-d000-000000000004', '00000000-0000-4000-c000-000000000001', 4, 'Contemporary Perspectives of Indian Management Thought',
   'Gurukul concepts (shadowing, mentoring, coaching); Indian business scenarios incl. logistics; community business practices; success stories (dabbawalas, Amul, PLI scheme); sustainability and ethics.')
on conflict do nothing;

-- Exam papers (from the dupyq.online download; labels kept where the session is unclear)
insert into public.exam_papers (id, course_id, year, session, label, paper_code, scheme, serial_no, max_marks, duration_minutes, instructions, notes) values
  ('00000000-0000-4000-e000-000000000001', '00000000-0000-4000-c000-000000000001', 2025, 'Nov-Dec', null, '2922061101', 'UGCF-2022', '5064', 90, 180,
   'Attempt any five questions. All questions carry equal marks.', null),
  ('00000000-0000-4000-e000-000000000002', '00000000-0000-4000-c000-000000000001', 2024, 'Nov-Dec', null, '2922061101', 'UGCF-2022', null, null, null, null, null),
  ('00000000-0000-4000-e000-000000000003', '00000000-0000-4000-c000-000000000001', 2023, 'Other', '2023-25', '2922061101', 'UGCF-2022', null, null, null, null, 'Session label unclear in source'),
  ('00000000-0000-4000-e000-000000000004', '00000000-0000-4000-c000-000000000002', 2024, 'Nov-Dec', null, '2922062301', 'UGCF-2022', '1654', null, null, null, null),
  ('00000000-0000-4000-e000-000000000005', '00000000-0000-4000-c000-000000000002', 2023, 'Other', '2023-25', '2922062301', 'UGCF-2022', '1654', null, null, null, 'Same serial no. as Nov-Dec 2024: possibly a duplicate scan'),
  ('00000000-0000-4000-e000-000000000006', '00000000-0000-4000-c000-000000000003', 2025, 'Nov-Dec', null, '2922062302', 'UGCF-2022', null, null, null, null, null),
  ('00000000-0000-4000-e000-000000000007', '00000000-0000-4000-c000-000000000003', 2025, 'Other', '2025-26', '2922062302', 'UGCF-2022', null, null, null, null, 'Session label unclear in source'),
  ('00000000-0000-4000-e000-000000000008', '00000000-0000-4000-c000-000000000003', 2023, 'Other', '2023-25', null, 'UGCF-2022', null, null, null, null, 'No paper code in source'),
  ('00000000-0000-4000-e000-000000000009', '00000000-0000-4000-c000-000000000003', 2023, 'Other', '2023-25', '61011304', 'CBCS', null, null, null, null, 'Old CBCS syllabus'),
  ('00000000-0000-4000-e000-00000000000a', '00000000-0000-4000-c000-000000000003', 2021, 'Other', '2021-22', '61011304', 'CBCS', null, null, null, null, 'Old CBCS syllabus'),
  ('00000000-0000-4000-e000-00000000000b', '00000000-0000-4000-c000-000000000003', 2020, 'Other', '2020-21', '61011304', 'CBCS', null, null, null, null, 'Old CBCS syllabus (file 1 of 2)'),
  ('00000000-0000-4000-e000-00000000000c', '00000000-0000-4000-c000-000000000003', 2020, 'Other', '2020-21', '61011304', 'CBCS', null, null, null, null, 'Old CBCS syllabus (file 2 of 2)')
on conflict do nothing;

-- Fundamentals of Management, Nov-Dec 2025: every question, tagged and published.
insert into public.questions (exam_paper_id, course_id, unit_id, question_number, sort_order, body, marks, question_type, choice_note, status) values
  ('00000000-0000-4000-e000-000000000001', '00000000-0000-4000-c000-000000000001', '00000000-0000-4000-d000-000000000001', '1(a)', 10,
   'Explain the differences between Classical, Behavioural, and Modern Management Approaches. Give one example each where they are applied in practice.', 9, 'long', null, 'published'),
  ('00000000-0000-4000-e000-000000000001', '00000000-0000-4000-c000-000000000001', '00000000-0000-4000-d000-000000000002', '1(b)', 20,
   'GreenGlow Organics Ltd., a company dealing in herbal skincare products, plans to launch a new line of eco-friendly face creams. The planning team faces challenges because competitors are also ready to launch similar products and raw material supply is uncertain. Identify the levels of planning required in this case. Suggest how effective forecasting can help the company in making better plans.', 9, 'case', null, 'published'),
  ('00000000-0000-4000-e000-000000000001', '00000000-0000-4000-c000-000000000001', '00000000-0000-4000-d000-000000000002', '2(a)', 30,
   'Differentiate between Management by Objectives and Management by Exception.', 9, 'long', null, 'published'),
  ('00000000-0000-4000-e000-000000000001', '00000000-0000-4000-c000-000000000001', '00000000-0000-4000-d000-000000000003', '2(b)', 40,
   'Blue Wave Apparel Pvt. Ltd. manufactures casual wear and has been rapidly expanding across India. With growing operations, managers are confused about whether to adopt a functional departmentation (production, marketing, finance) or a product-based departmentation (jeans, shirts, t-shirts). Employees also complain that communication is delayed because decisions must always pass through senior managers. Identify the organizational structure currently followed. Suggest a suitable form of departmentation for Blue Wave Apparel, giving reasons.', 9, 'case', null, 'published'),
  ('00000000-0000-4000-e000-000000000001', '00000000-0000-4000-c000-000000000001', '00000000-0000-4000-d000-000000000003', '3(a)', 50,
   'What is span of control? Discuss the factors determining the degree of decentralization in an organization.', 9, 'long', null, 'published'),
  ('00000000-0000-4000-e000-000000000001', '00000000-0000-4000-c000-000000000001', '00000000-0000-4000-d000-000000000001', '3(b)', 60,
   'TechnoMek Industries Ltd., a mid-sized manufacturing company, is struggling with declining efficiency. The managers are trained engineers with strong technical knowledge, but employees feel that communication and motivation are lacking. The management wants to adopt a new approach to improve productivity and employee satisfaction. Which managerial skills are missing in this case? What managerial skills are required by all managers? Explain the degree of these skills required at different levels of management.', 9, 'case', null, 'published'),
  ('00000000-0000-4000-e000-000000000001', '00000000-0000-4000-c000-000000000001', '00000000-0000-4000-d000-000000000004', '4(i)', 70,
   'What are Production Linked Incentives?', 6, 'short_note', null, 'published'),
  ('00000000-0000-4000-e000-000000000001', '00000000-0000-4000-c000-000000000001', '00000000-0000-4000-d000-000000000004', '4(ii)', 80,
   'Explain logistics management.', 6, 'short_note', null, 'published'),
  ('00000000-0000-4000-e000-000000000001', '00000000-0000-4000-c000-000000000001', '00000000-0000-4000-d000-000000000004', '4(iii)', 90,
   'Explain the relevance of gurukul concepts such as mentoring and coaching in the modern corporate world. Give suitable examples.', 6, 'short_note', null, 'published'),
  ('00000000-0000-4000-e000-000000000001', '00000000-0000-4000-c000-000000000001', '00000000-0000-4000-d000-000000000004', '5(a)', 100,
   'Discuss the case of Mumbai Dabbawalas.', 9, 'long', null, 'published'),
  ('00000000-0000-4000-e000-000000000001', '00000000-0000-4000-c000-000000000001', '00000000-0000-4000-d000-000000000002', '5(b)', 110,
   'NeoTech Electronics Pvt. Ltd. recently faced a situation where its imported machinery was damaged during transit, delaying production. The management had to quickly decide whether to repair the machinery locally or reorder from abroad. Some executives preferred quick decision-making, while others wanted in-depth analysis. Discuss how rational and behavioural perspectives of decision-making apply to this situation. What decision making process can be followed in the given situation?', 9, 'case', null, 'published'),
  ('00000000-0000-4000-e000-000000000001', '00000000-0000-4000-c000-000000000001', '00000000-0000-4000-d000-000000000001', '6(a)', 120,
   'Write a note on: Roles of Managers.', 6, 'short_note', 'Write notes on any three of (a)–(d)', 'published'),
  ('00000000-0000-4000-e000-000000000001', '00000000-0000-4000-c000-000000000001', '00000000-0000-4000-d000-000000000001', '6(b)', 130,
   'Write a note on: Management as Science or Art.', 6, 'short_note', 'Write notes on any three of (a)–(d)', 'published'),
  ('00000000-0000-4000-e000-000000000001', '00000000-0000-4000-c000-000000000001', '00000000-0000-4000-d000-000000000003', '6(c)', 140,
   'Write a note on: Contemporary Organizational Designs.', 6, 'short_note', 'Write notes on any three of (a)–(d)', 'published'),
  ('00000000-0000-4000-e000-000000000001', '00000000-0000-4000-c000-000000000001', '00000000-0000-4000-d000-000000000002', '6(d)', 150,
   'Write a note on: Difference between standing plans and single use plans.', 6, 'short_note', 'Write notes on any three of (a)–(d)', 'published');
