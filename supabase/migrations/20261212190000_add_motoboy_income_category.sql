-- Add a ready-to-use income category for delivery riders.
-- The icon path is also available in the custom category picker.
insert into public.categories (id, name, type, icon, color, sort, couple_id)
values (
  'income_motoboy',
  'Motoboy',
  'income',
  'M5 17a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM19 17a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM5 14h4l3-6h4l3 6M9 14l3 3h4M12 8l-2-3H7',
  'oklch(0.56 0.06 160)',
  90,
  null
)
on conflict (id) do nothing;
