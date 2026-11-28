import { useCallback, useEffect, useRef, useState } from 'react';
import {
    CheckCircle2,
    XCircle,
    TriangleAlert,
    Info,
    X,
} from 'lucide-react';

const ICONES = {
    sucesso: CheckCircle2,
    erro: XCircle,
    aviso: TriangleAlert,
    info: Info,
};

const DURACAO_ALERTA_MS = 5000;

function Alert({ tipo = 'info', titulo = '', mensagem = '', fechar }) {
    const [visivel, setVisivel] = useState(true);
    const fecharRef = useRef(fechar);

    useEffect(() => {
        fecharRef.current = fechar;
    }, [fechar]);

    const lidarComFechar = useCallback(() => {
        setVisivel(false);
        fecharRef.current?.();
    }, []);

    useEffect(() => {
        setVisivel(true);

        const temporizador = setTimeout(() => {
            lidarComFechar();
        }, DURACAO_ALERTA_MS);

        return () => clearTimeout(temporizador);
    }, [tipo, titulo, mensagem, lidarComFechar]);

    const tipoSeguro = Object.prototype.hasOwnProperty.call(ICONES, tipo)
        ? tipo
        : 'info';
    const Icone = ICONES[tipoSeguro];

    if (!visivel) return null;

    const roleAlerta = tipoSeguro === 'erro' ? 'alert' : 'status';

    return (
        <div
            role={roleAlerta}
            aria-live="polite"
            className={`alert alert-${tipoSeguro}`}
        >
            <Icone aria-hidden="true" />

            <div className="alert-content">
                {titulo && <strong>{titulo}</strong>}
                {mensagem && <p>{mensagem}</p>}
            </div>

            {fechar && (
                <button
                    type="button"
                    className="alert-close"
                    aria-label="Fechar notificação"
                    onClick={lidarComFechar}
                >
                    <X aria-hidden="true" />
                </button>
            )}
        </div>
    );
}

export default Alert;