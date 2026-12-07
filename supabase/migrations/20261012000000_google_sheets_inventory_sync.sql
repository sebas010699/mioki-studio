create or replace function public.sync_inventory_from_sheets(p_inventory jsonb)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  item_count integer;
  updated_count integer;
begin
  if (auth.jwt() ->> 'email') is distinct from 'sebas010699@hotmail.com' then
    raise exception 'No tienes permiso para modificar el inventario.';
  end if;

  if p_inventory is null or jsonb_typeof(p_inventory) <> 'array' then
    raise exception 'El inventario no tiene un formato válido.';
  end if;

  item_count := jsonb_array_length(p_inventory);
  if item_count < 1 or item_count > 500 then
    raise exception 'El inventario debe incluir entre 1 y 500 productos.';
  end if;

  if exists (
    select 1
    from jsonb_array_elements(p_inventory) as entry(value)
    where jsonb_typeof(value) <> 'object'
       or jsonb_typeof(value -> 'id') is distinct from 'string'
       or coalesce(btrim(value ->> 'id'), '') = ''
       or jsonb_typeof(value -> 'stock') is distinct from 'number'
       or coalesce(value ->> 'stock', '') !~ '^(0|[1-9][0-9]*)$'
       or length(coalesce(value ->> 'stock', '')) > 10
       or (
         length(coalesce(value ->> 'stock', '')) = 10
         and value ->> 'stock' > '2147483647'
       )
       or jsonb_typeof(value -> 'expected_stock') is distinct from 'number'
       or coalesce(value ->> 'expected_stock', '') !~ '^(0|[1-9][0-9]*)$'
       or length(coalesce(value ->> 'expected_stock', '')) > 10
       or (
         length(coalesce(value ->> 'expected_stock', '')) = 10
         and value ->> 'expected_stock' > '2147483647'
       )
  ) then
    raise exception 'El inventario contiene productos o cantidades inválidas.';
  end if;

  if (
    select count(distinct value ->> 'id')
    from jsonb_array_elements(p_inventory) as entry(value)
  ) <> item_count then
    raise exception 'El inventario contiene productos duplicados.';
  end if;

  if exists (
    select 1
    from jsonb_array_elements(p_inventory) as entry(value)
    left join public.products as product on product.id = value ->> 'id'
    where product.id is null
  ) then
    raise exception 'El inventario contiene un producto que no existe.';
  end if;

  perform product.id
  from public.products as product
  join jsonb_to_recordset(p_inventory) as requested(id text, stock integer, expected_stock integer)
    on product.id = requested.id
  order by product.id
  for update of product;

  update public.products as product
  set stock = requested.stock
  from jsonb_to_recordset(p_inventory) as requested(id text, stock integer, expected_stock integer)
  where product.id = requested.id
    and product.stock = requested.expected_stock;

  get diagnostics updated_count = row_count;
  if updated_count <> item_count then
    raise exception 'El stock cambió en la tienda antes de sincronizar. Actualiza la hoja y vuelve a intentarlo.';
  end if;
  return updated_count;
end;
$$;

revoke all on function public.sync_inventory_from_sheets(jsonb) from public, anon;
grant execute on function public.sync_inventory_from_sheets(jsonb) to authenticated;
