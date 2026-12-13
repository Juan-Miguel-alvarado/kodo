-- Ajustes del menú y banners.

-- 1) Ajustes nuevos del restaurante.
alter table public.restaurants
  add column description text not null default '' check (char_length(description) <= 300),
  add column address text not null default '' check (char_length(address) <= 160),
  add column announcement text not null default '' check (char_length(announcement) <= 160),
  add column accepting_orders boolean not null default true;

grant select (description, address, announcement, accepting_orders) on public.restaurants to anon;

-- 2) Banners del menú (promociones, fotos destacadas).
create table public.banners (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants (id) on delete cascade,
  image_url text not null,
  title text not null default '' check (char_length(title) <= 60),
  subtitle text not null default '' check (char_length(subtitle) <= 120),
  active boolean not null default true,
  position int not null default 0,
  created_at timestamptz not null default now()
);
create index banners_restaurant_idx on public.banners (restaurant_id, position);

alter table public.banners enable row level security;
create policy "banners publicos activos" on public.banners for select using (active or private.is_owner(restaurant_id));
create policy "dueno gestiona banners" on public.banners for all to authenticated
  using (private.is_owner(restaurant_id)) with check (private.is_owner(restaurant_id));

-- 3) place_order rechaza pedidos si el restaurante no los está recibiendo.
create or replace function public.place_order(p_slug text, p_table integer, p_items jsonb, p_note text default '')
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_restaurant public.restaurants%rowtype;
  v_order_id uuid;
  v_item jsonb;
  v_dish public.dishes%rowtype;
  v_qty int;
  v_dish_id uuid;
  v_total bigint := 0;
begin
  select * into v_restaurant from public.restaurants where slug = p_slug;
  if not found then raise exception 'Restaurante no encontrado'; end if;
  if not v_restaurant.accepting_orders then
    raise exception 'El restaurante no está recibiendo pedidos en este momento';
  end if;
  if p_table is null or p_table < 1 or p_table > v_restaurant.tables_count then
    raise exception 'Número de mesa no válido';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'El pedido está vacío';
  end if;
  if jsonb_array_length(p_items) > 50 then raise exception 'Demasiados platos'; end if;

  perform pg_advisory_xact_lock(hashtext(v_restaurant.id::text));

  if exists (select 1 from public.orders where restaurant_id = v_restaurant.id and table_number = p_table
             and created_at > now() - interval '20 seconds') then
    raise exception 'Ya enviaste un pedido hace un momento. Espera unos segundos';
  end if;
  if (select count(*) from public.orders where restaurant_id = v_restaurant.id and status = 'nuevo'
      and created_at > now() - interval '10 minutes') >= 200 then
    raise exception 'La cocina está recibiendo demasiados pedidos. Llama al mesero';
  end if;

  insert into public.orders (restaurant_id, table_number, note)
  values (v_restaurant.id, p_table, left(coalesce(p_note, ''), 300))
  returning id into v_order_id;

  for v_item in select * from jsonb_array_elements(p_items) loop
    begin
      v_qty := (v_item->>'quantity')::int;
      v_dish_id := (v_item->>'dish_id')::uuid;
    exception when others then
      raise exception 'Plato no encontrado';
    end;
    if v_qty is null or v_qty < 1 or v_qty > 50 then raise exception 'Cantidad no válida'; end if;
    select * into v_dish from public.dishes where id = v_dish_id and restaurant_id = v_restaurant.id;
    if not found then raise exception 'Plato no encontrado'; end if;
    if not v_dish.available then raise exception 'El plato "%" está agotado', v_dish.name; end if;
    insert into public.order_items (order_id, dish_id, name, unit_price, quantity)
    values (v_order_id, v_dish.id, v_dish.name, v_dish.price, v_qty);
    v_total := v_total + v_dish.price::bigint * v_qty;
  end loop;

  if v_total > 100000000 then raise exception 'El pedido es demasiado grande'; end if;
  update public.orders set total = v_total::int where id = v_order_id;
  return jsonb_build_object('id', v_order_id, 'total', v_total);
end;
$$;
