import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { MessageCircle } from 'lucide-react';
import { supabase } from '../lib/supabase';
import AdminLayout from '../components/AdminLayout';
import ClienteHistorico from '../components/clientePerfil/ClienteHistorico';
import ClienteReferencias from '../components/clientePerfil/ClienteReferencias';
// import IaAdminBotaoFlutuante from '../components/ia/IaAdminBotaoFlutuante';

const API_URL = import.meta.env.VITE_API_URL || '';

function ClientePerfil() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [cliente, setCliente] = useState(null);
  const [agendamentos, setAgendamentos] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');

  useEffect(() => {
    let ativo = true;

    async function carregarPerfil() {
      setCarregando(true);
      setErro('');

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

        const headers = {
          Authorization: `Bearer ${session.access_token}`,
        };

        const [respostaClientes, respostaAgendamentos] =
          await Promise.all([
            fetch(`${API_URL}/api`, { headers }),
            fetch(`${API_URL}/api/agendamentos`, { headers }),
          ]);

        if (
          [401, 403].includes(respostaClientes.status) ||
          [401, 403].includes(respostaAgendamentos.status)
        ) {
          await supabase.auth.signOut();
          if (ativo) navigate('/LoginAdmin', { replace: true });
          return;
        }

        if (!respostaClientes.ok || !respostaAgendamentos.ok) {
          throw new Error('Não foi possível carregar os dados do cliente.');
        }

        const dadosClientes = await respostaClientes.json();
        const dadosAgendamentos = await respostaAgendamentos.json();

        if (
          !Array.isArray(dadosClientes) ||
          !Array.isArray(dadosAgendamentos)
        ) {
          throw new Error('A API retornou dados em formato inválido.');
        }

        const idAlvo = String(id || '');

        const clienteEncontrado = dadosClientes.find(
          (item) => String(item?.id ?? '') === idAlvo
        );

        const agendamentosCliente = dadosAgendamentos.filter(
          (item) => String(item?.cliente_id ?? '') === idAlvo
        );

        if (ativo) {
          setCliente(clienteEncontrado || null);
          setAgendamentos(agendamentosCliente);

          if (!clienteEncontrado) {
            setErro('Cliente não encontrado.');
          }
        }
      } catch (error) {
        if (ativo) {
          setErro(
            error.message || 'Ocorreu um erro ao carregar o perfil.'
          );
        }
      } finally {
        if (ativo) {
          setCarregando(false);
        }
      }
    }

    carregarPerfil();

    return () => {
      ativo = false;
    };
  }, [id, navigate]);

  const numeroWhatsApp = String(cliente?.whatsapp || '').replace(/\D/g, '');
  const temCodigoPais =
    numeroWhatsApp.startsWith('55') &&
    (numeroWhatsApp.length === 12 || numeroWhatsApp.length === 13);
  const semCodigoPais =
    numeroWhatsApp.length === 10 || numeroWhatsApp.length === 11;

  const whatsappValido = temCodigoPais || semCodigoPais;
  const numeroInternacional = temCodigoPais
    ? numeroWhatsApp
    : semCodigoPais
      ? `55${numeroWhatsApp}`
      : '';

  const agora = new Date();

  const proximoAgendamento = agendamentos
    .filter((agendamento) => {
      if (agendamento.status === 'cancelado') {
        return false;
      }

      const dataStr = String(agendamento.data || '').slice(0, 10);
      const horarioStr = String(agendamento.horario || '').slice(0, 5);

      if (!/^\d{4}-\d{2}-\d{2}$/.test(dataStr) || !/^\d{2}:\d{2}$/.test(horarioStr)) {
        return false;
      }

      const dataHora = new Date(`${dataStr}T${horarioStr}:00`);
      return !Number.isNaN(dataHora.getTime()) && dataHora > agora;
    })
    .sort((a, b) => {
      const dataA = `${String(a.data || '').slice(0, 10)}T${String(a.horario || '').slice(0, 5)}`;
      const dataB = `${String(b.data || '').slice(0, 10)}T${String(b.horario || '').slice(0, 5)}`;

      return dataA.localeCompare(dataB);
    })[0];

  const nomeCliente = cliente?.nome || 'cliente';

  let mensagem = `Olá, ${nomeCliente}! Tudo bem?

Aqui é a Letícia, da Marsali Tattoo. Gostaria de conversar com você.

Podemos conversar por aqui?`;

  if (proximoAgendamento) {
    const [ano, mes, dia] = String(proximoAgendamento.data).slice(0, 10).split('-');
    const dataFormatada = `${dia}/${mes}/${ano}`;
    const horarioFormatado = String(proximoAgendamento.horario).slice(0, 5);

    mensagem = `Olá, ${nomeCliente}! Tudo bem?

Aqui é a Letícia, da Marsali Tattoo. Estou entrando em contato sobre seu agendamento do dia ${dataFormatada}, às ${horarioFormatado}.

Podemos conversar por aqui?`;
  }

  const linkWhatsApp = whatsappValido
    ? `https://wa.me/${numeroInternacional}?text=${encodeURIComponent(mensagem)}`
    : '';

  return (
    <AdminLayout>
      <main className="cliente-perfil-page">
        <h1>Perfil do cliente</h1>

        {carregando && (
          <p role="status">Carregando perfil...</p>
        )}

        {!carregando && erro && (
          <p role="alert">{erro}</p>
        )}

        {!carregando && !erro && cliente && (
          <>
            <section>
              <h2>Dados do cliente</h2>
              <p>
                <strong>Nome:</strong> {cliente.nome}
              </p>
              <p>
                <strong>WhatsApp:</strong> {cliente.whatsapp}
              </p>
              <p>
                <strong>Identificador:</strong> {cliente.id}
              </p>
            </section>

            <section>
              <h2>Visão geral</h2>
              <p>
                <strong>Total de agendamentos:</strong>{' '}
                {agendamentos.length}
              </p>
              <p>
                <strong>Classificação:</strong>{' '}
                {agendamentos.length >= 2
                  ? 'Recorrente'
                  : 'Novo cliente'}
              </p>
            </section>

            <ClienteHistorico agendamentos={agendamentos} />

            <ClienteReferencias clienteId={id} />
          </>
        )}
      </main>

      {!carregando && !erro && cliente && linkWhatsApp && (
        <a
          className="cliente-perfil-contato-fixo"
          href={linkWhatsApp}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Conversar com ${cliente.nome} pelo WhatsApp em uma nova aba`}
          title={`Conversar com ${cliente.nome} pelo WhatsApp em uma nova aba`}
        >
          <MessageCircle size={22} aria-hidden="true" />
          <span>Falar com cliente</span>
        </a>
      )}

      {/* {!carregando && !erro && cliente && (
        <IaAdminBotaoFlutuante
          clienteId={cliente.id}
          nomeCliente={cliente.nome}
          modoInicial="cliente"
        />
      )} */}
    </AdminLayout>
  );
}

export default ClientePerfil;