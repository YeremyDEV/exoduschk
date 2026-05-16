CREATE TABLE IF NOT EXISTS public.bins (
    bin VARCHAR(6) PRIMARY KEY,
    brand VARCHAR(50),
    type VARCHAR(50),
    category VARCHAR(50),
    issuer VARCHAR(255),
    issuer_phone VARCHAR(50),
    issuer_url VARCHAR(255),
    iso_code2 VARCHAR(2),
    iso_code3 VARCHAR(3),
    country_name VARCHAR(100)
);

ALTER TABLE public.bins ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow public read access on bins"
ON public.bins FOR SELECT
USING (true);

