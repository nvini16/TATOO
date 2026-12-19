ALTER TABLE public.avaliacoes
    ADD COLUMN IF NOT EXISTS foto_autorizada boolean NOT NULL DEFAULT false;

CREATE OR REPLACE VIEW public.avaliacoes_resumo
WITH (security_invoker = false)
AS
SELECT
    COALESCE(ROUND(AVG(nota)::numeric, 1), 0) AS nota_media,
    COUNT(*)::integer AS total
FROM public.avaliacoes
WHERE status = 'aprovada';

REVOKE ALL ON TABLE public.avaliacoes_resumo FROM anon, authenticated;
GRANT SELECT ON TABLE public.avaliacoes_resumo TO anon, authenticated;
