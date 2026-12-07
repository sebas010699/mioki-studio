create or replace function public.sync_products_from_sheets(p_products jsonb)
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

  if p_products is null or jsonb_typeof(p_products) <> 'array' then
    raise exception 'Los productos no tienen un formato válido.';
  end if;

  item_count := jsonb_array_length(p_products);
  if item_count < 1 or item_count > 500 then
    raise exception 'La actualización debe incluir entre 1 y 500 productos.';
  end if;

  if exists (
    select 1
    from jsonb_array_elements(p_products) as entry(value)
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
       or jsonb_typeof(value -> 'price_in_pesos') is distinct from 'number'
       or coalesce(value ->> 'price_in_pesos', '') !~ '^(0|[1-9][0-9]*)$'
       or length(coalesce(value ->> 'price_in_pesos', '')) > 9
       or (
         length(coalesce(value ->> 'price_in_pesos', '')) = 9
         and value ->> 'price_in_pesos' > '100000000'
       )
       or jsonb_typeof(value -> 'expected_price_in_pesos') is distinct from 'number'
       or coalesce(value ->> 'expected_price_in_pesos', '') !~ '^(0|[1-9][0-9]*)$'
       or length(coalesce(value ->> 'expected_price_in_pesos', '')) > 9
       or (
         length(coalesce(value ->> 'expected_price_in_pesos', '')) = 9
         and value ->> 'expected_price_in_pesos' > '100000000'
       )
  ) then
    raise exception 'Los productos contienen precios, existencias o identificadores inválidos.';
  end if;

  if (
    select count(distinct value ->> 'id')
    from jsonb_array_elements(p_products) as entry(value)
  ) <> item_count then
    raise exception 'La actualización contiene productos duplicados.';
  end if;

  if exists (
    select 1
    from jsonb_array_elements(p_products) as entry(value)
    left join public.products as product on product.id = value ->> 'id'
    where product.id is null
  ) then
    raise exception 'La actualización contiene un producto que no existe.';
  end if;

  perform product.id
  from public.products as product
  join jsonb_to_recordset(p_products) as requested(
    id text,
    stock integer,
    expected_stock integer,
    price_in_pesos integer,
    expected_price_in_pesos integer
  ) on product.id = requested.id
  order by product.id
  for update of product;

  update public.products as product
  set stock = requested.stock,
      price_in_pesos = requested.price_in_pesos
  from jsonb_to_recordset(p_products) as requested(
    id text,
    stock integer,
    expected_stock integer,
    price_in_pesos integer,
    expected_price_in_pesos integer
  )
  where product.id = requested.id
    and product.stock = requested.expected_stock
    and product.price_in_pesos = requested.expected_price_in_pesos;

  get diagnostics updated_count = row_count;
  if updated_count <> item_count then
    raise exception 'El precio o el stock cambió en la tienda. Actualiza los datos de referencia y vuelve a sincronizar.';
  end if;
  return updated_count;
end;
$$;

revoke all on function public.sync_products_from_sheets(jsonb) from public, anon;
grant execute on function public.sync_products_from_sheets(jsonb) to authenticated;
