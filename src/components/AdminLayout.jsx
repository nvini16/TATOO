import { useState } from 'react';
import AdminMenu from './AdminMenu';
import '../styles/adminLayout.css';

function AdminLayout({ children }) {
    const [menuAberto, setMenuAberto] = useState(false);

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
        </div>
    );
}

export default AdminLayout;