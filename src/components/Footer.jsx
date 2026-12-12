import { Link } from 'react-router-dom';
import { MessageCircle } from 'lucide-react';
import logo from '../assets/logo/marsali-tatoo-logo-fundo-none.png';

const LINKS_NAVEGACAO = [
    { rotulo: 'Início', destino: '/#inicio' },
    { rotulo: 'Galeria de trabalhos', destino: '/#trabalhos' },
    { rotulo: 'Cuidados', destino: '/#cuidados' },
    { rotulo: 'Sobre', destino: '/#sobre' },
    { rotulo: 'Agendar horário', destino: '/Agendamento' },
    { rotulo: 'Política de Privacidade', destino: '/Privacidade' },
];

function Footer() {
    const anoAtual = new Date().getFullYear();

    return (
        <footer className="footer">
            <div className="footer-conteudo">
                <section className="footer-marca" aria-label="Marca">
                    <div className="footer-marca-alinhar">
                        <img
                            src={logo}
                            alt="Marsali Tattoo Studio"
                            className="footer-logo"
                        />

                        <p className="footer-marca-titulo">Marsali Tattoo</p>
                    </div>
                </section>

                <nav className="footer-navegacao" aria-label="Navegação do rodapé">
                    <p className="footer-secao-titulo">Navegação</p>

                    {LINKS_NAVEGACAO.map((item) => (
                        <Link key={item.destino} to={item.destino}>
                            {item.rotulo}
                        </Link>
                    ))}
                </nav>

                <section className="footer-contato" aria-label="Contato e redes sociais">
                    <p className="footer-secao-titulo">Contato e redes sociais</p>

                    <a
                        className="footer-contato-item"
                        href="https://wa.me/5513997429761"
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label="Conversar com a Marsali Tattoo pelo WhatsApp em uma nova aba"
                    >
                        <MessageCircle size={20} aria-hidden="true" />
                        <span>WhatsApp</span>
                    </a>


                    <a
                        className="footer-contato-item"
                        href="https://www.instagram.com/marsalitattoo/"
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label="Abrir Instagram da Marsali Tattoo em uma nova aba"
                    >
                        <svg
                            className="footer-instagram-icone"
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
                        <span>@marsalitattoo</span>
                    </a>
                </section>
            </div>

            <div className="footer-direitos">
                <p>
                    © {anoAtual} Marsali Tattoo. Todos os direitos reservados.
                </p>
                <p>
                    <Link className="linkPrivacidade" to="/Privacidade">Política de Privacidade</Link>
                </p>
            </div>
        </footer>
    );
}

export default Footer;