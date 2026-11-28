import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useNavigate } from 'react-router-dom';
import TotalAgendamentos from '../components/insights/TotalAgendamentos';
import AgendamentosAtivos from '../components/insights/AgendamentosAtivos';
import AgendamentosCancelados from '../components/insights/AgendamentosCancelados';
import AgendamentosConcluidos from '../components/insights/AgendamentosConcluidos';
import AgendamentosFaltou from '../components/insights/AgendamentosFaltou';
import TaxaComparecimento from '../components/insights/TaxaComparecimento';
import DistribuicaoStatus from '../components/insights/DistribuicaoStatus';
import AdminLayout from '../components/AdminLayout';
// import IaAdminBotaoFlutuante from '../components/ia/IaAdminBotaoFlutuante';

const API_URL = import.meta.env.VITE_API_URL || '';

function Insights() {
    const navigate = useNavigate();
    const [agendamentos, setAgendamentos] = useState(null);
    const [carregando, setCarregando] = useState(true);
    const [erro, setErro] = useState(null);

    useEffect(() => {
        let ativo = true;

        async function redirecionarParaLogin() {
            try {
                await supabase.auth.signOut();
            } finally {
                if (ativo) {
                    navigate('/LoginAdmin', { replace: true });
                }
            }
        }

        async function carregarAgendamentos() {
            if (ativo) {
                setCarregando(true);
                setErro(null);
            }

            try {
                const {
                    data: { session },
                    error: erroSessao,
                } = await supabase.auth.getSession();

                if (erroSessao || !session) {
                    await redirecionarParaLogin();
                    return;
                }

                const resposta = await fetch(
                    `${API_URL}/api/agendamentos`,
                    {
                        headers: {
                            Authorization: `Bearer ${session.access_token}`,
                        },
                    }
                );

                if (!resposta.ok) {
                    if (resposta.status === 401 || resposta.status === 403) {
                        await redirecionarParaLogin();
                        return;
                    }

                    throw new Error(
                        'Não foi possível carregar os agendamentos.'
                    );
                }

                const dadosAgendamentos = await resposta.json();

                if (!Array.isArray(dadosAgendamentos)) {
                    throw new Error(
                        'A API retornou um formato inválido de agendamentos.'
                    );
                }

                if (ativo) {
                    setAgendamentos(dadosAgendamentos);
                }
            } catch (error) {
                if (ativo) {
                    setErro(error.message);
                }
            } finally {
                if (ativo) {
                    setCarregando(false);
                }
            }
        }

        carregarAgendamentos();

        return () => {
            ativo = false;
        };
    }, [navigate]);

    return (
        <AdminLayout>
            <main className="insights-page">
                <header className="insights-header">
                    <div>
                        <h1>Insights</h1>
                        <p>
                            Acompanhe o desempenho e a rotina do estúdio.
                        </p>
                    </div>
                </header>

                <section
                    className="insights-overview"
                    aria-label="Visão geral do estúdio"
                >
                    <TotalAgendamentos
                        agendamentos={agendamentos}
                        carregando={carregando}
                        erro={erro}
                    />

                    <AgendamentosAtivos
                        agendamentos={agendamentos}
                        carregando={carregando}
                        erro={erro}
                    />

                    <AgendamentosCancelados
                        agendamentos={agendamentos}
                        carregando={carregando}
                        erro={erro}
                    />

                    <AgendamentosConcluidos
                        agendamentos={agendamentos}
                        carregando={carregando}
                        erro={erro}
                    />

                    <AgendamentosFaltou
                        agendamentos={agendamentos}
                        carregando={carregando}
                        erro={erro}
                    />

                    <TaxaComparecimento
                        agendamentos={agendamentos}
                        carregando={carregando}
                        erro={erro}
                    />
                </section>

                <DistribuicaoStatus
                    agendamentos={agendamentos}
                    carregando={carregando}
                    erro={erro}
                />
            </main>

        {/* <IaAdminBotaoFlutuante modoInicial="resumo" /> */}

        </AdminLayout>
    );
}

export default Insights;