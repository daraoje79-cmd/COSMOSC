-- COSMOSC Demo Seed Data (W4-08)
-- Safe to run multiple times (idempotent on deterministic UUIDs).
-- Creates demo creators in auth.users (trigger handle_new_user populates profiles
-- and creator_settings), updates their bios/categories, and inserts sample posts.

do $$
declare
  c_music  uuid := '11111111-1111-4111-8111-111111111101';
  c_comedy uuid := '11111111-1111-4111-8111-111111111102';
  c_fash   uuid := '11111111-1111-4111-8111-111111111103';
  c_pod    uuid := '11111111-1111-4111-8111-111111111104';

  p1 uuid := '22222222-2222-4222-8222-222222222201';
  p2 uuid := '22222222-2222-4222-8222-222222222202';
  p3 uuid := '22222222-2222-4222-8222-222222222203';
  p4 uuid := '22222222-2222-4222-8222-222222222204';
  p5 uuid := '22222222-2222-4222-8222-222222222205';
  p6 uuid := '22222222-2222-4222-8222-222222222206';
begin
  -- Demo creator auth accounts (password login disabled; for feed/profile seeding)
  insert into auth.users (
    id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at
  )
  values
    (c_music,  '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'tunde.demo@cosmosc.ng', '', now(), '{"provider":"email","providers":["email"]}', '{"username":"tundebeats","display_name":"Tunde Beats","role":"creator"}', now(), now()),
    (c_comedy, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'amaka.demo@cosmosc.ng', '', now(), '{"provider":"email","providers":["email"]}', '{"username":"amaka_skits","display_name":"Amaka Comedy","role":"creator"}', now(), now()),
    (c_fash,   '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'zainab.demo@cosmosc.ng', '', now(), '{"provider":"email","providers":["email"]}', '{"username":"zainab_atelier","display_name":"Zainab Atelier","role":"creator"}', now(), now()),
    (c_pod,    '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'chidi.demo@cosmosc.ng', '', now(), '{"provider":"email","providers":["email"]}', '{"username":"lagos_tech_pod","display_name":"Lagos Tech Pod","role":"creator"}', now(), now())
  on conflict (id) do nothing;

  update profiles set bio = 'Afrobeats producer in Lagos. Sharing beat breakdowns, stems, and studio sessions.', category = 'Music' where id = c_music;
  update profiles set bio = 'Weekly Lagos street comedy sketches and behind-the-scenes bloopers.', category = 'Comedy' where id = c_comedy;
  update profiles set bio = 'Contemporary Nigerian tailoring, lookbooks, and pattern drops.', category = 'Fashion' where id = c_fash;
  update profiles set bio = 'Deep-dive conversations with founders and engineers building in Africa.', category = 'Podcasts' where id = c_pod;

  -- Demo posts (public, subscribers, paid)
  insert into posts (id, author_id, teaser, visibility, price_kobo, category, created_at)
  values
    (p1, c_music,  '', 'public', null, 'Music', now() - interval '2 hours'),
    (p2, c_music,  'Full 24-bit Afrobeats drum kit + FL Studio project breakdown for subscribers.', 'subscribers', null, 'Music', now() - interval '6 hours'),
    (p3, c_comedy, '', 'public', null, 'Comedy', now() - interval '4 hours'),
    (p4, c_fash,   'Complete Agbada tailoring measurement sheet and supplier directory.', 'paid', 250000, 'Fashion', now() - interval '8 hours'),
    (p5, c_pod,    '', 'public', null, 'Podcasts', now() - interval '1 hour'),
    (p6, c_pod,    'Bonus 40-minute Q&A on raising pre-seed in Nigeria.', 'subscribers', null, 'Podcasts', now() - interval '12 hours')
  on conflict (id) do nothing;

  insert into post_content (post_id, body)
  values
    (p1, 'Just finished a 108 BPM Alté groove in Surulere. Drop a comment if you want the log-drum breakdown this Friday.'),
    (p2, 'Subscriber drop: here are the full mix bus settings, percussive bounce notes, and stem export checklist from this week''s session.'),
    (p3, 'When the danfo conductor says "hold your change" and you already know you are not seeing that ₦200 again. New skit drops at 6 PM.'),
    (p4, 'Paid guide unlocked: full measurement table, fabric weight notes (320gsm wool vs guinea brocade), and Balogun market fabric contacts.'),
    (p5, 'Episode 42 is live: how Nigerian creator businesses are building direct recurring revenue without relying on ad CPMs.'),
    (p6, 'Subscriber Q&A: realistic unit economics, Paystack settlement timelines, and lessons from our first 500 paying listeners.')
  on conflict (post_id) do nothing;

  perform public.refresh_posts_ranked();
end $$;
