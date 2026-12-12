import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { X } from 'lucide-react';
import IaClienteAssistente from './IaClienteAssistente';
import logoMarsali from '../../assets/logo/marsali-tatoo-logo-fundo-none.png';

function IaClienteBotaoFlutuante({ abaAtiva = null, onSelecionarAba = null }) {
  const [aberto, setAberto] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const estaNaAbaAssistente =
    location.pathname.toLowerCase().endsWith('/marsaliuser') &&
    abaAtiva === 'assistente';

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

  if (estaNaAbaAssistente) {
    return null;
  }

  function handleAbrirCompleta() {
    setAberto(false);
    if (typeof onSelecionarAba === 'function') {
      onSelecionarAba('assistente');
      return;
    }
    navigate('/MarsaliUser', { state: { abaInicial: 'assistente' } });
  }

  return (
    <div className="ia-cliente-widget-root">
      {aberto && (
        <section
          className="ia-cliente-widget-janela"
          aria-label="Chat rápido com a assistente"
        >
          <IaClienteAssistente
            modoLayout="widget"
            onAbrirAbaCompleta={handleAbrirCompleta}
          />
        </section>
      )}

      <button
        type="button"
        className={`ia-cliente-fab ${aberto ? 'is-aberto' : ''}`}
        onClick={() => setAberto((atual) => !atual)}
        aria-expanded={aberto}
        aria-label={aberto ? 'Fechar chat rápido' : 'Abrir chat rápido com a assistente'}
        title={aberto ? 'Fechar chat' : 'Falar com a assistente'}
      >
        {aberto ? (
          <X size={20} aria-hidden="true" />
        ) : (
          <img
            src={logoMarsali}
            alt=""
            aria-hidden="true"
            className="ia-cliente-fab-logo"
          />
        )}
      </button>
    </div>
  );
}

export default IaClienteBotaoFlutuante;