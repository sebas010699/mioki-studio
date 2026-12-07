begin;

lock table public.orders, public.order_items, public.products in access exclusive mode;

update public.products as product
set stock = product.stock + pending_items.quantity
from (
  select order_items.product_id, sum(order_items.quantity)::integer as quantity
  from public.order_items
  join public.orders on orders.id = order_items.order_id
  where orders.status = 'pending'
  group by order_items.product_id
) as pending_items
where product.id = pending_items.product_id;

delete from public.order_items;
delete from public.orders;

alter table public.orders
  alter column order_number restart with 1;

commit;
