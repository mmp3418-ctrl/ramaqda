-- products.is_out_of_stock boolean not null default false
-- true = غير متوفر / نفذت الكمية on the storefront; false = موجود

-- Reference schema aligned with the live RAMAQ Supabase project.
-- Run in the Supabase SQL editor if tables are missing.

-- products, site_settings, offers, social_links,
-- discount_codes, loyalty_settings, loyalty_ledger,
-- orders, libya_delivery_zones, admin_users, categories
-- are managed in the hosted project:
-- https://fmeifsoskyrovayuxlap.supabase.co

-- Loyalty balances (authoritative points by normalized phone)
create table if not exists public.loyalty_balances (
  id uuid primary key default gen_random_uuid(),
  phone text not null,
  customer_name text not null default '',
  points_balance integer not null default 0 check (points_balance >= 0),
  total_earned integer not null default 0 check (total_earned >= 0),
  total_redeemed integer not null default 0 check (total_redeemed >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint loyalty_balances_phone_unique unique (phone)
);

create index if not exists loyalty_balances_phone_idx
  on public.loyalty_balances (phone);

alter table public.loyalty_balances enable row level security;

drop policy if exists "loyalty_balances_anon_all" on public.loyalty_balances;
create policy "loyalty_balances_anon_all"
  on public.loyalty_balances
  for all
  using (true)
  with check (true);

-- Receipt printer settings (single-row id = 1)
create table if not exists public.printer_settings (
  id integer primary key check (id = 1),
  enabled boolean not null default true,
  paper_width text not null default '80mm' check (paper_width in ('80mm', '58mm')),
  header_note_ar text not null default '',
  footer_note_ar text not null default '',
  print_server_url text not null default '',
  auto_print boolean not null default false,
  updated_at timestamptz not null default now()
);

alter table public.printer_settings enable row level security;

drop policy if exists "printer_settings_anon_all" on public.printer_settings;
create policy "printer_settings_anon_all"
  on public.printer_settings
  for all
  using (true)
  with check (true);

insert into public.printer_settings (
  id, enabled, paper_width, header_note_ar, footer_note_ar, print_server_url, auto_print
) values (
  1, true, '80mm', 'الرمق — إكسسوارات أنيقة', 'شكراً لتسوقكم من الرمق', '', false
)
on conflict (id) do nothing;
