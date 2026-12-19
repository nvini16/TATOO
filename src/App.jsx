import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { TemaComemorativoProvider } from './context/TemaComemorativoContext';
import Home from './pages/Home';
import './styles/temas/temaComemorativo.css';

const Agendamento = lazy(() => import('./pages/Agendamentos'));
const LoginAdmin = lazy(() => import('./pages/LoginAdmin'));
const LoginCliente = lazy(() => import('./pages/LoginCliente'));
const Insights = lazy(() => import('./pages/Insights'));
const AgendamentosAdmin = lazy(() => import('./pages/AgendamentosAdmin'));
const ClientesAdmin = lazy(() => import('./pages/ClientesAdmin'));
const ClientePerfil = lazy(() => import('./pages/ClientePerfil'));
const RedefinirSenha = lazy(() => import('./pages/RedefinirSenha'));
const CadastroCliente = lazy(() => import('./pages/CadastroCliente'));
const MarsaliUser = lazy(() => import('./pages/MarsaliUser'));
const AdminTrabalhos = lazy(() => import('./pages/AdminTrabalhos'));
const AvaliacoesAdmin = lazy(() => import('./pages/AvaliacoesAdmin'));
const Avaliar = lazy(() => import('./pages/Avaliar'));
const IaAdmin = lazy(() => import('./pages/IaAdmin'));
const PoliticaPrivacidade = lazy(() => import('./pages/PoliticaPrivacidade'));

function RouteLoading() {
  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        minHeight: '100vh',
        display: 'grid',
        placeItems: 'center',
        color: 'var(--marsali-tatoo-color-gold, #dcbd24)',
        background: 'var(--marsali-tatoo-color-black, #0b0b0b)',
      }}
    >
      Carregando...
    </div>
  );
}

function App() {
  return (
    <TemaComemorativoProvider>
      <BrowserRouter basename="/TATOO">
        <Suspense fallback={<RouteLoading />}>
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
            <Route path="/AvaliacoesAdmin" element={<AvaliacoesAdmin />} />
            <Route path="/Avaliar" element={<Avaliar />} />
            <Route path="/IaAdmin" element={<IaAdmin />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </TemaComemorativoProvider>
  );
}

export default App;