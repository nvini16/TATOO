import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { TemaComemorativoProvider } from './context/TemaComemorativoContext';
import Home from './pages/Home';
import Agendamento from './pages/Agendamentos';
import LoginAdmin from './pages/LoginAdmin';
import LoginCliente from './pages/LoginCliente';
import Insights from './pages/Insights';
import AgendamentosAdmin from './pages/AgendamentosAdmin';
import ClientesAdmin from './pages/ClientesAdmin';
import ClientePerfil from './pages/ClientePerfil';
import RedefinirSenha from './pages/RedefinirSenha';
import CadastroCliente from './pages/CadastroCliente';
import MarsaliUser from './pages/MarsaliUser';
import AdminTrabalhos from './pages/AdminTrabalhos';
import IaAdmin from './pages/IaAdmin';
import PoliticaPrivacidade from './pages/PoliticaPrivacidade';
import './styles/temas/temaComemorativo.css';

function App() {
  return (
    <TemaComemorativoProvider>
      <BrowserRouter basename="/TATOO">
        <Routes>
          <Route path="/Privacidade" element={<PoliticaPrivacidade />} />
          <Route path="/" element={<Home />} />
          <Route path="/Agendamento" element={<Agendamento />} />
          <Route path="/LoginAdmin" element={<LoginAdmin />} />
          <Route path="/LoginCliente" element={<LoginCliente />} />
          <Route path="/Insights" element={<Insights />} />
          <Route path="/AgendamentosAdmin" element={<AgendamentosAdmin />} />
          <Route path="/ClientesAdmin" element={<ClientesAdmin />} />
          <Route path="/ClientePerfil/:id" element={<ClientePerfil />} />
          <Route path="/RedefinirSenha" element={<RedefinirSenha />} />
          <Route path="/CadastroCliente" element={<CadastroCliente />} />
          <Route path="/MarsaliUser" element={<MarsaliUser />} />
          <Route path="/AdminTrabalhos" element={<AdminTrabalhos />} />
          <Route path="/IaAdmin" element={<IaAdmin />} />
        </Routes>
      </BrowserRouter>
    </TemaComemorativoProvider>
  );
}

export default App;