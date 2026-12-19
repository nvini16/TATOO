import { useEffect } from 'react';
import { NavLink } from 'react-router-dom';
import {
    BarChart3,
    CalendarClock,
    Menu,
    PenTool,
    Sparkles,
    Star,
    Users,
    X,
} from 'lucide-react';

const PAGINAS = [
    { nome: 'Insights', rota: '/Insights', icone: BarChart3 },
    { nome: 'Agendamentos', rota: '/AgendamentosAdmin', icone: CalendarClock },
    { nome: 'Clientes', rota: '/ClientesAdmin', icone: Users },
    { nome: 'Trabalhos', rota: '/AdminTrabalhos', icone: PenTool },
    { nome: 'Avaliações', rota: '/AvaliacoesAdmin', icone: Star },
    { nome: 'MT.IA', rota: '/IaAdmin', icone: Sparkles },
];

function AdminMenu({ menuAberto = false, setMenuAberto }) {
    useEffect(() => {
        if (!menuAberto) return;

        function aoPressionarTecla(evento) {
            if (evento.key === 'Escape') {
                setMenuAberto?.(false);
            }
        }

        window.addEventListener('keydown', aoPressionarTecla);
        return () => window.removeEventListener('keydown', aoPressionarTecla);
    }, [menuAberto, setMenuAberto]);

    return (
        <aside
            className={`admin-menu ${menuAberto ? 'aberto' : 'recolhido'}`}
        >
            <button
                type="button"
                className="admin-menu-toggle"
                onClick={() => setMenuAberto?.((atual) => !atual)}
                aria-label={menuAberto ? 'Recolher menu' : 'Expandir menu'}
                aria-expanded={menuAberto}
            >
                {menuAberto ? (
                    <X size={18} aria-hidden="true" />
                ) : (
                    <Menu size={18} aria-hidden="true" />
                )}
            </button>

            <nav
                className="admin-menu-links"
                aria-label="Menu administrativo"
            >
                {PAGINAS.map((pagina) => {
                    const Icone = pagina.icone;

                    return (
                        <NavLink
                            key={pagina.rota}
                            to={pagina.rota}
                            className={({ isActive }) =>
                                `admin-menu-link ${isActive ? 'ativo' : ''}`
                            }
                            onClick={() => {
                                if (window.innerWidth <= 768) {
                                    setMenuAberto?.(false);
                                }
                            }}
                            title={pagina.nome}
                        >
                            <span
                                className="admin-menu-icone"
                                aria-hidden="true"
                            >
                                <Icone size={18} strokeWidth={1.9} />
                            </span>

                            <span className="admin-menu-texto">
                                {pagina.nome}
                            </span>
                        </NavLink>
                    );
                })}
            </nav>
        </aside>
    );
}

export default AdminMenu;