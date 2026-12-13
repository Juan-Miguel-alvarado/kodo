-- Enlace con código para meseros: toman pedidos sin la cuenta del dueño.

create table public.waiter_links (
  restaurant_id uuid primary key references public.restaurants (id) on delete cascade,
  code text not null unique check (code ~ '^[0-9a-f]{32}$'),
  created_at timestamptz not null default now()
);
alter table public.waiter_links enable row level security;
-- Solo el dueño ve, crea o borra su código. Nadie más puede leerlo.
create policy "dueno ve su codigo" on public.waiter_links for select to authenticated
  using (private.is_owner(restaurant_id));
create policy "dueno borra su codigo" on public.waiter_links for delete to authenticated
  using (private.is_owner(restaurant_id));

-- Crea o cambia el código (el anterior deja de servir).
create function public.rotate_waiter_code(p_restaurant uuid)
returns text
language plpgsql security definer
set search_path = ''
as $$
declare v_code text := replace(gen_random_uuid()::text, '-', '');
begin
  if not private.is_owner(p_restaurant) then raise exception 'No autorizado'; end if;
  insert into public.waiter_links (restaurant_id, code) values (p_restaurant, v_code)
  on conflict (restaurant_id) do update set code = excluded.code, created_at = now();
  return v_code;
end;
$$;
revoke all on function public.rotate_waiter_code(uuid) from public;
grant execute on function public.rotate_waiter_code(uuid) to authenticated;

-- Ayuda interna: restaurante de un código válido.
create function private.waiter_restaurant_id(p_code text)
returns uuid
language sql stable security definer
set search_path = ''
as $$ select restaurant_id from public.waiter_links where code = p_code $$;
revoke all on function private.waiter_restaurant_id(text) from public;

-- Datos que necesita la pantalla del mesero.
create function public.waiter_restaurant(p_code text)
returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select jsonb_build_object('id', r.id, 'slug', r.slug, 'name', r.name, 'tables_count', r.tables_count,
                            'accepting_orders', r.accepting_orders)
  from public.restaurants r where r.id = private.waiter_restaurant_id(p_code)
$$;

-- Pedidos sin entregar de las últimas 24 h, con sus platos.
create function public.waiter_open_orders(p_code text)
returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', o.id, 'table_number', o.table_number, 'status', o.status, 'note', o.note,
      'total', o.total, 'created_at', o.created_at,
      'order_items', (select coalesce(jsonb_agg(jsonb_build_object('id', i.id, 'name', i.name,
                        'unit_price', i.unit_price, 'quantity', i.quantity)), '[]'::jsonb)
                      from public.order_items i where i.order_id = o.id)
    ) order by o.created_at), '[]'::jsonb)
  from public.orders o
  where o.restaurant_id = private.waiter_restaurant_id(p_code)
    and o.status in ('nuevo', 'en_preparacion')
    and o.created_at > now() - interval '24 hours'
$$;

-- El mesero marca un pedido de su restaurante como entregado.
create function public.waiter_mark_delivered(p_code text, p_order uuid)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare v_rest uuid := private.waiter_restaurant_id(p_code);
begin
  if v_rest is null then raise exception 'Enlace no válido'; end if;
  update public.orders set status = 'entregado'
  where id = p_order and restaurant_id = v_rest and status in ('nuevo', 'en_preparacion');
end;
$$;

revoke all on function public.waiter_restaurant(text) from public;
revoke all on function public.waiter_open_orders(text) from public;
revoke all on function public.waiter_mark_delivered(text, uuid) from public;
grant execute on function public.waiter_restaurant(text) to anon, authenticated;
grant execute on function public.waiter_open_orders(text) to anon, authenticated;
grant execute on function public.waiter_mark_delivered(text, uuid) to anon, authenticated;
