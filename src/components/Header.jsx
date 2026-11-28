import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useCallback, useEffect, useState } from 'react';
import logo from '../assets/logo/marsali-tatoo-logo-fundo-none.png';
import { supabase } from '../lib/supabase';

const SECOES_NAVEGACAO = [
  { id: 'inicio', rotulo: 'Início' },
  { id: 'trabalhos', rotulo: 'Trabalhos' },
  { id: 'cuidados', rotulo: 'Cuidados' },
  { id: 'sobre', rotulo: 'Sobre' },
];

function Header() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [headerVisible, setHeaderVisible] = useState(true);

  const [usuarioAutenticado, setUsuarioAutenticado] = useState(false);
  const [authVerificada, setAuthVerificada] = useState(false);

  const location = useLocation();
  const navigate = useNavigate();

  const rotaAtual = `${location.pathname}${location.search}${location.hash}`;
  const estadoRetornoLogin = { from: rotaAtual };

  const closeMenu = useCallback(() => {
    setMenuOpen(false);
  }, []);

  const irParaSecao = useCallback(
    (evento, idSecao) => {
      evento.preventDefault();
      closeMenu();

      if (location.pathname === '/') {
        const alvo = document.getElementById(idSecao);
        if (alvo) {
          alvo.scrollIntoView({ behavior: 'smooth' });
          return;
        }
      }

      navigate(`/#${idSecao}`);
    },
    [closeMenu, location.pathname, navigate]
  );

  useEffect(() => {
    let lastScrollY = Math.max(0, window.scrollY);

    function handleScroll() {
      const currentScrollY = Math.max(0, window.scrollY);

      if (currentScrollY <= 16) {
        setHeaderVisible(true);
      } else if (currentScrollY > lastScrollY + 4) {
        setHeaderVisible(false);
      } else if (currentScrollY < lastScrollY - 4) {
        setHeaderVisible(true);
      }

      lastScrollY = currentScrollY;
    }

    window.addEventListener('scroll', handleScroll, { passive: true });

    return () => {
      window.removeEventListener('scroll', handleScroll);
    };
  }, []);

  useEffect(() => {
    document.body.classList.toggle('header-hidden', !headerVisible);

    return () => {
      document.body.classList.remove('header-hidden');
    };
  }, [headerVisible]);

  useEffect(() => {
    if (!menuOpen) return;

    function aoPressionarTecla(evento) {
      if (evento.key === 'Escape') {
        setMenuOpen(false);
      }
    }

    window.addEventListener('keydown', aoPressionarTecla);
    return () => window.removeEventListener('keydown', aoPressionarTecla);
  }, [menuOpen]);

  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUsuarioAutenticado(Boolean(session));
      setAuthVerificada(true);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  return (
    <>
      <header className={`header ${headerVisible ? 'visible' : 'hidden'}`}>
        <div className="header-brand">
          <Link to="/" className="brand" onClick={closeMenu}>
            <img src={logo} alt="Marsali Tattoo Studio" className="brand-logo" />
          </Link>
        </div>

        <nav className="header-nav" aria-label="Navegação principal">
          <Link to="/">Início</Link>
          <a href="#trabalhos" onClick={(e) => irParaSecao(e, 'trabalhos')}>
            Trabalhos
          </a>
          <a href="#cuidados" onClick={(e) => irParaSecao(e, 'cuidados')}>
            Cuidados
          </a>
          <a href="#sobre" onClick={(e) => irParaSecao(e, 'sobre')}>
            Sobre
          </a>
        </nav>

        <div className="header-actions">
          {authVerificada &&
            (usuarioAutenticado ? (
              <Link className="header-login header-cta" to="/MarsaliUser">
                Meu perfil
              </Link>
            ) : (
              <Link
                className="header-login"
                to="/LoginCliente"
                state={estadoRetornoLogin}
              >
                Entrar
              </Link>
            ))}
          <Link className="header-cta" to="/Agendamento">
            Agendar-se
          </Link>
        </div>
      </header>

      <nav
        className={`mobile-menu ${menuOpen ? 'open' : ''}`}
        aria-label="Menu mobile"
      >
        {SECOES_NAVEGACAO.map((secao) => (
          <a
            key={secao.id}
            className="mobile-menu-a"
            href={`#${secao.id}`}
            onClick={(e) => irParaSecao(e, secao.id)}
          >
            {secao.rotulo}
          </a>
        ))}

        {authVerificada &&
          (usuarioAutenticado ? (
            <Link
              className="mobile-menu-login"
              to="/MarsaliUser"
              onClick={closeMenu}
            >
              Perfil
            </Link>
          ) : (
            <Link
              className="mobile-menu-login"
              to="/LoginCliente"
              state={estadoRetornoLogin}
              onClick={closeMenu}
            >
              Entrar
            </Link>
          ))}

        <Link
          className="mobile-menu-cta"
          to="/Agendamento"
          onClick={closeMenu}
        >
          Agendar-se
        </Link>
      </nav>

      <button
        type="button"
        className="mobile-menu-button"
        onClick={() => setMenuOpen((atual) => !atual)}
        aria-label={menuOpen ? 'Fechar menu' : 'Abrir menu'}
        aria-expanded={menuOpen}
      >
        <span aria-hidden="true"></span>
        <span aria-hidden="true"></span>
        <span aria-hidden="true"></span>
      </button>
    </>
  );
}

export default Header;