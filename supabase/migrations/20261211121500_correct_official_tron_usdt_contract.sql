create or replace function public.create_payment_invoice(p_plan_id text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_plan public.subscription_plans%rowtype;
  v_invoice public.payment_invoices%rowtype;
  v_wallet constant text := 'TXvLdAG9QKEaejqpbXxhgkbfYZKFrGsr3d';
  v_usdt_contract constant text := 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t';
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  select * into v_plan from public.subscription_plans where id=p_plan_id and active=true;
  if not found then raise exception 'Subscription plan not found or inactive'; end if;
  insert into public.payment_invoices(user_id,plan_id,amount_usdt,network,token_contract,receiving_address,status,expires_at)
  values(v_user_id,v_plan.id,v_plan.price_usdt,'TRON',v_usdt_contract,v_wallet,'pending',now()+interval '30 minutes')
  returning * into v_invoice;
  return jsonb_build_object(
    'invoice_id',v_invoice.id,'plan_id',v_plan.id,'plan_name',v_plan.name,
    'amount_usdt',v_invoice.amount_usdt,'network','TRC20','token_contract',v_usdt_contract,
    'receiving_address',v_wallet,'expires_at',v_invoice.expires_at,'status',v_invoice.status
  );
end;
$$;
revoke all on function public.create_payment_invoice(text) from public, anon;
grant execute on function public.create_payment_invoice(text) to authenticated;
