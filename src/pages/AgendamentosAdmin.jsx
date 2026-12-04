import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import AdminLayout from '../components/AdminLayout';
import '../styles/adminAgendamentos.css';
// import IaAdminBotaoFlutuante from '../components/ia/IaAdminBotaoFlutuante';

const API_URL = import.meta.env.VITE_API_URL || '';

function formatarData(data) {
    if (!data) return 'Data não informada';

    const [ano, mes, dia] = data.split('-');

    return `${dia}/${mes}/${ano}`;
}

function AgendamentosAdmin() {
    const navigate = useNavigate();

    const [agendamentos, setAgendamentos] = useState([]);
    const [carregando, setCarregando] = useState(true);
    const [erro, setErro] = useState(null);

    const [agendamentoSelecionado, setAgendamentoSelecionado] = useState(null);
    const [termoBuscaChamada, setTermoBuscaChamada] = useState('');
    const [agendamentoChamadaSelecionado, setAgendamentoChamadaSelecionado] = useState(null);
    const [salvandoSinal, setSalvandoSinal] = useState(false);
    const [erroChamada, setErroChamada] = useState('');
    const [sucessoChamada, setSucessoChamada] = useState('');

    const [editando, setEditando] = useState(false);
    const [salvando, setSalvando] = useState(false);
    const [erroEdicao, setErroEdicao] = useState('');
    const [etapaExclusao, setEtapaExclusao] = useState(0);
    const [salvandoExclusao, setSalvandoExclusao] = useState(false);
    const [erroExclusao, setErroExclusao] = useState('');
    const [formEdicao, setFormEdicao] = useState({
        nome: '',
        whatsapp: '',
        arte: '',
        estilo: '',
        descricao: '',
        data: '',
        horario: '',
        status: 'aguardando_sinal',
        pagamento_sinal: false,
        valor_sinal: '',
    });

    function fecharModal() {
        if (salvando || salvandoExclusao) return;
        setAgendamentoSelecionado(null);
        setEtapaExclusao(0);
        setEditando(false);
        setErroEdicao('');
        setErroExclusao('');
    }

    useEffect(() => {
        if (!agendamentoSelecionado) return;

        function aoPressionarTecla(event) {
            if (event.key === 'Escape') {
                fecharModal();
            }
        }

        window.addEventListener('keydown', aoPressionarTecla);
        return () => window.removeEventListener('keydown', aoPressionarTecla);
    });

    function iniciarEdicao() {
        if (!agendamentoSelecionado) return;

        setErroEdicao('');
        setFormEdicao({
            nome: agendamentoSelecionado.clientes?.nome ?? '',
            whatsapp: agendamentoSelecionado.clientes?.whatsapp ?? '',
            arte: agendamentoSelecionado.arte ?? '',
            estilo: agendamentoSelecionado.estilo ?? '',
            descricao: agendamentoSelecionado.descricao ?? '',
            data: agendamentoSelecionado.data?.slice(0, 10) ?? '',
            horario: agendamentoSelecionado.horario?.slice(0, 5) ?? '',
            status: agendamentoSelecionado.status ?? 'aguardando_sinal',
            pagamento_sinal: Boolean(agendamentoSelecionado.pagamento_sinal),
            valor_sinal: agendamentoSelecionado.valor_sinal ?? '',
        });

        setEditando(true);
    }

    function atualizarCampo(event) {
        const { name, value, type, checked } = event.target;

        setFormEdicao((anterior) => ({
            ...anterior,
            [name]: type === 'checkbox' ? checked : value,
        }));
    }

    async function salvarEdicao() {
        if (!agendamentoSelecionado || salvando) return;

        setSalvando(true);
        setErroEdicao('');

        try {
            const {
                data: { session },
                error: erroSessao,
            } = await supabase.auth.getSession();

            if (erroSessao || !session) {
                throw new Error('Sua sessão expirou. Entre novamente.');
            }

            let valorSinalNormalizado = null;
            if (formEdicao.valor_sinal !== '' && formEdicao.valor_sinal !== null) {
                const convertido = Number(formEdicao.valor_sinal);
                if (!Number.isFinite(convertido) || convertido < 0) {
                    throw new Error('Informe um valor de sinal válido.');
                }
                valorSinalNormalizado = convertido;
            }

            const resposta = await fetch(
                `${API_URL}/api/agendamentos/${agendamentoSelecionado.id}`,
                {
                    method: 'PATCH',
                    headers: {
                        'Content-Type': 'application/json',
                        Authorization: `Bearer ${session.access_token}`,
                    },
                    body: JSON.stringify({
                        ...formEdicao,
                        valor_sinal: valorSinalNormalizado,
                    }),
                }
            );

            const resultado = await resposta.json().catch(() => ({}));

            if (!resposta.ok) {
                throw new Error(
                    resultado.erro ||
                    resultado.mensagem ||
                    'Não foi possível atualizar o agendamento.'
                );
            }

            const atualizado = resultado.agendamento || {
                ...agendamentoSelecionado,
                ...formEdicao,
                valor_sinal: valorSinalNormalizado,
            };

            setAgendamentos((anteriores) =>
                anteriores.map((item) =>
                    item.id === atualizado.id ? atualizado : item
                )
            );

            if (agendamentoChamadaSelecionado?.id === atualizado.id) {
                setAgendamentoChamadaSelecionado(atualizado);
            }

            setAgendamentoSelecionado(atualizado);
            setEditando(false);
        } catch (erro) {
            setErroEdicao(erro.message || 'Erro ao salvar as alterações.');
        } finally {
            setSalvando(false);
        }
    }

    async function excluirAgendamento() {
        if (!agendamentoSelecionado || salvandoExclusao || etapaExclusao !== 2) return;

        setSalvandoExclusao(true);
        setErroExclusao('');

        try {
            const {
                data: { session },
                error: erroSessao,
            } = await supabase.auth.getSession();

            if (erroSessao || !session) {
                await supabase.auth.signOut();
                navigate('/LoginAdmin', { replace: true });
                return;
            }

            const resposta = await fetch(
                `${API_URL}/api/agendamentos/${agendamentoSelecionado.id}`,
                {
                    method: 'DELETE',
                    headers: {
                        Authorization: `Bearer ${session.access_token}`,
                    },
                }
            );

            const resultado = await resposta.json().catch(() => ({}));

            if (resposta.status === 401 || resposta.status === 403) {
                await supabase.auth.signOut();
                navigate('/LoginAdmin', { replace: true });
                return;
            }

            if (!resposta.ok) {
                throw new Error(
                    resultado.erro || 'Não foi possível excluir o agendamento.'
                );
            }

            const idExcluido = agendamentoSelecionado.id;

            setAgendamentos((anteriores) =>
                anteriores.filter((item) => item.id !== idExcluido)
            );

            if (agendamentoChamadaSelecionado?.id === idExcluido) {
                setAgendamentoChamadaSelecionado(null);
                setErroChamada('');
                setSucessoChamada('');
            }

            setAgendamentoSelecionado(null);
            setEtapaExclusao(0);
            setEditando(false);
        } catch (error) {
            setErroExclusao(error.message || 'Erro ao excluir o agendamento.');
        } finally {
            setSalvandoExclusao(false);
        }
    }

    const termoNormalizado = termoBuscaChamada.trim().toLocaleLowerCase('pt-BR');
    const termoNumerico = termoBuscaChamada.replace(/\D/g, '');

    const agendamentosEncontrados = termoNormalizado
        ? agendamentos.filter((agendamento) => {
            const nome = agendamento.clientes?.nome?.toLocaleLowerCase('pt-BR') || '';
            const whatsappNumerico = (agendamento.clientes?.whatsapp || '').replace(/\D/g, '');
            const idCliente = String(agendamento.cliente_id || agendamento.clientes?.id || '');

            return (
                nome.includes(termoNormalizado) ||
                (termoNumerico && whatsappNumerico.includes(termoNumerico)) ||
                idCliente.toLocaleLowerCase('pt-BR').includes(termoNormalizado)
            );
        })
        : [];

    function obterEstadoComparecimento(status) {
        if (status === 'concluido') return 'Sim';
        if (status === 'faltou') return 'Não';
        if (status === 'cancelado') return 'Não aplicável';
        return 'Pendente';
    }

    function obterEstadoAtendimento(status) {
        if (status === 'concluido') return 'Sim';
        if (status === 'faltou') return 'Não';
        if (status === 'cancelado') return 'Não aplicável';
        return 'Pendente';
    }

    async function atualizarPagamentoSinal(pagamentoSinal) {
        if (!agendamentoChamadaSelecionado || salvandoSinal) return;

        setSalvandoSinal(true);
        setErroChamada('');
        setSucessoChamada('');

        try {
            const {
                data: { session },
                error: erroSessao,
            } = await supabase.auth.getSession();

            if (erroSessao || !session) {
                await supabase.auth.signOut();
                navigate('/LoginAdmin', { replace: true });
                return;
            }

            const resposta = await fetch(
                `${API_URL}/api/agendamentos/${agendamentoChamadaSelecionado.id}/pagamento-sinal`,
                {
                    method: 'PATCH',
                    headers: {
                        'Content-Type': 'application/json',
                        Authorization: `Bearer ${session.access_token}`,
                    },
                    body: JSON.stringify({ pagamento_sinal: pagamentoSinal }),
                }
            );

            const resultado = await resposta.json().catch(() => ({}));

            if (resposta.status === 401 || resposta.status === 403) {
                await supabase.auth.signOut();
                navigate('/LoginAdmin', { replace: true });
                return;
            }

            if (!resposta.ok) {
                throw new Error(
                    resultado.erro || 'Não foi possível atualizar o pagamento do sinal.'
                );
            }

            const atualizado = resultado.agendamento;

            setAgendamentos((anteriores) =>
                anteriores.map((item) => (item.id === atualizado.id ? atualizado : item))
            );
            setAgendamentoChamadaSelecionado(atualizado);

            if (agendamentoSelecionado?.id === atualizado.id) {
                setAgendamentoSelecionado(atualizado);
            }

            setSucessoChamada('Pagamento do sinal atualizado.');
        } catch (error) {
            setErroChamada(error.message || 'Erro ao atualizar o pagamento do sinal.');
        } finally {
            setSalvandoSinal(false);
        }
    }

    useEffect(() => {
        let ativo = true;

        async function carregarAgendamentos() {
            setCarregando(true);
            setErro(null);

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

                const resposta = await fetch(
                    `${API_URL}/api/agendamentos`,
                    {
                        headers: {
                            Authorization: `Bearer ${session.access_token}`,
                        },
                    }
                );

                if (resposta.status === 401 || resposta.status === 403) {
                    await supabase.auth.signOut();
                    if (ativo) navigate('/LoginAdmin', { replace: true });
                    return;
                }

                if (!resposta.ok) {
                    throw new Error(
                        'Não foi possível carregar os agendamentos.'
                    );
                }

                const dados = await resposta.json();

                if (!Array.isArray(dados)) {
                    throw new Error(
                        'A API retornou uma lista de agendamentos inválida.'
                    );
                }

                if (ativo) {
                    setAgendamentos(dados);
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
            <main className="agendamentos-admin-page">
                <header className="agendamentos-admin-header">
                    <div>
                        <h1>Agendamentos</h1>
                        <p>
                            Consulte e acompanhe os horários do estúdio.
                        </p>
                    </div>
                </header>

                {!carregando && !erro && (
                    <section className="lista-chamada" aria-labelledby="lista-chamada-titulo">
                        <header className="lista-chamada-cabecalho">
                            <div>
                                <h2 id="lista-chamada-titulo">Lista de chamada</h2>
                                <p>Localize o cliente e selecione o agendamento que deseja conferir.</p>
                            </div>
                            <label className="lista-chamada-pesquisa">
                                <span>Pesquisar cliente</span>
                                <input
                                    type="search"
                                    value={termoBuscaChamada}
                                    onChange={(event) => {
                                        setTermoBuscaChamada(event.target.value);
                                        setAgendamentoChamadaSelecionado(null);
                                        setErroChamada('');
                                        setSucessoChamada('');
                                    }}
                                    placeholder="Nome, WhatsApp ou ID do cliente"
                                />
                            </label>
                        </header>

                        {termoNormalizado && (
                            <div className="lista-chamada-resultados" aria-live="polite">
                                {agendamentosEncontrados.length > 0 ? (
                                    <>
                                        <p className="lista-chamada-ajuda">
                                            {agendamentosEncontrados.length} agendamento(s) encontrado(s). Selecione uma sessão:
                                        </p>
                                        {agendamentosEncontrados.map((agendamento) => (
                                            <button
                                                className={`lista-chamada-resultado ${agendamentoChamadaSelecionado?.id === agendamento.id ? 'selecionado' : ''}`}
                                                type="button"
                                                key={agendamento.id}
                                                onClick={() => {
                                                    setAgendamentoChamadaSelecionado(agendamento);
                                                    setErroChamada('');
                                                    setSucessoChamada('');
                                                }}
                                            >
                                                <span>{agendamento.clientes?.nome || 'Cliente sem nome'}</span>
                                                <small>
                                                    {formatarData(agendamento.data)} às {agendamento.horario?.slice(0, 5) || '--:--'}
                                                    {' · '}Agendamento #{agendamento.id}
                                                </small>
                                            </button>
                                        ))}
                                    </>
                                ) : (
                                    <p className="lista-chamada-vazio">Nenhum agendamento encontrado para essa pesquisa.</p>
                                )}
                            </div>
                        )}

                        {agendamentoChamadaSelecionado && (
                            <div className="lista-chamada-ficha">
                                <div className="lista-chamada-identificacao">
                                    <p><strong>Cliente:</strong> {agendamentoChamadaSelecionado.clientes?.nome || 'Não informado'}</p>
                                    <p><strong>WhatsApp:</strong> {agendamentoChamadaSelecionado.clientes?.whatsapp || 'Não informado'}</p>
                                    <p><strong>ID do cliente:</strong> {agendamentoChamadaSelecionado.clientes?.id || agendamentoChamadaSelecionado.cliente_id || 'Não vinculado'}</p>
                                    <p><strong>Sessão:</strong> {formatarData(agendamentoChamadaSelecionado.data)} às {agendamentoChamadaSelecionado.horario?.slice(0, 5) || '--:--'} · Agendamento #{agendamentoChamadaSelecionado.id}</p>
                                </div>

                                <div className="lista-chamada-controles">
                                    <fieldset>
                                        <legend>Sinal pago?</legend>
                                        <div className="lista-chamada-opcoes">
                                            <button
                                                type="button"
                                                className={agendamentoChamadaSelecionado.pagamento_sinal ? 'ativo' : ''}
                                                aria-pressed={Boolean(agendamentoChamadaSelecionado.pagamento_sinal)}
                                                disabled={salvandoSinal}
                                                onClick={() => atualizarPagamentoSinal(true)}
                                            >
                                                Sim
                                            </button>
                                            <button
                                                type="button"
                                                className={!agendamentoChamadaSelecionado.pagamento_sinal ? 'ativo' : ''}
                                                aria-pressed={!agendamentoChamadaSelecionado.pagamento_sinal}
                                                disabled={salvandoSinal}
                                                onClick={() => atualizarPagamentoSinal(false)}
                                            >
                                                Não
                                            </button>
                                        </div>
                                    </fieldset>

                                    <div className="lista-chamada-estado">
                                        <span>Cliente compareceu?</span>
                                        <strong>{obterEstadoComparecimento(agendamentoChamadaSelecionado.status)}</strong>
                                    </div>

                                    <div className="lista-chamada-estado">
                                        <span>Atendimento realizado?</span>
                                        <strong>{obterEstadoAtendimento(agendamentoChamadaSelecionado.status)}</strong>
                                    </div>
                                </div>

                                {salvandoSinal && <p className="lista-chamada-mensagem">Atualizando pagamento...</p>}
                                {erroChamada && <p className="lista-chamada-erro" role="alert">{erroChamada}</p>}
                                {sucessoChamada && <p className="lista-chamada-sucesso" role="status">{sucessoChamada}</p>}
                            </div>
                        )}
                    </section>
                )}

                {carregando && (
                    <p role="status">Carregando agendamentos...</p>
                )}

                {!carregando && erro && (
                    <p role="alert">{erro}</p>
                )}

                {!carregando && !erro && agendamentos.length === 0 && (
                    <p>Nenhum agendamento encontrado.</p>
                )}

                {!carregando && !erro && agendamentos.length > 0 && (
                    <section
                        className="agendamentos-admin-grid"
                        aria-label="Lista de agendamentos"
                    >
                        {agendamentos.map((agendamento) => (
                            <article
                                className="agendamentos-admin-card"
                                key={agendamento.id}
                            >
                                <div className="agendamentos-admin-card-topo">
                                    <h2>{formatarData(agendamento.data)}</h2>

                                    <span className="agendamentos-admin-horario">
                                        {agendamento.horario?.slice(0, 5) || '--:--'}
                                    </span>
                                </div>

                                <p>
                                    <strong>Cliente:</strong>{' '}
                                    {agendamento.clientes?.nome || 'Não informado'}
                                </p>

                                <p>
                                    <strong>WhatsApp:</strong>{' '}
                                    {agendamento.clientes?.whatsapp || 'Não informado'}
                                </p>

                                <p>
                                    <strong>Status:</strong>{' '}
                                    {agendamento.status}
                                </p>

                                <div className="agendamentos-admin-card-btn">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setEditando(false);
                                            setErroEdicao('');
                                            setEtapaExclusao(0);
                                            setAgendamentoSelecionado(agendamento);
                                        }}
                                    >
                                        Mais detalhes
                                    </button>
                                </div>
                            </article>
                        ))}
                    </section>
                )}

                {agendamentoSelecionado && (
                    <div
                        className="agendamentos-admin-modal-overlay"
                        onClick={fecharModal}
                    >
                        <section
                            className="agendamentos-admin-modal"
                            role="dialog"
                            aria-modal="true"
                            aria-labelledby="agendamento-modal-titulo"
                            onClick={(event) => event.stopPropagation()}
                        >
                            <header className="agendamentos-admin-modal-header">
                                <h2 id="agendamento-modal-titulo">
                                    {etapaExclusao === 0 ? 'Detalhes do agendamento' : 'Excluir agendamento'}
                                </h2>

                                <button
                                    type="button"
                                    aria-label="Fechar detalhes"
                                    onClick={fecharModal}
                                    disabled={salvando || salvandoExclusao}
                                >
                                    ×
                                </button>
                            </header>

                            <div className="agendamentos-admin-modal-conteudo">
                                {etapaExclusao > 0 && (
                                    <div className="agendamentos-admin-exclusao-confirmacao">
                                        <p>
                                            {etapaExclusao === 1
                                                ? 'Você está prestes a excluir permanentemente este agendamento:'
                                                : 'Confirme pela segunda vez: esta exclusão é permanente e não poderá ser desfeita.'}
                                        </p>
                                        <p><strong>Cliente:</strong> {agendamentoSelecionado.clientes?.nome || 'Não informado'}</p>
                                        <p><strong>Data:</strong> {formatarData(agendamentoSelecionado.data)}</p>
                                        <p><strong>Horário:</strong> {agendamentoSelecionado.horario?.slice(0, 5) || 'Não informado'}</p>
                                        <p><strong>ID:</strong> #{agendamentoSelecionado.id}</p>
                                        {erroExclusao && (
                                            <p className="agendamentos-admin-exclusao-erro" role="alert">
                                                {erroExclusao}
                                            </p>
                                        )}
                                        {etapaExclusao === 2 && (
                                            <p className="agendamentos-admin-exclusao-alerta">
                                                As imagens de referência deste agendamento também serão removidas. O perfil do cliente e os demais agendamentos serão preservados.
                                            </p>
                                        )}
                                    </div>
                                )}

                                {etapaExclusao === 0 && editando && (
                                    <form
                                        className="agendamentos-admin-form-edicao"
                                        onSubmit={(event) => {
                                            event.preventDefault();
                                            salvarEdicao();
                                        }}
                                    >
                                        {erroEdicao && (
                                            <p className="agendamentos-admin-exclusao-erro" role="alert">
                                                {erroEdicao}
                                            </p>
                                        )}

                                        <label>
                                            Nome do cliente
                                            <input
                                                name="nome"
                                                value={formEdicao.nome}
                                                onChange={atualizarCampo}
                                                required
                                            />
                                        </label>

                                        <label>
                                            WhatsApp
                                            <input
                                                name="whatsapp"
                                                value={formEdicao.whatsapp}
                                                onChange={atualizarCampo}
                                                required
                                            />
                                        </label>

                                        <label>
                                            Arte
                                            <input
                                                name="arte"
                                                value={formEdicao.arte}
                                                onChange={atualizarCampo}
                                                required
                                            />
                                        </label>

                                        <label>
                                            Estilo
                                            <input
                                                name="estilo"
                                                value={formEdicao.estilo}
                                                onChange={atualizarCampo}
                                                required
                                            />
                                        </label>

                                        <label>
                                            Descrição
                                            <input
                                                name="descricao"
                                                value={formEdicao.descricao}
                                                onChange={atualizarCampo}
                                                required
                                            />
                                        </label>

                                        <label>
                                            Data
                                            <input
                                                name="data"
                                                type="date"
                                                value={formEdicao.data}
                                                onChange={atualizarCampo}
                                                required
                                            />
                                        </label>

                                        <label>
                                            Horário
                                            <input
                                                name="horario"
                                                type="time"
                                                value={formEdicao.horario}
                                                onChange={atualizarCampo}
                                                required
                                            />
                                        </label>

                                        <label>
                                            Status
                                            <select
                                                name="status"
                                                value={formEdicao.status}
                                                onChange={atualizarCampo}
                                            >
                                                <option value="aguardando_sinal">Aguardando sinal</option>
                                                <option value="confirmado">Confirmado</option>
                                                <option value="concluido">Concluído</option>
                                                <option value="faltou">Faltou</option>
                                                <option value="cancelado">Cancelado</option>
                                            </select>
                                        </label>

                                        <label>
                                            Valor do sinal (R$)
                                            <input
                                                name="valor_sinal"
                                                type="number"
                                                min="0"
                                                step="0.01"
                                                value={formEdicao.valor_sinal}
                                                onChange={atualizarCampo}
                                            />
                                        </label>

                                        <label>
                                            <input
                                                type="checkbox"
                                                name="pagamento_sinal"
                                                checked={Boolean(formEdicao.pagamento_sinal)}
                                                onChange={atualizarCampo}
                                            />
                                            Sinal pago
                                        </label>

                                        <div className="agendamentos-admin-form-acoes">
                                            <button
                                                type="submit"
                                                disabled={salvando}
                                            >
                                                {salvando ? 'Salvando...' : 'Salvar alterações'}
                                            </button>

                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setErroEdicao('');
                                                    setEditando(false);
                                                }}
                                                disabled={salvando}
                                            >
                                                Cancelar
                                            </button>
                                        </div>
                                    </form>
                                )}

                                {etapaExclusao === 0 && !editando && (
                                    <>
                                        <p>
                                            <strong>Data:</strong>{' '}
                                            {formatarData(agendamentoSelecionado.data)}
                                        </p>

                                        <p>
                                            <strong>Horário:</strong>{' '}
                                            {agendamentoSelecionado.horario?.slice(0, 5) || 'Não informado'}
                                        </p>

                                        <p>
                                            <strong>Cliente:</strong>{' '}
                                            {agendamentoSelecionado.clientes?.nome || 'Não informado'}
                                        </p>

                                        <p>
                                            <strong>WhatsApp:</strong>{' '}
                                            {agendamentoSelecionado.clientes?.whatsapp || 'Não informado'}
                                        </p>

                                        <p>
                                            <strong>Arte:</strong>{' '}
                                            {agendamentoSelecionado.arte || 'Não informada'}
                                        </p>

                                        <p>
                                            <strong>Estilo:</strong>{' '}
                                            {agendamentoSelecionado.estilo || 'Não informado'}
                                        </p>

                                        <p>
                                            <strong>Descrição:</strong>{' '}
                                            {agendamentoSelecionado.descricao || 'Sem descrição'}
                                        </p>

                                        <p>
                                            <strong>Status:</strong>{' '}
                                            {agendamentoSelecionado.status}
                                        </p>

                                        <p>
                                            <strong>Sinal pago:</strong>{' '}
                                            {agendamentoSelecionado.pagamento_sinal ? 'Sim' : 'Não'}
                                        </p>

                                        <p>
                                            <strong>Valor do sinal:</strong>{' '}
                                            {agendamentoSelecionado.valor_sinal != null
                                                ? Number(agendamentoSelecionado.valor_sinal)
                                                    .toLocaleString('pt-BR', {
                                                        style: 'currency',
                                                        currency: 'BRL',
                                                    })
                                                : 'Não informado'}
                                        </p>
                                    </>
                                )}
                            </div>

                            {etapaExclusao === 0 && !editando && (
                                <div className="agendamentos-admin-modal-acoes">
                                    <button
                                        type="button"
                                        onClick={iniciarEdicao}
                                    >
                                        Editar agendamento
                                    </button>
                                    <button
                                        type="button"
                                        className="agendamentos-admin-botao-excluir"
                                        onClick={() => {
                                            setErroExclusao('');
                                            setEtapaExclusao(1);
                                        }}
                                    >
                                        Excluir agendamento
                                    </button>
                                </div>
                            )}

                            {etapaExclusao > 0 && (
                                <div className="agendamentos-admin-exclusao-acoes">
                                    {etapaExclusao === 1 ? (
                                        <>
                                            <button
                                                type="button"
                                                onClick={() => setEtapaExclusao(0)}
                                                disabled={salvandoExclusao}
                                            >
                                                Cancelar
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setErroExclusao('');
                                                    setEtapaExclusao(2);
                                                }}
                                                disabled={salvandoExclusao}
                                            >
                                                Continuar
                                            </button>
                                        </>
                                    ) : (
                                        <>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setErroExclusao('');
                                                    setEtapaExclusao(1);
                                                }}
                                                disabled={salvandoExclusao}
                                            >
                                                Voltar
                                            </button>
                                            <button
                                                type="button"
                                                className="agendamentos-admin-botao-excluir"
                                                onClick={excluirAgendamento}
                                                disabled={salvandoExclusao}
                                            >
                                                {salvandoExclusao ? 'Excluindo...' : 'Excluir definitivamente'}
                                            </button>
                                        </>
                                    )}
                                </div>
                            )}
                        </section>
                    </div>
                )}
            </main>

                {/* // <IaAdminBotaoFlutuante modoInicial="resumo" /> */}

        </AdminLayout>
    );
}

export default AgendamentosAdmin;