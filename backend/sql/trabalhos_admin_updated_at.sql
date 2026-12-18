CREATE OR REPLACE FUNCTION public.atualizar_trabalhos_admin_atualizado_em()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.atualizado_em = now();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trabalhos_admin_atualizado_em
ON public.trabalhos_admin;

CREATE TRIGGER trabalhos_admin_atualizado_em
BEFORE UPDATE ON public.trabalhos_admin
FOR EACH ROW
EXECUTE FUNCTION public.atualizar_trabalhos_admin_atualizado_em();
