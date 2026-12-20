-- =====================================================================
-- Accountant website: database + storage setup for Supabase
-- Run this ONCE in: Supabase dashboard > SQL Editor > New query > Run
-- Safe to run again (it will not delete existing data).
-- =====================================================================

-- ---------- Tables ----------
create table if not exists public.profile (
  id int primary key default 1 check (id = 1),
  full_name text, title text, tagline text, bio text, cpa_status text, skills text,
  email text, phone text, whatsapp text, location text, linkedin text,
  photo_path text, cv_path text,
  updated_at timestamptz default now()
);

create table if not exists public.services (
  id uuid primary key default gen_random_uuid(),
  title text not null, description text,
  sort_order int default 0, created_at timestamptz default now()
);

create table if not exists public.experience (
  id uuid primary key default gen_random_uuid(),
  role text not null, organization text, period text, description text,
  sort_order int default 0, created_at timestamptz default now()
);

create table if not exists public.resources (
  id uuid primary key default gen_random_uuid(),
  title text not null, body text,
  published boolean default true, created_at timestamptz default now()
);

create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  title text not null, description text,
  is_public boolean default true,
  bucket text not null, file_path text not null, file_name text,
  created_at timestamptz default now()
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  name text not null, contact text not null, kind text, message text not null,
  created_at timestamptz default now()
);

-- booking requests + unread flag (safe to run on an older database too)
alter table public.messages add column if not exists preferred_date text;
alter table public.messages add column if not exists preferred_time text;
alter table public.messages add column if not exists is_read boolean default false;

create table if not exists public.education (
  id uuid primary key default gen_random_uuid(),
  qualification text not null, institution text, period text,
  sort_order int default 0, created_at timestamptz default now()
);

-- ---------- Starter content (her real details; she can edit everything in the admin area) ----------
insert into public.profile (id, full_name, title, tagline, bio, cpa_status, skills, email, phone, whatsapp)
values (
  1,
  'Bethline Achieng Akong''o',
  'Accounts Technician (ATD) | CPA Candidate',
  'Accurate records. Clear reports. Trusted support.',
  E'I am an accountant at St. Francis Raruowa Mission Hospital with a Diploma in Accounts (KASNEB, 2022 – 2024). My work covers financial reporting and analysis, transaction management and bookkeeping, compliance and tax management, and risk management and auditing.\n\nI am a team leader who is result-oriented and relates well with other people. I work to achieve the best results in the shortest time possible and to uphold professional integrity. I am committed to continuous learning and professional growth.',
  'Currently pursuing CPA through online studies',
  'Financial Reporting & Compliance, Software Proficiency, Financial Analysis & Modeling, Data Analytics, Communication, Attention to Detail, Critical Thinking & Problem-Solving, Adaptability',
  'achiengbethlyne@gmail.com',
  '0703697184',
  '0703697184'
) on conflict (id) do update set
  full_name = excluded.full_name, title = excluded.title, tagline = excluded.tagline, bio = excluded.bio,
  cpa_status = excluded.cpa_status, skills = excluded.skills, email = excluded.email,
  phone = excluded.phone, whatsapp = excluded.whatsapp
where public.profile.full_name = 'Her Full Name';   -- only replaces the old placeholder, never her own edits

-- remove the old placeholder rows if an earlier version of this script was run
delete from public.services where title in ('Bookkeeping and records','Tax returns support','Payroll support','Budgeting and reports')
  and description in ('Keeping day-to-day financial records accurate and up to date.','Help preparing and filing returns on time.','Preparing payroll and statutory deductions.','Simple budgets and clear financial reports you can understand.');
delete from public.experience where description = 'Describe your main duties here.';

insert into public.services (title, description, sort_order)
select * from (values
  ('Financial reporting and analysis', 'Preparing clear financial reports and analysis that support good decisions.', 1),
  ('Bookkeeping and transaction management', 'Recording and managing day-to-day transactions accurately.', 2),
  ('Compliance and tax management', 'Keeping records and filings compliant and on time.', 3),
  ('Risk management and auditing', 'Reviewing records and controls to reduce errors and risk.', 4)
) as v(title, description, sort_order)
where not exists (select 1 from public.services);

insert into public.experience (role, organization, period, description, sort_order)
select * from (values
  ('Accountant', 'St. Francis Raruowa Mission Hospital', 'November 2025 – Present',
   E'Financial reporting and analysis\nTransaction management and bookkeeping\nCompliance and tax management\nRisk management and auditing', 1),
  ('Enumerator', 'Ministry of Labour', 'October 2024 – December 2024', null, 2)
) as v(role, organization, period, description, sort_order)
where not exists (select 1 from public.experience);

