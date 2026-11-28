import { useCallback } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import ScrollReveal from './ScrollReveal';

function Hero() {
  const location = useLocation();
  const navigate = useNavigate();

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

  return (
    <section className="hero" id="inicio">
      <ScrollReveal>
        <div className="hero-content">
          <div className="div-hero-label">
            <p className="hero-label">
              MARSALI TATTOO
            </p>
          </div>

          <h1>
            Tatuagem não é só
            <br />
            <span>
              uma marca.
            </span>
          </h1>

          <h2>
            É uma história na pele.
          </h2>

          <p>
            Arte, identidade e experiências personalizadas
            para transformar ideias em tatuagens.
          </p>

          <div className="hero-actions">
            <Link
              className="hero-button"
              to="/Agendamento"
            >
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