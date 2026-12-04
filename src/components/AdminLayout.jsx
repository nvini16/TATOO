import { useState } from 'react';
import { useLocation } from 'react-router-dom';
import AdminMenu from './AdminMenu';
import IaAdminBotaoFlutuante from './ia/IaAdminBotaoFlutuante';
import '../styles/adminLayout.css';
import '../styles/iaAdministrativa.css';

function AdminLayout({ children }) {
    const [menuAberto, setMenuAberto] = useState(false);
    const { pathname } = useLocation();
    const exibirBotaoIa = pathname.toLowerCase() !== '/iaadmin';

    return (
        <div
            className={`admin-layout ${
                menuAberto ? 'menu-expandido' : 'menu-recolhido'
            }`}
        >
            <a href="#conteudo-principal" className="admin-skip-link">
                Pular para o conteúdo principal
            </a>

            <AdminMenu
                menuAberto={menuAberto}
                setMenuAberto={setMenuAberto}
            />

            <main id="conteudo-principal" className="admin-layout-content">
                {children}
            </main>

            {exibirBotaoIa && <IaAdminBotaoFlutuante />}
        </div>
    );
}

export default AdminLayout;