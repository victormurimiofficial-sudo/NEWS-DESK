create unique index if not exists payment_invoices_transaction_hash_unique
on public.payment_invoices (lower(transaction_hash))
where transaction_hash is not null;

create or replace function public.system_confirm_verified_payment(
  p_invoice_id uuid,
  p_tx_hash text,
  p_block_timestamp bigint
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_invoice public.payment_invoices%rowtype;
  v_plan public.subscription_plans%rowtype;
  v_subscription public.subscriptions%rowtype;
  v_block_time timestamptz;
begin
  if coalesce(auth.jwt()->>'role','') <> 'service_role' then
    raise exception 'Server verification required';
  end if;

  if p_tx_hash !~ '^[a-fA-F0-9]{64}$' then
    raise exception 'Invalid transaction hash';
  end if;

  v_block_time := to_timestamp(p_block_timestamp / 1000.0);

  select * into v_invoice
  from public.payment_invoices
  where id = p_invoice_id
  for update;

  if not found then raise exception 'Invoice not found'; end if;
  if lower(coalesce(v_invoice.transaction_hash,'')) <> lower(p_tx_hash) then
    raise exception 'Transaction hash does not match invoice';
  end if;
  if v_invoice.status = 'confirmed' then
    select * into v_subscription from public.subscriptions where invoice_id=v_invoice.id;
    return jsonb_build_object('invoice_id',v_invoice.id,'subscription_id',v_subscription.id,'status','confirmed','ends_at',v_subscription.ends_at);
  end if;
  if v_invoice.status <> 'submitted' then
    raise exception 'Invoice is not awaiting chain verification';
  end if;

  select * into v_plan from public.subscription_plans where id=v_invoice.plan_id and active=true;
  if not found then raise exception 'Subscription plan is not active'; end if;

  update public.payment_invoices
  set status='confirmed',confirmed_at=now()
  where id=v_invoice.id;

  insert into public.subscriptions(user_id,plan_id,invoice_id,status,starts_at,ends_at)
  values (
    v_invoice.user_id,v_invoice.plan_id,v_invoice.id,'active',now(),
    case when v_plan.duration_days is null then null else now()+make_interval(days=>v_plan.duration_days) end
  )
  on conflict (invoice_id) where invoice_id is not null
  do update set status='active',starts_at=excluded.starts_at,ends_at=excluded.ends_at
  returning * into v_subscription;

  return jsonb_build_object(
    'invoice_id',v_invoice.id,
    'subscription_id',v_subscription.id,
    'status','confirmed',
    'verified_block_time',v_block_time,
    'ends_at',v_subscription.ends_at
  );
end;
$$;

revoke all on function public.system_confirm_verified_payment(uuid,text,bigint) from public, anon, authenticated;
grant execute on function public.system_confirm_verified_payment(uuid,text,bigint) to service_role;
