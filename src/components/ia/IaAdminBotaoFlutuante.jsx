import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bot, X, ExternalLink } from 'lucide-react';
import IaAdministrativaPainel from './IaAdministrativaPainel';

export default function IaAdminBotaoFlutuante({
  clienteId = null,
  nomeCliente = '',
  modoInicial = 'livre',
}) {
  const [aberto, setAberto] = useState(false);

  const destinoPaginaIa = clienteId
    ? `/IaAdmin?clienteId=${encodeURIComponent(clienteId)}`
    : '/IaAdmin';

  return (
    <>
      <button
        type="button"
        className="ia-admin-fab"
        aria-label={aberto ? 'Fechar IA Administrativa' : 'Abrir IA Administrativa'}
        aria-expanded={aberto}
        onClick={() => setAberto((atual) => !atual)}
      >
        {aberto ? <X size={24} aria-hidden="true" /> : <Bot size={24} aria-hidden="true" />}
      </button>

      {aberto && (
        <div
          className="ia-admin-modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Assistente IA Administrativa"
        >
          <div className="ia-admin-modal">
            <div className="ia-admin-modal-topo">
              <Link to={destinoPaginaIa} className="ia-admin-abrir-pagina">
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
            />
          </div>
        </div>
      )}
    </>
  );
}