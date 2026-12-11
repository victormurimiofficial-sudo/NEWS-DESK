insert into public.subscription_plans(id,name,price_usdt,duration_days,description,active,sort_order)
values('yearly-365','Annual',1699.00,365,'Full 12-month NEWS DESK access. Paid in USDT on TRON (TRC20).',true,40)
on conflict (id) do update set name=excluded.name,price_usdt=excluded.price_usdt,duration_days=excluded.duration_days,description=excluded.description,active=true,sort_order=excluded.sort_order;
