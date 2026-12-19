CREATE TABLE IF NOT EXISTS public.avaliacoes_rate_limits (
    identificador text NOT NULL,
    janela_inicio timestamptz NOT NULL,
    tentativas integer NOT NULL DEFAULT 1,
    PRIMARY KEY (identificador, janela_inicio),
    CONSTRAINT avaliacoes_rate_limits_tentativas_positivas
        CHECK (tentativas > 0)
);

CREATE INDEX IF NOT EXISTS avaliacoes_rate_limits_janela_inicio_idx
    ON public.avaliacoes_rate_limits (janela_inicio);

ALTER TABLE public.avaliacoes_rate_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.avaliacoes_rate_limits FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.avaliacoes_rate_limits TO service_role;

CREATE OR REPLACE FUNCTION public.registrar_tentativa_avaliacao(
    p_identificador text,
    p_limite integer,
    p_janela_segundos integer
)
RETURNS TABLE (permitido boolean, retry_after_segundos integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_janela_inicio timestamptz;
    v_tentativas integer;
    v_agora timestamptz := statement_timestamp();
BEGIN
    IF p_identificador IS NULL OR p_identificador !~ '^[0-9a-f]{64}$'
        OR p_limite IS NULL OR p_limite < 1 OR p_limite > 100
        OR p_janela_segundos IS NULL
        OR p_janela_segundos < 60 OR p_janela_segundos > 86400
    THEN
        RAISE EXCEPTION 'Parâmetros inválidos para limite de avaliações.';
    END IF;

    v_janela_inicio := to_timestamp(
        floor(extract(epoch FROM v_agora) / p_janela_segundos) * p_janela_segundos
    );

    INSERT INTO public.avaliacoes_rate_limits (
        identificador,
        janela_inicio,
        tentativas
    )
    VALUES (
        p_identificador,
        v_janela_inicio,
        1
    )
    ON CONFLICT (identificador, janela_inicio)
    DO UPDATE SET tentativas = public.avaliacoes_rate_limits.tentativas + 1
    RETURNING tentativas INTO v_tentativas;

    DELETE FROM public.avaliacoes_rate_limits
    WHERE janela_inicio < v_janela_inicio - interval '24 hours';

    RETURN QUERY
    SELECT
        v_tentativas <= p_limite,
        greatest(
            1,
            ceil(
                extract(
                    epoch FROM (
                        v_janela_inicio
                        + make_interval(secs => p_janela_segundos)
                        - v_agora
                    )
                )
            )::integer
        );
END;
$$;

REVOKE ALL ON FUNCTION public.registrar_tentativa_avaliacao(text, integer, integer)
    FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.registrar_tentativa_avaliacao(text, integer, integer)
    TO service_role;
