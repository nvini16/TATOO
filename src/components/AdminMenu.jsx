import { useEffect } from 'react';
import { NavLink } from 'react-router-dom';

const PAGINAS = [
    { nome: 'IA Admin', rota: '/IaAdmin', icone: '✦' },
    { nome: 'Insights', rota: '/Insights', icone: '◉' },
    { nome: 'Agendamentos', rota: '/AgendamentosAdmin', icone: '▦' },
    { nome: 'Clientes', rota: '/ClientesAdmin', icone: '♙' },
    { nome: 'Trabalhos', rota: '/AdminTrabalhos', icone: '❖' },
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
                {menuAberto ? '✕' : '☰'}
            </button>

            <nav
                className="admin-menu-links"
                aria-label="Menu administrativo"
            >
                {PAGINAS.map((pagina) => (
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
                            {pagina.icone}
                        </span>

                        <span className="admin-menu-texto">
                            {pagina.nome}
                        </span>
                    </NavLink>
                ))}
            </nav>
        </aside>
    );
}

export default AdminMenu;