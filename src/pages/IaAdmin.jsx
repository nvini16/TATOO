import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import AdminLayout from '../components/AdminLayout';
import IaAdministrativaPainel from '../components/ia/IaAdministrativaPainel';

const API_URL = import.meta.env.VITE_API_URL || '';

function IaAdmin() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const clienteIdInicial = searchParams.get('clienteId') || null;

  const [clientes, setClientes] = useState([]);
  const [clienteSelecionadoId, setClienteSelecionadoId] = useState(clienteIdInicial || '');
  const [carregandoClientes, setCarregandoClientes] = useState(true);

  useEffect(() => {
    let ativo = true;

    async function carregarClientes() {
      try {
        const {
          data: { session },
          error: erroSessao,
        } = await supabase.auth.getSession();

        if (erroSessao || !session) {
          await supabase.auth.signOut();
          if (ativo) navigate('/LoginAdmin', { replace: true });
          return;
        }

        const resposta = await fetch(`${API_URL}/api`, {
          headers: {
            Authorization: `Bearer ${session.access_token}`,
          },
        });

        if ([401, 403].includes(resposta.status)) {
          await supabase.auth.signOut();
          if (ativo) navigate('/LoginAdmin', { replace: true });
          return;
        }

        if (resposta.ok) {
          const dados = await resposta.json();
          if (ativo && Array.isArray(dados)) {
            setClientes(dados);
          }
        }
      } catch {
        // Falha ao listar clientes para seleção opcional não bloqueia o chat geral
      } finally {
        if (ativo) setCarregandoClientes(false);
      }
    }

    carregarClientes();
    return () => {
      ativo = false;
    };
  }, [navigate]);

  const clienteSelecionado = clientes.find(
    (item) => String(item.id) === String(clienteSelecionadoId)
  );

  return (
    <AdminLayout>
      <main className="ia-admin-page">
        <header className="ia-admin-page-header">
          <div>
            <h1>IA Administrativa</h1>
            <p>
              Consulte resumos da agenda, sinais pendentes, históricos de clientes e rascunhos para WhatsApp.
            </p>
          </div>

          <label className="ia-admin-seletor-cliente">
            <span>Focar cliente (opcional):</span>
            <select
              value={clienteSelecionadoId}
              onChange={(e) => setClienteSelecionadoId(e.target.value)}
              disabled={carregandoClientes}
            >
              <option value="">Visão geral do estúdio</option>
              {clientes.map((cliente) => (
                <option key={cliente.id} value={cliente.id}>
                  {cliente.nome}
                </option>
              ))}
            </select>
          </label>
        </header>

        <IaAdministrativaPainel
          clienteId={clienteSelecionado ? clienteSelecionado.id : null}
          nomeCliente={clienteSelecionado ? clienteSelecionado.nome : ''}
          modoInicial={clienteSelecionado ? 'cliente' : 'livre'}
          titulo="Chat Administrativo"
        />
      </main>
    </AdminLayout>
  );
}

export default IaAdmin;