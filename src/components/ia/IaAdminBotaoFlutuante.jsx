import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { X, ExternalLink } from 'lucide-react';
import IaAdministrativaPainel from './IaAdministrativaPainel';
import logoEstudio from '../../assets/logo/marsali-tatoo-logo-fundo-none.png';

export default function IaAdminBotaoFlutuante({
  clienteId = null,
  nomeCliente = '',
  modoInicial = 'livre',
  onAcaoExecutada = null,
}) {
  const [aberto, setAberto] = useState(false);

  const destinoPaginaIa = clienteId
    ? `/IaAdmin?clienteId=${encodeURIComponent(clienteId)}`
    : '/IaAdmin';

  useEffect(() => {
    if (!aberto) return;

    function aoPressionarTecla(evento) {
      if (evento.key === 'Escape') {
        setAberto(false);
      }
    }

    window.addEventListener('keydown', aoPressionarTecla);
    return () => window.removeEventListener('keydown', aoPressionarTecla);
  }, [aberto]);

  return (
    <>
      <button
        type="button"
        className="ia-admin-fab"
        aria-label={aberto ? 'Fechar IA Administrativa' : 'Abrir IA Administrativa'}
        aria-expanded={aberto}
        title="IA Administrativa"
        onClick={() => setAberto((atual) => !atual)}
      >
        {aberto ? (
          <X size={22} aria-hidden="true" />
        ) : (
          <img
            src={logoEstudio}
            alt=""
            className="ia-admin-fab-logo"
            aria-hidden="true"
          />
        )}
      </button>

      {aberto && (
        <div
          className="ia-admin-modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Assistente IA Administrativa"
          onClick={(evento) => {
            if (evento.target === evento.currentTarget) {
              setAberto(false);
            }
          }}
        >
          <div className="ia-admin-modal">
            <div className="ia-admin-modal-topo">
              <Link
                to={destinoPaginaIa}
                className="ia-admin-abrir-pagina"
                onClick={() => setAberto(false)}
              >
                <ExternalLink size={15} aria-hidden="true" />
                <span>Abrir página completa</span>
              </Link>

              <button
                type="button"
                className="ia-admin-modal-fechar"
                aria-label="Fechar janela da IA Administrativa"
                onClick={() => setAberto(false)}
              >
                <X size={20} aria-hidden="true" />
              </button>
            </div>

            <IaAdministrativaPainel
              clienteId={clienteId}
              nomeCliente={nomeCliente}
              modoInicial={modoInicial}
              titulo="IA Administrativa"
              onAcaoExecutada={onAcaoExecutada}
            />
          </div>
        </div>
      )}
    </>
  );
}