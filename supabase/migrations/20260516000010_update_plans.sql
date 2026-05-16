UPDATE public.plans SET is_active = false WHERE id != 'plan-free';

INSERT INTO public.plans (id, name, price_usdt, duration_days, features, is_active) VALUES
('plan-basico', 'BÁSICO', 10, 7, '["Acceso inmediato", "Soporte básico"]'::jsonb, true),
('plan-intermedio', 'INTERMEDIO', 15, 15, '["Acceso inmediato", "Soporte básico", "Gates Premium", "Extracción de pasarelas"]'::jsonb, true),
('plan-avanzado', 'AVANZADO', 25, 30, '["Acceso inmediato", "Soporte básico", "Gates Premium", "Extracción de pasarelas", "Asesorías Carding", "Extras privadas", "Bins privados"]'::jsonb, true);
