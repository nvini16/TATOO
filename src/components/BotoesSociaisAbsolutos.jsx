import { MessageCircle } from 'lucide-react';
import BonecoNeve from './temas/natal/BonecoNeve';

const WHATSAPP_URL =
  'https://wa.me/5513997429761?text=Ol%C3%A1%20Let%C3%ADcia!%20Vim%20pelo%20site%20da%20Marsali%20Tattoo%20e%20gostaria%20de%20conversar.';
const INSTAGRAM_URL = 'https://www.instagram.com/marsalitattoo/';

function BotoesSociaisAbsolutos() {
  return (
    <aside
      className="home-fabs-direita-wrap"
      aria-label="Contato rápido com a Letícia"
    >
      <div className="home-fabs-direita">
        <BonecoNeve
              bloco
              bonecos={[
                {
                  id: 'principal',
                  width: '46px',
                  height: '50px',
                  posicao: 'centro',
                  offsetX: '0',
                  offsetY: '1px',
                  rotate: -9,
                },
              ]}
            >
        <a
          href={INSTAGRAM_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="home-fab-social is-instagram"
          aria-label="Abrir Instagram da Letícia (@marsalitattoo) em uma nova aba"
          title="Instagram — @marsalitattoo"
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            focusable="false"
          >
            <rect x="3" y="3" width="18" height="18" rx="5" />
            <circle cx="12" cy="12" r="4" />
            <circle cx="17.5" cy="6.5" r="0.75" fill="currentColor" stroke="none" />
          </svg>
        </a>
        </BonecoNeve>

        <a
          href={WHATSAPP_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="home-fab-social is-whatsapp"
          aria-label="Conversar com a Letícia pelo WhatsApp em uma nova aba"
          title="WhatsApp — Marsali Tattoo"
        >
          <MessageCircle size={20} aria-hidden="true" />
        </a>
      </div>
    </aside>
  );
}

export default BotoesSociaisAbsolutos;