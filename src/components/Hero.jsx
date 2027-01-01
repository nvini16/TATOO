import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useTemaComemorativo } from '../context/TemaComemorativoState';
import { resolverImagemHeroPorTema } from '../context/TemaComemorativoConfig';
import ScrollReveal from './ScrollReveal';
import BonecoNeve from '../components/temas/natal/BonecoNeve';


const SLIDES_HERO = [
  {
    tituloLinha1: 'Tatuagem não é só',
    tituloDestaque: 'uma marca.',
    subtitulo: 'É uma história na pele.',
    descricao:
      'Arte, identidade e experiências personalizadas para transformar ideias em tatuagens.',
  },
  {
    tituloLinha1: 'Atendimento em',
    tituloDestaque: 'São Paulo.',
    subtitulo: 'Blackwork • Autoral • Exclusivo',
    descricao:
      'Projetos pensados com exclusividade e identidade para eternizar na pele.',
  },
  {
    tituloLinha1: 'Tattoo is more',
    tituloDestaque: 'than art.',
    subtitulo: 'Agende seu horário.',
    descricao:
      'Do primeiro traço à sessão final, um atendimento dedicado para dar vida à sua ideia.',
  },
];

const TEMPO_EXIBICAO_MS = 4600;
const TEMPO_SAIDA_MS = 650;

function Hero() {
  const location = useLocation();
  const navigate = useNavigate();
  const { temaId } = useTemaComemorativo();
  const imagemFundoHero = resolverImagemHeroPorTema(temaId);

  const [indiceAtual, setIndiceAtual] = useState(0);
  const [fase, setFase] = useState('visivel');
  const [reduzMovimento, setReduzMovimento] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  const irParaTrabalhos = useCallback(
    (evento) => {
      evento.preventDefault();

      if (location.pathname === '/') {
        const alvo = document.getElementById('trabalhos');
        if (alvo) {
          alvo.scrollIntoView({ behavior: 'smooth' });
          return;
        }
      }

      navigate('/#trabalhos');
    },
    [location.pathname, navigate]
  );

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const aoAlterarPreferencia = (evento) => {
      setReduzMovimento(evento.matches);
      if (evento.matches) {
        setIndiceAtual(0);
        setFase('visivel');
      }
    };

    if (typeof mediaQuery.addEventListener === 'function') {
      mediaQuery.addEventListener('change', aoAlterarPreferencia);
      return () => mediaQuery.removeEventListener('change', aoAlterarPreferencia);
    }

    mediaQuery.addListener(aoAlterarPreferencia);
    return () => mediaQuery.removeListener(aoAlterarPreferencia);
  }, []);

  useEffect(() => {
    if (reduzMovimento) return undefined;

    let timerTroca;
    const timerSaida = window.setTimeout(() => {
      setFase('saindo');
      timerTroca = window.setTimeout(() => {
        setIndiceAtual((atual) => (atual + 1) % SLIDES_HERO.length);
        setFase('visivel');
      }, TEMPO_SAIDA_MS);
    }, TEMPO_EXIBICAO_MS);

    return () => {
      window.clearTimeout(timerSaida);
      window.clearTimeout(timerTroca);
    };
  }, [indiceAtual, reduzMovimento]);

  const slideAtual = SLIDES_HERO[indiceAtual];

  return (
    <section
      className="hero"
      id="inicio"
      style={{ '--hero-bg-image': `url("${imagemFundoHero}")` }}
    >
      <ScrollReveal>
        <div className="hero-content">
          <div className="div-hero-label">
            <BonecoNeve
              bloco
              bonecos={[
                {
                  id: 'principal',
                  width: '46px',
                  height: '50px',
                  posicao: 'direita',
                  offsetX: '-18px',
                  offsetY: '1px',
                  rotate: -5,
                },
                {
                  id: 'companheiro',
                  width: '34px',
                  height: '38px',
                  posicao: '20%',
                  offsetY: '2px',
                  flip: true,
                  rotate: 4,
                },
              ]}
            >
              <p className="hero-label">MARSALI TATTOO</p>
            </BonecoNeve>
          </div>

          <div
            className={`hero-bloco-animado is-${fase}`}
            aria-live="polite"
          >
            <h1>
              {slideAtual.tituloLinha1}
              <br />
              <span>{slideAtual.tituloDestaque}</span>
            </h1>

            <h2>{slideAtual.subtitulo}</h2>

            <p>{slideAtual.descricao}</p>
          </div>

          <div className="hero-actions">
            <Link className="hero-button" to="/Agendamento">
              Agendar horário
            </Link>

            <a
              className="hero-secondary-button"
              href="#trabalhos"
              onClick={irParaTrabalhos}
            >
              Ver trabalhos
            </a>
          </div>
        </div>
      </ScrollReveal>
    </section>
  );
}

export default Hero;