insert into public.education (qualification, institution, period, sort_order)
select * from (values
  ('Diploma in Accounts (KASNEB)', 'Vission Institute of Professionals', '2022 – 2024', 1),
  ('Kenya Certificate of Secondary Education (KCSE)', 'Magina Girls High School', '2017 – 2021', 2),
  ('Kenya Certificate of Primary Education (KCPE)', 'Siburi Primary School', '2007 – 2016', 3)
) as v(qualification, institution, period, sort_order)
where not exists (select 1 from public.education);

-- ---------- Row Level Security ----------
alter table public.profile    enable row level security;
alter table public.services   enable row level security;
alter table public.experience enable row level security;
alter table public.resources  enable row level security;
alter table public.documents  enable row level security;
alter table public.messages   enable row level security;
alter table public.education  enable row level security;

-- Public (visitors) can READ site content
drop policy if exists "public read profile" on public.profile;
create policy "public read profile" on public.profile for select using (true);

drop policy if exists "public read services" on public.services;
create policy "public read services" on public.services for select using (true);

drop policy if exists "public read experience" on public.experience;
create policy "public read experience" on public.experience for select using (true);

drop policy if exists "public read resources" on public.resources;
create policy "public read resources" on public.resources for select using (published = true);

drop policy if exists "public read documents" on public.documents;
create policy "public read documents" on public.documents for select using (is_public = true);

drop policy if exists "public read education" on public.education;
create policy "public read education" on public.education for select using (true);

-- Only the logged-in admin can add / change / delete
drop policy if exists "admin all profile" on public.profile;
create policy "admin all profile" on public.profile for all to authenticated using (true) with check (true);

drop policy if exists "admin all services" on public.services;
create policy "admin all services" on public.services for all to authenticated using (true) with check (true);

drop policy if exists "admin all experience" on public.experience;
create policy "admin all experience" on public.experience for all to authenticated using (true) with check (true);

drop policy if exists "admin all education" on public.education;
create policy "admin all education" on public.education for all to authenticated using (true) with check (true);

drop policy if exists "admin all resources" on public.resources;
create policy "admin all resources" on public.resources for all to authenticated using (true) with check (true);

drop policy if exists "admin all documents" on public.documents;
create policy "admin all documents" on public.documents for all to authenticated using (true) with check (true);

-- Contact form: visitors can send a message (length-limited), only admin can read or delete
drop policy if exists "visitors send messages" on public.messages;
create policy "visitors send messages" on public.messages for insert to anon, authenticated
  with check (
    char_length(name) between 1 and 100
    and char_length(contact) between 1 and 150
    and char_length(message) between 1 and 2000
    and char_length(coalesce(preferred_date, '')) <= 20
    and char_length(coalesce(preferred_time, '')) <= 20
  );

drop policy if exists "admin read messages" on public.messages;
create policy "admin read messages" on public.messages for select to authenticated using (true);

drop policy if exists "admin update messages" on public.messages;
create policy "admin update messages" on public.messages for update to authenticated using (true) with check (true);

drop policy if exists "admin delete messages" on public.messages;
create policy "admin delete messages" on public.messages for delete to authenticated using (true);

-- ---------- Permissions for the website (needed if "Grant API access to new tables automatically" was switched off) ----------
revoke all on all tables in schema public from anon;
grant usage on schema public to anon, authenticated;
grant select on public.profile, public.services, public.experience, public.education, public.resources, public.documents to anon;
grant insert on public.messages to anon;
grant select, insert, update, delete on all tables in schema public to authenticated;

-- ---------- File storage (accepts every file type, 50 MB max each) ----------
insert into storage.buckets (id, name, public, file_size_limit)
values ('public-files', 'public-files', true, 52428800),
       ('private-files', 'private-files', false, 52428800)
on conflict (id) do nothing;

drop policy if exists "admin manage public-files" on storage.objects;
create policy "admin manage public-files" on storage.objects for all to authenticated
  using (bucket_id = 'public-files') with check (bucket_id = 'public-files');

drop policy if exists "admin manage private-files" on storage.objects;
create policy "admin manage private-files" on storage.objects for all to authenticated
  using (bucket_id = 'private-files') with check (bucket_id = 'private-files');
