create unique index if not exists subscriptions_invoice_id_unique
on public.subscriptions(invoice_id) where invoice_id is not null;

create or replace function public.create_payment_invoice(p_plan_id text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_user_id uuid := auth.uid();
  v_plan public.subscription_plans%rowtype;
  v_invoice public.payment_invoices%rowtype;
  v_wallet constant text := 'TXvLdAG9QKEaejqpbXxhgkbfYZKFrGsr3d';
  v_usdt_contract constant text := 'TXLAQ63Xg1NAzckPwKHvzw7CSEmLMEqcdj';
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  select * into v_plan from public.subscription_plans where id=p_plan_id and active=true;
  if not found then raise exception 'Subscription plan not found or inactive'; end if;
  insert into public.payment_invoices(user_id,plan_id,amount_usdt,network,token_contract,receiving_address,status,expires_at)
  values(v_user_id,v_plan.id,v_plan.price_usdt,'TRON',v_usdt_contract,v_wallet,'pending',now()+interval '30 minutes')
  returning * into v_invoice;
  return jsonb_build_object('invoice_id',v_invoice.id,'plan_id',v_plan.id,'plan_name',v_plan.name,'amount_usdt',v_invoice.amount_usdt,'network','TRC20','token_contract',v_usdt_contract,'receiving_address',v_wallet,'expires_at',v_invoice.expires_at,'status',v_invoice.status);
end;
$$;
revoke all on function public.create_payment_invoice(text) from public, anon;
grant execute on function public.create_payment_invoice(text) to authenticated;

create or replace function public.submit_payment_transaction(p_invoice_id uuid,p_tx_hash text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_user_id uuid := auth.uid();
  v_invoice public.payment_invoices%rowtype;
  v_hash text := lower(trim(coalesce(p_tx_hash,'')));
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  if v_hash !~ '^[a-f0-9]{64}$' then raise exception 'Enter a valid 64-character TRON transaction hash'; end if;
  select * into v_invoice from public.payment_invoices where id=p_invoice_id and user_id=v_user_id for update;
  if not found then raise exception 'Invoice not found'; end if;
  if v_invoice.status <> 'pending' then raise exception 'Invoice is not awaiting payment'; end if;
  if v_invoice.expires_at < now() then
    update public.payment_invoices set status='expired' where id=v_invoice.id;
    raise exception 'Invoice expired. Create a new invoice.';
  end if;
  update public.payment_invoices set transaction_hash=v_hash,status='submitted' where id=v_invoice.id;
  return jsonb_build_object('invoice_id',v_invoice.id,'status','submitted','transaction_hash',v_hash);
end;
$$;
revoke all on function public.submit_payment_transaction(uuid,text) from public, anon;
grant execute on function public.submit_payment_transaction(uuid,text) to authenticated;

create or replace function public.admin_confirm_payment(p_invoice_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_invoice public.payment_invoices%rowtype;
  v_plan public.subscription_plans%rowtype;
  v_subscription public.subscriptions%rowtype;
begin
  if auth.uid() is null or not private.is_admin() then raise exception 'Administrator access required'; end if;
  select * into v_invoice from public.payment_invoices where id=p_invoice_id for update;
  if not found then raise exception 'Invoice not found'; end if;
  if v_invoice.status <> 'submitted' or v_invoice.transaction_hash is null then raise exception 'Invoice has no submitted transaction to approve'; end if;
  select * into v_plan from public.subscription_plans where id=v_invoice.plan_id;
  if not found then raise exception 'Subscription plan not found'; end if;
  update public.payment_invoices set status='confirmed',confirmed_at=now() where id=v_invoice.id;
  insert into public.subscriptions(user_id,plan_id,invoice_id,status,starts_at,ends_at)
  values(v_invoice.user_id,v_invoice.plan_id,v_invoice.id,'active',now(),case when v_plan.duration_days is null then null else now()+make_interval(days=>v_plan.duration_days) end)
  on conflict (invoice_id) where invoice_id is not null
  do update set status='active',starts_at=excluded.starts_at,ends_at=excluded.ends_at
  returning * into v_subscription;
  return jsonb_build_object('invoice_id',v_invoice.id,'subscription_id',v_subscription.id,'status','active','ends_at',v_subscription.ends_at);
end;
$$;
revoke all on function public.admin_confirm_payment(uuid) from public, anon;
grant execute on function public.admin_confirm_payment(uuid) to authenticated;
