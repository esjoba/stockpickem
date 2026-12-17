-- Which emails a player wants. Reminder times are Central European, the lineup lock's time zone.
alter table public.profiles
  add column if not exists notify_trades boolean not null default true,
  add column if not exists notify_lineup boolean not null default true,
  add column if not exists lineup_reminder_day text not null default 'sunday' check (lineup_reminder_day in ('saturday', 'sunday')),
  add column if not exists lineup_reminder_minute smallint not null default 1080 check (lineup_reminder_minute between 0 and 1439);
