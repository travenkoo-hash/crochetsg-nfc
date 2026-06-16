-- CrochetSG NFC Platform — Supabase Schema
-- Run this in your Supabase SQL editor

create extension if not exists "uuid-ossp";

create type order_status as enum ('unsubmitted', 'submitted', 'assigned');

create table orders (
  id            uuid primary key default uuid_generate_v4(),
  order_id      text not null unique,
  to_name       text not null,
  from_name     text not null,
  message       text,
  youtube_url   text not null,
  nfc_chip_id   text unique,
  status        order_status not null default 'unsubmitted',
  created_at    timestamptz not null default now(),
  assigned_at   timestamptz
);

-- Index for NFC chip lookups (recipient card page — high frequency)
create index idx_orders_nfc_chip_id on orders (nfc_chip_id);

-- Index for order ID lookups (gifter submission page)
create index idx_orders_order_id on orders (order_id);

-- Row Level Security
alter table orders enable row level security;

-- Public can read assigned cards by chip ID (recipient card page)
create policy "Public read assigned card by chip"
  on orders for select
  using (status = 'assigned' and nfc_chip_id is not null);

-- Authenticated users (admin) can read all rows
create policy "Admin read all"
  on orders for select
  to authenticated
  using (true);

-- Authenticated users (admin) can insert and update
create policy "Admin insert"
  on orders for insert
  to authenticated
  with check (true);

create policy "Admin update"
  on orders for update
  to authenticated
  using (true);

-- Pre-populate an order row when CrochetSG creates an NFC order
-- (admin manually inserts order_id rows before sending gifter link)
-- No further setup needed — gifter submission updates existing row.
