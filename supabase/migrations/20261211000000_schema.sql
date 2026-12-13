-- Kodo: esquema base con RLS en todas las tablas.

create extension if not exists pgcrypto;

-- Restaurantes ---------------------------------------------------------------
create table public.restaurants (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) between 3 and 40),
  name text not null check (char_length(name) between 2 and 80),
  logo_url text,
  primary_color text not null default '#B4361C' check (primary_color ~ '^#[0-9A-Fa-f]{6}$'),
  schedule text not null default '',
  whatsapp text not null default '' check (whatsapp ~ '^[0-9]{0,15}$'),
  tables_count int not null default 10 check (tables_count between 1 and 200),
  created_at timestamptz not null default now()
);
create index restaurants_owner_idx on public.restaurants (owner_id);

-- Categorías -----------------------------------------------------------------
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  position int not null default 0,
  created_at timestamptz not null default now()
);
create index categories_restaurant_idx on public.categories (restaurant_id, position);

-- Platos ---------------------------------------------------------------------
create table public.dishes (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants (id) on delete cascade,
  category_id uuid not null references public.categories (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  description text not null default '' check (char_length(description) <= 300),
  price int not null check (price >= 0 and price <= 10000000),
  image_url text,
  available boolean not null default true,
  position int not null default 0,
  created_at timestamptz not null default now()
);
create index dishes_restaurant_idx on public.dishes (restaurant_id);
create index dishes_category_idx on public.dishes (category_id, position);

-- Pedidos --------------------------------------------------------------------
create type public.order_status as enum ('nuevo', 'en_preparacion', 'entregado');

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants (id) on delete cascade,
  table_number int not null check (table_number between 1 and 200),
  status public.order_status not null default 'nuevo',
  note text not null default '' check (char_length(note) <= 300),
  total int not null default 0,
  created_at timestamptz not null default now()
);
create index orders_restaurant_idx on public.orders (restaurant_id, created_at desc);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  dish_id uuid references public.dishes (id) on delete set null,
  name text not null,
  unit_price int not null,
  quantity int not null check (quantity between 1 and 50)
);
create index order_items_order_idx on public.order_items (order_id);
create index order_items_dish_idx on public.order_items (dish_id);

-- Ayuda: ¿el usuario actual es dueño del restaurante? -------------------------
create or replace function public.is_owner(rid uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.restaurants r
    where r.id = rid and r.owner_id = (select auth.uid())
  );
$$;
revoke all on function public.is_owner(uuid) from public;
grant execute on function public.is_owner(uuid) to anon, authenticated;

-- RLS ------------------------------------------------------------------------
alter table public.restaurants enable row level security;
alter table public.categories  enable row level security;
alter table public.dishes      enable row level security;
alter table public.orders      enable row level security;
alter table public.order_items enable row level security;

-- Menú público: cualquiera puede leer restaurantes, categorías y platos.
create policy "menu publico restaurantes" on public.restaurants for select using (true);
create policy "menu publico categorias"  on public.categories  for select using (true);
create policy "menu publico platos"      on public.dishes      for select using (true);

-- Solo el dueño escribe.
create policy "dueno crea restaurante" on public.restaurants for insert to authenticated
  with check (owner_id = (select auth.uid()));
create policy "dueno edita restaurante" on public.restaurants for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "dueno borra restaurante" on public.restaurants for delete to authenticated
  using (owner_id = (select auth.uid()));

create policy "dueno gestiona categorias" on public.categories for all to authenticated
  using (public.is_owner(restaurant_id)) with check (public.is_owner(restaurant_id));

create policy "dueno gestiona platos" on public.dishes for all to authenticated
  using (public.is_owner(restaurant_id))
  with check (
    public.is_owner(restaurant_id)
    and exists (select 1 from public.categories c where c.id = category_id and c.restaurant_id = dishes.restaurant_id)
  );

-- Pedidos: solo el dueño los ve y cambia. Los clientes crean pedidos con place_order().
create policy "dueno ve pedidos" on public.orders for select to authenticated
  using (public.is_owner(restaurant_id));
create policy "dueno actualiza pedidos" on public.orders for update to authenticated
  using (public.is_owner(restaurant_id)) with check (public.is_owner(restaurant_id));
create policy "dueno borra pedidos" on public.orders for delete to authenticated
  using (public.is_owner(restaurant_id));

create policy "dueno ve items" on public.order_items for select to authenticated
  using (exists (select 1 from public.orders o where o.id = order_id and public.is_owner(o.restaurant_id)));

-- Crear pedido (público). Los precios se toman de la BD, no del navegador.
create or replace function public.place_order(p_slug text, p_table int, p_items jsonb, p_note text default '')
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_restaurant public.restaurants%rowtype;
  v_order_id uuid;
  v_item jsonb;
  v_dish public.dishes%rowtype;
  v_qty int;
  v_total int := 0;
begin
  select * into v_restaurant from public.restaurants where slug = p_slug;
  if not found then raise exception 'Restaurante no encontrado'; end if;
  if p_table is null or p_table < 1 or p_table > v_restaurant.tables_count then
    raise exception 'Número de mesa no válido';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'El pedido está vacío';
  end if;
  if jsonb_array_length(p_items) > 50 then raise exception 'Demasiados platos'; end if;

  insert into public.orders (restaurant_id, table_number, note)
  values (v_restaurant.id, p_table, left(coalesce(p_note, ''), 300))
  returning id into v_order_id;

  for v_item in select * from jsonb_array_elements(p_items) loop
    v_qty := (v_item->>'quantity')::int;
    if v_qty is null or v_qty < 1 or v_qty > 50 then raise exception 'Cantidad no válida'; end if;
    select * into v_dish from public.dishes
      where id = (v_item->>'dish_id')::uuid and restaurant_id = v_restaurant.id;
    if not found then raise exception 'Plato no encontrado'; end if;
    if not v_dish.available then raise exception 'El plato "%" está agotado', v_dish.name; end if;
    insert into public.order_items (order_id, dish_id, name, unit_price, quantity)
    values (v_order_id, v_dish.id, v_dish.name, v_dish.price, v_qty);
    v_total := v_total + v_dish.price * v_qty;
  end loop;

  update public.orders set total = v_total where id = v_order_id;
  return v_order_id;
end;
$$;
revoke all on function public.place_order(text, int, jsonb, text) from public;
grant execute on function public.place_order(text, int, jsonb, text) to anon, authenticated;

-- Realtime para pedidos (respeta RLS).
alter publication supabase_realtime add table public.orders;

-- Storage: fotos y logos. Carpeta = id del restaurante.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "media dueno sube" on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and public.is_owner(((storage.foldername(name))[1])::uuid));
create policy "media dueno edita" on storage.objects for update to authenticated
  using (bucket_id = 'media' and public.is_owner(((storage.foldername(name))[1])::uuid));
create policy "media dueno borra" on storage.objects for delete to authenticated
  using (bucket_id = 'media' and public.is_owner(((storage.foldername(name))[1])::uuid));
