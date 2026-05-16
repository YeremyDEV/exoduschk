
DELETE FROM public.gates;

INSERT INTO public.gates (id, name, status, "group", provider) VALUES
('str-ccn-05', 'Stripe CCN .5', 'ONLINE', 'STRIPE_CCN', 'Stripe'),
('str-ccn-10', 'Stripe CCN .0', 'ONLINE', 'STRIPE_CCN', 'Stripe'),
('str-auth-0', 'Stripe Auth .0', 'ONLINE', 'STRIPE_AUTH', 'Stripe'),
('amz-ca', 'Amazon CA .0', 'ONLINE', 'AMAZON', 'Amazon'),
('amz-es', 'Amazon ES .0', 'ONLINE', 'AMAZON', 'Amazon'),
('amz-it', 'Amazon IT .0', 'ONLINE', 'AMAZON', 'Amazon'),
('amz-mx', 'Amazon MX .0', 'ONLINE', 'AMAZON', 'Amazon'),
('br-charge', 'Braintree .0', 'ONLINE', 'CHARGE_GATES', 'Braintree'),
('adyen-charge', 'Adyen .0', 'ONLINE', 'CHARGE_GATES', 'Adyen'),
('cybersource', 'CyberSource', 'ONLINE', 'SPECIAL_GATES', 'CyberSource'),
('br-auth', 'Braintree Auth ', 'ONLINE', 'AUTH_GATES', 'Braintree'),
('stripe-brute', 'Stripe Brute', 'ONLINE', 'BRUTE_GATES', 'Stripe'),
('achievers', 'Achievers .0', 'ONLINE', 'ACHIEVERS_GATE', 'Stripe');
