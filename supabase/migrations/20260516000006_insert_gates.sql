
INSERT INTO public.gates (id, name, status, "group", provider) VALUES
('stripe-ccn-01', 'Stripe CCN 1', 'ONLINE', 'STRIPE_CCN', 'Stripe'),
('stripe-ccn-02', 'Stripe CCN 2', 'ONLINE', 'STRIPE_CCN', 'Stripe'),
('stripe-auth-01', 'Stripe Auth 1', 'ONLINE', 'STRIPE_AUTH', 'Stripe'),
('amazon-01', 'Amazon Prime', 'ONLINE', 'AMAZON', 'Amazon'),
('amazon-02', 'Amazon AWS', 'ONLINE', 'AMAZON', 'Amazon'),
('braintree-01', 'Braintree Auth', 'ONLINE', 'AUTH_GATES', 'Braintree'),
('braintree-02', 'Braintree Charge', 'ONLINE', 'CHARGE_GATES', 'Braintree'),
('payflow-01', 'PayFlow Pro', 'ONLINE', 'CHARGE_GATES', 'PayPal'),
('adyen-01', 'Adyen Auth', 'ONLINE', 'AUTH_GATES', 'Adyen'),
('cybersource-01', 'CyberSource', 'ONLINE', 'BRUTE_GATES', 'CyberSource'),
('stripe-achiever', 'Achievers Gate', 'ONLINE', 'ACHIEVERS_GATE', 'Stripe')
ON CONFLICT (id) DO NOTHING;
