-- checkout_info is already callable by anonymous and authenticated users.
-- The service role also needs it for a signed read-only deployment check.
grant execute on function payment_private.checkout_info() to service_role;
grant execute on function public.manual_checkout_info() to service_role;
