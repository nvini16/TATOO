import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
    LayoutDashboard,
    CalendarDays,
    Image as ImageIcon,
    UserRound,
    CalendarClock,
    Clock3,
    ChevronRight,
    Settings,
    Pencil,
    Copy,
    Check,
    Sparkles
} from 'lucide-react';

import { supabase } from '../lib/supabase';
import IaClienteAssistente from '../components/ia/IaClienteAssistente';
import IaClienteBotaoFlutuante from '../components/ia/IaClienteBotaoFlutuante';
import '../styles/marsaliUser.css';
import '../styles/iaCliente.css';

const API_URL = import.meta.env.VITE_API_URL || '';

const abas = [
    { id: 'inicio', nome: 'Inicio', Icone: LayoutDashboard },
    { id: 'agenda', nome: 'Agenda', Icone: CalendarDays },
    { id: 'referencias', nome: 'Referências', Icone: ImageIcon },
    { id: 'assistente', nome: 'Assistente', Icone: Sparkles },
    { id: 'perfil', nome: 'Perfil', Icone: UserRound }
];

const STATUS_REFERENCIA_LABELS = {
    aguardando_sinal: 'Aguardando sinal',
    sinal_pago: 'Sinal pago',
    aguardando_confirmacao: 'Aguardando confirmação',
    confirmado: 'Confirmado',
    concluido: 'Concluído',
    cancelado: 'Cancelado',
    faltou: 'Não compareceu'
};

function normalizarReferencia(valor) {
    return String(valor ?? '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLocaleLowerCase('pt-BR')
        .replace(/\s+/g, ' ')
        .trim();
}

function dataLocalReferencia(valor) {
    if (!valor) return '';

    const data = new Date(valor);
    if (Number.isNaN(data.getTime())) return '';

    const ano = data.getFullYear();
    const mes = String(data.getMonth() + 1).padStart(2, '0');
    const dia = String(data.getDate()).padStart(2, '0');

    return `${ano}-${mes}-${dia}`;
}

function interpretarDataReferencia(termo) {
    const texto = termo.trim();
    let ano, mes, dia;

    if (/^\d{4}-\d{2}-\d{2}$/.test(texto)) {
        [ano, mes, dia] = texto.split('-').map(Number);
    } else if (/^\d{2}\/\d{2}\/\d{4}$/.test(texto)) {
        [dia, mes, ano] = texto.split('/').map(Number);
    } else {
        return null;
    }

    const data = new Date(Date.UTC(ano, mes - 1, dia));
    if (
        data.getUTCFullYear() !== ano ||
        data.getUTCMonth() !== mes - 1 ||
        data.getUTCDate() !== dia
    ) return null;

    return `${ano}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
}

function referenciaAtendeTermo(item, termo) {
    const busca = normalizarReferencia(termo);
    if (!busca) return true;

    const statusEncontrado = Object.entries(STATUS_REFERENCIA_LABELS).find(
        ([valor, label]) =>
            normalizarReferencia(valor) === busca ||
            normalizarReferencia(label) === busca
    );

    if (statusEncontrado) {
        return item.status === statusEncontrado[0];
    }

    const data = interpretarDataReferencia(termo);
    if (data) {
        return (
            dataLocalReferencia(item.criado_em) === data ||
            item.data === data
        );
    }

    const campos = [
        item.arte,
        item.estilo,
        item.status,
        STATUS_REFERENCIA_LABELS[item.status],
        item.criado_em,
        dataLocalReferencia(item.criado_em),
        item.data,
        item.horario
    ];

    return campos.some(campo =>
        normalizarReferencia(campo).includes(busca)
    );
}

function referenciaAtendeBusca(item, texto) {
    return texto
        .split('/')
        .map(termo => termo.trim())
        .filter(Boolean)
        .every(termo => referenciaAtendeTermo(item, termo));
}

function formatarDataBr(data) {
    if (!data) return 'Data não informada';
    const partes = String(data).slice(0, 10).split('-');
    if (partes.length !== 3) return 'Data não informada';
    const [ano, mes, dia] = partes;
    return `${dia}/${mes}/${ano}`;
}

async function obterTokenAtivo() {
    const {
        data: { session },
        error: erroSessao
    } = await supabase.auth.getSession();

    if (erroSessao) throw erroSessao;

    if (session?.access_token) {
        return session.access_token;
    }

    const {
        data: { session: sessaoAtualizada },
        error: erroRefresh
    } = await supabase.auth.refreshSession();

    if (erroRefresh) return null;
    return sessaoAtualizada?.access_token || null;
}

const FRASES_ESTUDIO = ['Meu estúdio', 'Seu estúdio'];

function TituloEstudioAnimado({ id }) {
    const [indiceFrase, setIndiceFrase] = useState(0);
    const [textoVisivel, setTextoVisivel] = useState(FRASES_ESTUDIO[0]);
    const [apagando, setApagando] = useState(false);

    useEffect(() => {
        const reduzMovimento =
            typeof window !== 'undefined' &&
            window.matchMedia('(prefers-reduced-motion: reduce)').matches;

        if (reduzMovimento) {
            setTextoVisivel(FRASES_ESTUDIO[0]);
            return;
        }

        const fraseAtual = FRASES_ESTUDIO[indiceFrase];
        let atraso = apagando ? 55 : 95;

        if (!apagando && textoVisivel === fraseAtual) {
            atraso = 1600;
        } else if (apagando && textoVisivel === '') {
            atraso = 350;
        }

        const timer = window.setTimeout(() => {
            if (!apagando && textoVisivel === fraseAtual) {
                setApagando(true);
            } else if (apagando && textoVisivel === '') {
                setApagando(false);
                setIndiceFrase(atual => (atual + 1) % FRASES_ESTUDIO.length);
            } else if (apagando) {
                setTextoVisivel(fraseAtual.slice(0, textoVisivel.length - 1));
            } else {
                setTextoVisivel(fraseAtual.slice(0, textoVisivel.length + 1));
            }
        }, atraso);

        return () => window.clearTimeout(timer);
    }, [indiceFrase, textoVisivel, apagando]);

    return (
        <h1 id={id} aria-label="Meu estúdio">
            <span aria-hidden="true">{textoVisivel}</span>
            <span className="mu-typewriter-cursor" aria-hidden="true">|</span>
        </h1>
    );
}

function MarsaliUser() {
    const [perfil, setPerfil] = useState(null);
    const [carregando, setCarregando] = useState(true);
    const [erro, setErro] = useState('');
    const [abaAtiva, setAbaAtiva] = useState('inicio');
    const [saindo, setSaindo] = useState(false);
    const [erroSaida, setErroSaida] = useState('');

    const [agendamentos, setAgendamentos] = useState([]);
    const [carregandoAgenda, setCarregandoAgenda] = useState(false);
    const [erroAgenda, setErroAgenda] = useState('');
    const [agendaCarregada, setAgendaCarregada] = useState(false);
    const [tentativaAgenda, setTentativaAgenda] = useState(0);

    const [referencias, setReferencias] = useState([]);
    const [carregandoReferencias, setCarregandoReferencias] = useState(false);
    const [erroReferencias, setErroReferencias] = useState('');
    const [referenciasCarregadas, setReferenciasCarregadas] = useState(false);
    const [tentativasReferencias, setTentativasReferencias] = useState(0);
    const [referenciaSelecionada, setReferenciaSelecionada] = useState(null);
    const [buscaReferencias, setBuscaReferencias] = useState('');
    const [estiloReferencia, setEstiloReferencia] = useState('');
    const [statusReferencia, setStatusReferencia] = useState('');
    const [envioInicio, setEnvioInicio] = useState('');
    const [envioFim, setEnvioFim] = useState('');
    const [dataAtendimentoReferencia, setDataAtendimentoReferencia] = useState('');
    const [ordemReferencias, setOrdemReferencias] = useState('recentes');

    const [editandoCampo, setEditandoCampo] = useState(null); // 'nome' | 'whatsapp' | null
    const [valorEdicao, setValorEdicao] = useState('');
    const [salvandoPerfil, setSalvandoPerfil] = useState(false);
    const [erroPerfil, setErroPerfil] = useState('');
    const [avisoPerfil, setAvisoPerfil] = useState('');

    const [campoCopiado, setCampoCopiado] = useState(null); // 'nome' | 'whatsapp' | null

    const location = useLocation();
    const navigate = useNavigate();

    const rotaAtual = `${location.pathname}${location.search}${location.hash}`;
    const estadoRetornoLogin = { from: rotaAtual };

    async function copiarCampoPerfil(campo, valor) {
        const texto = String(valor || '').trim();
        if (!texto) return;

        setErroPerfil('');

        try {
            if (navigator.clipboard && window.isSecureContext) {
                await navigator.clipboard.writeText(texto);
            } else {
                const areaTemporaria = document.createElement('textarea');
                areaTemporaria.value = texto;
                areaTemporaria.setAttribute('readonly', '');
                areaTemporaria.style.position = 'fixed';
                areaTemporaria.style.opacity = '0';
                document.body.appendChild(areaTemporaria);
                areaTemporaria.select();
                const copiou = document.execCommand('copy');
                document.body.removeChild(areaTemporaria);

                if (!copiou) {
                    throw new Error('Não foi possível copiar o texto.');
                }
            }

            setCampoCopiado(campo);
            setAvisoPerfil(
                campo === 'nome'
                    ? 'Nome copiado para a área de transferência.'
                    : 'WhatsApp copiado para a área de transferência.'
            );

            window.setTimeout(() => {
                setCampoCopiado(atual => (atual === campo ? null : atual));
            }, 1800);
        } catch (erroCopiar) {
            console.error('Erro ao copiar para a área de transferência:', erroCopiar);
            setErroPerfil('Não foi possível copiar para a área de transferência.');
        }
    }

    function iniciarEdicao(campo, valorAtual) {
        setErroPerfil('');
        setAvisoPerfil('');
        setEditandoCampo(campo);
        setValorEdicao(valorAtual || '');
    }

    function cancelarEdicao() {
        if (salvandoPerfil) return;
        setEditandoCampo(null);
        setValorEdicao('');
        setErroPerfil('');
    }

    async function salvarCampoPerfil(campo) {
        if (salvandoPerfil) return;

        const valorLimpo = valorEdicao.trim();

        if (campo === 'nome' && !valorLimpo) {
            setErroPerfil('O nome não pode ficar em branco.');
            return;
        }

        const whatsappNormalizado =
            campo === 'whatsapp' ? valorLimpo.replace(/\s+/g, ' ') : undefined;

        setSalvandoPerfil(true);
        setErroPerfil('');
        setAvisoPerfil('');

        try {
            const token = await obterTokenAtivo();
            if (!token) {
                throw new Error('Sua sessão expirou. Entre novamente.');
            }

            const payload =
                campo === 'nome'
                    ? { nome: valorLimpo }
                    : { whatsapp: whatsappNormalizado || null };

            const resposta = await fetch(`${API_URL}/api/cliente/perfil`, {
                method: 'PATCH',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify(payload)
            });

            const resultado = await resposta.json().catch(() => ({}));

            if (resposta.status === 401) {
                await supabase.auth.signOut({ scope: 'local' });
                throw new Error('Sua sessão expirou. Entre novamente.');
            }

            if (!resposta.ok) {
                throw new Error(
                    resultado.erro || 'Não foi possível salvar sua alteração.'
                );
            }

            const clienteAtualizado = resultado.cliente || {};

            setPerfil(atual => ({
                ...atual,
                ...clienteAtualizado,
                nome:
                    clienteAtualizado.nome ??
                    (campo === 'nome' ? valorLimpo : atual.nome),
                whatsapp:
                    clienteAtualizado.whatsapp !== undefined
                        ? clienteAtualizado.whatsapp
                        : campo === 'whatsapp'
                            ? whatsappNormalizado || null
                            : atual.whatsapp
            }));

            setEditandoCampo(null);
            setValorEdicao('');
            setAvisoPerfil(
                campo === 'nome'
                    ? 'Nome atualizado com sucesso.'
                    : 'WhatsApp atualizado com sucesso.'
            );
        } catch (erroSalvar) {
            console.error('Erro ao atualizar perfil:', erroSalvar);
            setErroPerfil(
                erroSalvar.message || 'Ocorreu um erro ao salvar seus dados.'
            );
        } finally {
            setSalvandoPerfil(false);
        }
    }

    useEffect(() => {
        let ativo = true;

        async function carregarPerfil(sessionOverride = null) {
            try {
                const token = sessionOverride?.access_token || await obterTokenAtivo();

                if (!token) {
                    if (ativo) {
                        setPerfil(null);
                        setErro('Você precisa entrar na sua conta para aceder a esta área.');
                    }
                    return;
                }

                const resposta = await fetch(
                    `${API_URL}/api/cliente/perfil`,
                    {
                        headers: {
                            Authorization: `Bearer ${token}`
                        }
                    }
                );

                const resultado = await resposta.json().catch(() => ({}));

                if (resposta.status === 401) {
                    await supabase.auth.signOut({ scope: 'local' });
                    if (ativo) {
                        setPerfil(null);
                        setErro('Sua sessão expirou. Entre novamente na sua conta.');
                    }
                    return;
                }

                if (!resposta.ok) {
                    throw new Error(
                        resultado.erro || 'Não tivemos sucesso em carregar seu perfil.'
                    );
                }

                if (ativo) {
                    setErro('');
                    setPerfil(resultado.cliente || null);
                }
            } catch (erroCarga) {
                console.error('Erro ao carregar MarsaliUser:', erroCarga);

                if (ativo) {
                    setErro(
                        erroCarga.message || 'Ocorreu um erro ao carregar sua conta.'
                    );
                }
            } finally {
                if (ativo) {
                    setCarregando(false);
                }
            }
        }

        void carregarPerfil();

        const {
            data: { subscription }
        } = supabase.auth.onAuthStateChange((evento, session) => {
            if (!ativo) return;

            if (evento === 'SIGNED_OUT') {
                setPerfil(null);
                setAgendamentos([]);
                setAgendaCarregada(false);
                setReferencias([]);
                setReferenciasCarregadas(false);
                setErro('Você precisa entrar na sua conta para aceder a esta área.');
                setCarregando(false);
                return;
            }

            if ((evento === 'SIGNED_IN' || evento === 'TOKEN_REFRESHED') && session) {
                void carregarPerfil(session);
            }
        });

        return () => {
            ativo = false;
            subscription.unsubscribe();
        };
    }, []);

    useEffect(() => {
        if (abaAtiva !== 'agenda' || agendaCarregada) return;

        let ativo = true;

        async function carregarAgenda() {
            setCarregandoAgenda(true);
            setErroAgenda('');

            try {
                const token = await obterTokenAtivo();

                if (!token) {
                    throw new Error('Sua sessão expirou. Entre novamente.');
                }

                const resposta = await fetch(
                    `${API_URL}/api/cliente/agendamentos`,
                    {
                        headers: {
                            Authorization: `Bearer ${token}`
                        }
                    }
                );

                const resultado = await resposta.json().catch(() => ({}));

                if (resposta.status === 401) {
                    await supabase.auth.signOut({ scope: 'local' });
                    throw new Error('Sua sessão expirou. Entre novamente.');
                }

                if (!resposta.ok) {
                    throw new Error(
                        resultado.erro || 'Não foi possível carregar sua agenda.'
                    );
                }

                if (ativo) {
                    setAgendamentos(Array.isArray(resultado.agendamentos) ? resultado.agendamentos : []);
                    setAgendaCarregada(true);
                }
            } catch (erroCargaAgenda) {
                console.error('Erro ao carregar agenda:', erroCargaAgenda);

                if (ativo) {
                    setErroAgenda(
                        erroCargaAgenda.message || 'Ocorreu um erro ao consultar sua agenda.'
                    );
                }
            } finally {
                if (ativo) {
                    setCarregandoAgenda(false);
                }
            }
        }

        void carregarAgenda();

        return () => {
            ativo = false;
        };
    }, [abaAtiva, agendaCarregada, tentativaAgenda]);

    useEffect(() => {
        if (abaAtiva !== 'referencias' || referenciasCarregadas) return;

        let ativo = true;

        async function carregarReferencias() {
            setCarregandoReferencias(true);
            setErroReferencias('');

            try {
                const token = await obterTokenAtivo();

                if (!token) {
                    throw new Error('Sua sessão expirou. Entre novamente.');
                }

                const resposta = await fetch(
                    `${API_URL}/api/cliente/referencias`,
                    {
                        headers: {
                            Authorization: `Bearer ${token}`
                        }
                    }
                );

                const resultado = await resposta.json().catch(() => ({}));

                if (resposta.status === 401) {
                    await supabase.auth.signOut({ scope: 'local' });
                    throw new Error('Sua sessão expirou. Entre novamente.');
                }

                if (!resposta.ok) {
                    throw new Error(
                        resultado.erro || 'Não foi possível carregar suas referências.'
                    );
                }

                if (ativo) {
                    setReferencias(Array.isArray(resultado.referencias) ? resultado.referencias : []);
                    setReferenciasCarregadas(true);
                }
            } catch (erroCargaRef) {
                console.error('Erro ao carregar referências:', erroCargaRef);

                if (ativo) {
                    setErroReferencias(
                        erroCargaRef.message || 'Ocorreu um erro ao carregar suas imagens.'
                    );
                }
            } finally {
                if (ativo) {
                    setCarregandoReferencias(false);
                }
            }
        }

        void carregarReferencias();

        return () => {
            ativo = false;
        };
    }, [abaAtiva, referenciasCarregadas, tentativasReferencias]);

    useEffect(() => {
        if (!referenciaSelecionada) return;

        function aoPressionarTecla(evento) {
            if (evento.key === 'Escape') {
                setReferenciaSelecionada(null);
            }
        }

        window.addEventListener('keydown', aoPressionarTecla);
        return () => window.removeEventListener('keydown', aoPressionarTecla);
    }, [referenciaSelecionada]);

    const estilosReferencia = useMemo(() => [...new Set(
        referencias.map(item => item.estilo).filter(Boolean)
    )].sort((a, b) => a.localeCompare(b, 'pt-BR')), [referencias]);

    const statusReferenciaDisponiveis = useMemo(() => [...new Set(
        referencias.map(item => item.status).filter(Boolean)
    )].sort((a, b) =>
        (STATUS_REFERENCIA_LABELS[a] || a).localeCompare(
            STATUS_REFERENCIA_LABELS[b] || b, 'pt-BR'
        )
    ), [referencias]);

    const referenciasFiltradas = useMemo(() => {
        const resultado = referencias.filter(item => {
            if (!referenciaAtendeBusca(item, buscaReferencias)) return false;

            if (
                estiloReferencia &&
                normalizarReferencia(item.estilo) !== normalizarReferencia(estiloReferencia)
            ) return false;

            if (statusReferencia && item.status !== statusReferencia) return false;

            const dataEnvio = dataLocalReferencia(item.criado_em);
            if (envioInicio && (!dataEnvio || dataEnvio < envioInicio)) return false;
            if (envioFim && (!dataEnvio || dataEnvio > envioFim)) return false;
            if (dataAtendimentoReferencia && item.data !== dataAtendimentoReferencia) return false;

            return true;
        });

        return resultado.sort((a, b) => {
            const dataA = new Date(a.criado_em || '').getTime();
            const dataB = new Date(b.criado_em || '').getTime();
            const validaA = Number.isFinite(dataA);
            const validaB = Number.isFinite(dataB);

            if (!validaA && !validaB) return 0;
            if (!validaA) return 1;
            if (!validaB) return -1;

            return ordemReferencias === 'antigas'
                ? dataA - dataB
                : dataB - dataA;
        });
    }, [
        referencias,
        buscaReferencias,
        estiloReferencia,
        statusReferencia,
        envioInicio,
        envioFim,
        dataAtendimentoReferencia,
        ordemReferencias
    ]);

    if (carregando) { 
        return (
            <main className="marsali-user-page mu-loading-page">
                <div
                    className="mu-loading-box"
                    role="status"
                    aria-live="polite"
                >
                    <div className="mu-loading-seal-wrapper" aria-hidden="true">
                        <span className="mu-loading-ring" />
                        <span className="mu-loading-seal">MT</span>
                    </div>

                    <span className="mu-loading-brand">MARSALI TATTOO</span>
                    <p className="mu-loading-text">Carregando seu estúdio...</p>
                </div>
            </main>
        );
    }

    if (erro) {
        const mensagemExibida = erro.replace(/\baceder\b/gi, 'acessar');

        return (
            <main className="marsali-user-page mu-auth-gate">
                <section className="mu-auth-card" aria-labelledby="mu-auth-title">
                    <header className="mu-auth-top">
                        <div className="mu-auth-seal" aria-hidden="true">MT</div>
                        <span className="mu-auth-brand">MARSALI TATTOO</span>
                        <TituloEstudioAnimado id="mu-auth-title" />
                    </header>

                    <div className="mu-auth-body">
                        <p className="mu-auth-message" role="alert">
                            {mensagemExibida}
                        </p>

                        <ul className="mu-auth-highlights">
                            <li>Acompanhe seus horários e status do sinal</li>
                            <li>Visualize suas imagens de referência enviadas</li>
                            <li>Atualize seu nome e WhatsApp de contato</li>
                        </ul>

                        <div className="mu-auth-actions">
                            <Link
                                className="mu-auth-primary-btn"
                                to="/LoginCliente"
                                state={estadoRetornoLogin}
                            >
                                Entrar na minha conta
                            </Link>

                            <div className="mu-auth-secondary-links">
                                <Link to="/Agendamento">Agendar horário</Link>
                                <Link to="/">Início</Link>
                            </div>
                        </div>
                    </div>
                </section>
            </main>
        );
    }

    if (!perfil) {
        return (
            <main className="marsali-user-page mu-auth-gate">
                <section className="mu-auth-card" aria-labelledby="mu-auth-title">
                    <header className="mu-auth-top">
                        <div className="mu-auth-seal" aria-hidden="true">MT</div>
                        <span className="mu-auth-brand">MARSALI TATTOO</span>
                        <h1 id="mu-auth-title">Meu estúdio</h1>
                    </header>

                    <div className="mu-auth-body">
                        <p className="mu-auth-message">
                            Não foi possível localizar seus dados no momento.
                        </p>

                        <div className="mu-auth-actions">
                            <Link
                                className="mu-auth-primary-btn"
                                to="/LoginCliente"
                                state={estadoRetornoLogin}
                            >
                                Entrar na minha conta
                            </Link>

                            <div className="mu-auth-secondary-links">
                                <Link to="/">Início</Link>
                            </div>
                        </div>
                    </div>
                </section>
            </main>
        );
    }

    if (!perfil) {
        return (
            <main className="marsali-user-page">
                <h1>Meu estúdio</h1>
                <p>Não foi possível localizar seus dados</p>
                <Link to="/">Início</Link>
            </main>
        );
    }

    const primeiroNome = perfil.nome?.trim().split(/\s+/)[0] || 'Cliente';

    const iniciais = perfil.nome
        ?.trim()
        .split(/\s+/)
        .slice(0, 2)
        .map(parte => parte[0])
        .join('')
        .toUpperCase() || 'C';

    async function sairDaConta() {
        setSaindo(true);
        setErroSaida('');

        try {
            const { error } = await supabase.auth.signOut({ scope: 'local' });
            if (error) throw error;
            navigate('/', { replace: true });
        } catch (erroSaidaConta) {
            console.error('Erro ao sair da conta:', erroSaidaConta);
            setErroSaida('Não foi possível encerrar sua sessão. Tente novamente.');
            setSaindo(false);
        }
    }

    function limparFiltrosReferencias() {
        setBuscaReferencias('');
        setEstiloReferencia('');
        setStatusReferencia('');
        setEnvioInicio('');
        setEnvioFim('');
        setDataAtendimentoReferencia('');
        setOrdemReferencias('recentes');
        setReferenciaSelecionada(null);
    }

    function abrirAba(aba) {
        setAbaAtiva(aba);
    }

    function renderizarConteudo() {
        switch (abaAtiva) {
            case 'agenda': {
                const statusAtivos = [
                    'aguardando_sinal',
                    'sinal_pago',
                    'aguardando_confirmacao',
                    'confirmado'
                ];

                const proximosAtendimentos = agendamentos.filter(
                    item => statusAtivos.includes(item.status)
                );

                const historico = agendamentos.filter(
                    item => !statusAtivos.includes(item.status)
                );

                function renderizarAgendamento(item) {
                    return (
                        <article
                            className="mu-profile-card"
                            key={item.id}
                        >
                            <div className="mu-profile-field">
                                <span>Trabalho</span>
                                <strong>{item.arte}</strong>
                            </div>

                            <div className="mu-profile-field">
                                <span>Estilo</span>
                                <strong>{item.estilo || 'Não informado'}</strong>
                            </div>

                            <div className="mu-profile-field">
                                <span>Data</span>
                                <strong>{formatarDataBr(item.data)}</strong>
                            </div>

                            <div className="mu-profile-field">
                                <span>Horário</span>
                                <strong>{item.horario?.slice(0, 5) || 'Não informado'}</strong>
                            </div>

                            <div className="mu-profile-field">
                                <span>Status</span>
                                <strong>{STATUS_REFERENCIA_LABELS[item.status] || 'Status desconhecido'}</strong>
                            </div>
                        </article>
                    );
                }

                return (
                    <section className="mu-section">
                        <div className="mu-section-heading">
                            <div>
                                <span className="mu-eyebrow">SEU ATENDIMENTO</span>
                                <h2>Minha agenda</h2>
                            </div>

                            <CalendarDays />
                        </div>

                        {carregandoAgenda && (
                            <p role="status">Carregando seus agendamentos...</p>
                        )}

                        {erroAgenda && (
                            <div role="alert">
                                <p>{erroAgenda}</p>

                                <button
                                    type="button"
                                    onClick={() => setTentativaAgenda(atual => atual + 1)}
                                >
                                    Tentar novamente
                                </button>
                            </div>
                        )}

                        {!carregandoAgenda && !erroAgenda && agendaCarregada && (
                            <>
                                <h3>Próximos atendimentos</h3>

                                {proximosAtendimentos.length > 0 ? (
                                    proximosAtendimentos.map(renderizarAgendamento)
                                ) : (
                                    <div className="mu-empty-state">
                                        <CalendarClock />
                                        <p>Você não possui próximos agendamentos.</p>
                                    </div>
                                )}

                                <h3>Histórico</h3>

                                {historico.length > 0 ? (
                                    historico.map(renderizarAgendamento)
                                ) : (
                                    <div className="mu-empty-state">
                                        <Clock3 />
                                        <p>Seus atendimentos anteriores aparecerão aqui.</p>
                                    </div>
                                )}
                            </>
                        )}
                    </section>
                );
            }

            case 'referencias':
                return (
                    <section className="mu-section">
                        <div className="mu-section-heading">
                            <div>
                                <span className="mu-eyebrow">SUA COLEÇÃO</span>
                                <h2>Minhas referências</h2>
                            </div>

                            <ImageIcon />
                        </div>

                        {carregandoReferencias && (
                            <p role="status">Carregando suas referências...</p>
                        )}

                        {erroReferencias && (
                            <div role="alert">
                                <p>{erroReferencias}</p>

                                <button
                                    type="button"
                                    onClick={() => {
                                        setReferenciasCarregadas(false);
                                        setTentativasReferencias(atual => atual + 1);
                                    }}
                                >
                                    Tentar novamente
                                </button>
                            </div>
                        )}

                        {!carregandoReferencias &&
                            !erroReferencias &&
                            referenciasCarregadas && (
                                <>
                                    <div className="mu-reference-filters">
                                        <label className="mu-reference-search">
                                            <span>Buscar referências</span>
                                            <input
                                                type="search"
                                                value={buscaReferencias}
                                                onChange={evento => setBuscaReferencias(evento.target.value)}
                                                placeholder="Ex.: dragão/old school/confirmado"
                                            />
                                        </label>

                                        <div className="mu-reference-filter-grid">
                                            <label>
                                                <span>Estilo</span>
                                                <select
                                                    value={estiloReferencia}
                                                    onChange={evento => setEstiloReferencia(evento.target.value)}
                                                >
                                                    <option value="">Todos os estilos</option>
                                                    {estilosReferencia.map(estilo => (
                                                        <option key={estilo} value={estilo}>{estilo}</option>
                                                    ))}
                                                </select>
                                            </label>

                                            <label>
                                                <span>Status</span>
                                                <select
                                                    value={statusReferencia}
                                                    onChange={evento => setStatusReferencia(evento.target.value)}
                                                >
                                                    <option value="">Todos os status</option>
                                                    {statusReferenciaDisponiveis.map(status => (
                                                        <option key={status} value={status}>
                                                            {STATUS_REFERENCIA_LABELS[status] || status}
                                                        </option>
                                                    ))}
                                                </select>
                                            </label>

                                            <fieldset className="mu-reference-period">
                                                <legend>Período de envio</legend>
                                                <label>
                                                    <span>De</span>
                                                    <input
                                                        type="date"
                                                        value={envioInicio}
                                                        max={envioFim || undefined}
                                                        onChange={evento => setEnvioInicio(evento.target.value)}
                                                    />
                                                </label>
                                                <label>
                                                    <span>Até</span>
                                                    <input
                                                        type="date"
                                                        value={envioFim}
                                                        min={envioInicio || undefined}
                                                        onChange={evento => setEnvioFim(evento.target.value)}
                                                    />
                                                </label>
                                            </fieldset>

                                            <label>
                                                <span>Data do atendimento</span>
                                                <input
                                                    type="date"
                                                    value={dataAtendimentoReferencia}
                                                    onChange={evento => setDataAtendimentoReferencia(evento.target.value)}
                                                />
                                            </label>
                                        </div>

                                        <div className="mu-reference-filter-actions">
                                            <label>
                                                <span>Ordenar por envio</span>
                                                <select
                                                    value={ordemReferencias}
                                                    onChange={evento => setOrdemReferencias(evento.target.value)}
                                                >
                                                    <option value="recentes">Mais recentes primeiro</option>
                                                    <option value="antigas">Mais antigas primeiro</option>
                                                </select>
                                            </label>

                                            <button
                                                type="button"
                                                onClick={limparFiltrosReferencias}
                                                disabled={
                                                    !buscaReferencias &&
                                                    !estiloReferencia &&
                                                    !statusReferencia &&
                                                    !envioInicio &&
                                                    !envioFim &&
                                                    !dataAtendimentoReferencia &&
                                                    ordemReferencias === 'recentes'
                                                }
                                            >
                                                Limpar filtros
                                            </button>
                                        </div>
                                    </div>

                                    {referencias.length > 0 ? (
                                        referenciasFiltradas.length > 0 ? (
                                            <>
                                                <p className="mu-reference-count" aria-live="polite">
                                                    {referenciasFiltradas.length === 1
                                                        ? '1 referência encontrada'
                                                        : `${referenciasFiltradas.length} referências encontradas`}
                                                </p>
                                                <div className="mu-reference-grid">
                                                    {referenciasFiltradas.map(item => (
                                                        <button
                                                            type="button"
                                                            className="mu-reference-item"
                                                            key={item.id}
                                                            onClick={() => setReferenciaSelecionada(item)}
                                                            aria-label={`Visualizar referência: ${item.arte || 'Imagem'}`}
                                                        >
                                                            <img
                                                                src={item.url}
                                                                alt={item.arte || 'Imagem de referência'}
                                                                loading="lazy"
                                                            />
                                                        </button>
                                                    ))}
                                                </div>
                                            </>
                                        ) : (
                                            <div className="mu-reference-no-results" role="status">
                                                Nenhuma referência corresponde aos critérios informados.
                                            </div>
                                        )
                                    ) : (
                                        <div className="mu-empty-state">
                                            <ImageIcon />
                                            <h3>Suas imagens</h3>
                                            <p>
                                                Suas imagens de referência aparecerão aqui
                                                quando você realizar um agendamento com anexos.
                                            </p>
                                        </div>
                                    )}
                                </>
                            )}

                        {referenciaSelecionada && (
                            <div
                                className="mu-reference-overlay"
                                onClick={(evento) => {
                                    if (evento.target === evento.currentTarget) {
                                        setReferenciaSelecionada(null);
                                    }
                                }}
                            >
                                <section
                                    className="mu-reference-viewer"
                                    role="dialog"
                                    aria-modal="true"
                                    aria-label="Detalhes da referência"
                                >
                                    <button
                                        type="button"
                                        className="mu-reference-close"
                                        onClick={() => setReferenciaSelecionada(null)}
                                        aria-label="Fechar visualização"
                                    >
                                        ×
                                    </button>

                                    <img
                                        src={referenciaSelecionada.url}
                                        alt={referenciaSelecionada.arte || 'Imagem de referência'}
                                    />

                                    <div className="mu-reference-details">
                                        <h3>
                                            {referenciaSelecionada.arte || 'Sem título'}
                                        </h3>

                                        <p>
                                            <strong>Enviada em:</strong>{' '}
                                            {referenciaSelecionada.criado_em
                                                ? new Date(referenciaSelecionada.criado_em)
                                                    .toLocaleString('pt-BR')
                                                : 'Não informado'}
                                        </p>

                                        <p>
                                            <strong>Estilo:</strong>{' '}
                                            {referenciaSelecionada.estilo || 'Não informado'}
                                        </p>

                                        <p>
                                            <strong>Data do atendimento:</strong>{' '}
                                            {referenciaSelecionada.data
                                                ? formatarDataBr(referenciaSelecionada.data)
                                                : 'Não informado'}
                                        </p>

                                        <p>
                                            <strong>Horário:</strong>{' '}
                                            {referenciaSelecionada.horario?.slice(0, 5) || 'Não informado'}
                                        </p>

                                        <p>
                                            <strong>Status:</strong>{' '}
                                            {STATUS_REFERENCIA_LABELS[referenciaSelecionada.status] || 'Não informado'}
                                        </p>
                                    </div>
                                </section>
                            </div>
                        )}
                    </section>
                );

            case 'assistente':
                return (
                    <section className="mu-section">
                        <div className="mu-section-heading">
                            <div>
                                <span className="mu-eyebrow">ATENDIMENTO INTELIGENTE</span>
                                <h2>Assistente do estúdio</h2>
                            </div>

                            <Sparkles />
                        </div>

                        <IaClienteAssistente
                            modoLayout="completo"
                            nomeCliente={primeiroNome}
                        />
                    </section>
                );

            case 'perfil':
                return (
                    <section className="mu-section">
                        <div className="mu-section-heading">
                            <div>
                                <span className="mu-eyebrow">SUA CONTA</span>
                                <h2>Seus dados</h2>
                            </div>

                            <Settings />
                        </div>

                        <div className="mu-profile-card">
                            <div className="mu-profile-field">
                                <span>Nome</span>
                                {editandoCampo === 'nome' ? (
                                    <div className="mu-inline-edit">
                                        <input
                                            type="text"
                                            value={valorEdicao}
                                            onChange={e => setValorEdicao(e.target.value)}
                                            disabled={salvandoPerfil}
                                            maxLength={100}
                                            aria-label="Editar nome"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => salvarCampoPerfil('nome')}
                                            disabled={salvandoPerfil}
                                        >
                                            {salvandoPerfil ? 'Salvando...' : 'Salvar'}
                                        </button>
                                        <button
                                            type="button"
                                            onClick={cancelarEdicao}
                                            disabled={salvandoPerfil}
                                        >
                                            Cancelar
                                        </button>
                                    </div>
                                ) : (
                                    <div className="mu-field-row">
                                        <strong>{perfil.nome}</strong>
                                        <div className="mu-field-actions">
                                            <button
                                                type="button"
                                                className={`mu-action-icon-btn ${campoCopiado === 'nome' ? 'is-copied' : ''}`}
                                                onClick={() => copiarCampoPerfil('nome', perfil.nome)}
                                                disabled={salvandoPerfil || !perfil.nome}
                                                aria-label={campoCopiado === 'nome' ? 'Nome copiado' : 'Copiar nome'}
                                                title={campoCopiado === 'nome' ? 'Copiado!' : 'Copiar nome'}
                                            >
                                                {campoCopiado === 'nome' ? <Check size={16} /> : <Copy size={16} />}
                                            </button>

                                            <button
                                                type="button"
                                                className="mu-edit-icon-btn"
                                                onClick={() => iniciarEdicao('nome', perfil.nome)}
                                                disabled={salvandoPerfil}
                                                aria-label="Editar nome"
                                                title="Editar nome"
                                            >
                                                <Pencil size={16} />
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </div>

                            <div className="mu-profile-field">
                                <span>WhatsApp</span>
                                {editandoCampo === 'whatsapp' ? (
                                    <div className="mu-inline-edit">
                                        <input
                                            type="tel"
                                            value={valorEdicao}
                                            onChange={e => setValorEdicao(e.target.value)}
                                            placeholder="(13) 99999-9999"
                                            disabled={salvandoPerfil}
                                            maxLength={25}
                                            aria-label="Editar WhatsApp"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => salvarCampoPerfil('whatsapp')}
                                            disabled={salvandoPerfil}
                                        >
                                            {salvandoPerfil ? 'Salvando...' : 'Salvar'}
                                        </button>
                                        <button
                                            type="button"
                                            onClick={cancelarEdicao}
                                            disabled={salvandoPerfil}
                                        >
                                            Cancelar
                                        </button>
                                    </div>
                                ) : (
                                    <div className="mu-field-row">
                                        <strong>{perfil.whatsapp || 'Não informado'}</strong>
                                        <div className="mu-field-actions">
                                            <button
                                                type="button"
                                                className={`mu-action-icon-btn ${campoCopiado === 'whatsapp' ? 'is-copied' : ''}`}
                                                onClick={() => copiarCampoPerfil('whatsapp', perfil.whatsapp)}
                                                disabled={salvandoPerfil || !perfil.whatsapp}
                                                aria-label={campoCopiado === 'whatsapp' ? 'WhatsApp copiado' : 'Copiar WhatsApp'}
                                                title={perfil.whatsapp ? (campoCopiado === 'whatsapp' ? 'Copiado!' : 'Copiar WhatsApp') : 'WhatsApp não informado'}
                                            >
                                                {campoCopiado === 'whatsapp' ? <Check size={16} /> : <Copy size={16} />}
                                            </button>

                                            <button
                                                type="button"
                                                className="mu-edit-icon-btn"
                                                onClick={() => iniciarEdicao('whatsapp', perfil.whatsapp)}
                                                disabled={salvandoPerfil}
                                                aria-label="Editar WhatsApp"
                                                title="Editar WhatsApp"
                                            >
                                                <Pencil size={16} />
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </div>

                            {avisoPerfil && (
                                <p className="mu-profile-success" role="status">{avisoPerfil}</p>
                            )}

                            {erroPerfil && (
                                <p className="mu-profile-error" role="alert">{erroPerfil}</p>
                            )}

                            {erroSaida && (
                                <p className="mu-logout-error" role="alert">{erroSaida}</p>
                            )}

                            <button
                                type="button"
                                className="mu-logout-button"
                                onClick={sairDaConta}
                                disabled={saindo || salvandoPerfil}
                            >
                                {saindo ? 'Saindo...' : 'Sair da conta'}
                            </button>
                        </div>
                    </section>
                );

            default:
                return (
                    <section className="mu-section">
                        <div className="mu-welcome">
                            <span className="mu-eyebrow">ÁREA DO CLIENTE</span>

                            <h2>Olá, {primeiroNome}!</h2>
                            <p>
                                Acompanhe seus atendimentos e organize suas referências em um só lugar.
                            </p>
                        </div>

                        <div className="mu-dashboard-grid">
                            <button
                                type="button"
                                className="mu-dashboard-card"
                                onClick={() => abrirAba('agenda')}
                            >
                                <span className="mu-card-icon">
                                    <CalendarDays />
                                </span>

                                <span className="mu-card-title">
                                    Minha agenda
                                </span>

                                <span className="mu-card-description">
                                    Consulte seus atendimentos
                                </span>

                                <ChevronRight className="mu-card-arrow" />
                            </button>

                            <button
                                type="button"
                                className="mu-dashboard-card"
                                onClick={() => abrirAba('agenda')}
                            >
                                <span className="mu-card-icon">
                                    <Clock3 />
                                </span>

                                <span className="mu-card-title">
                                    Próximo atendimento
                                </span>

                                <span className="mu-card-description">
                                    Acompanhe seu próximo horário
                                </span>

                                <ChevronRight className="mu-card-arrow" />
                            </button>

                            <button
                                type="button"
                                className="mu-dashboard-card"
                                onClick={() => abrirAba('referencias')}
                            >
                                <span className="mu-card-icon">
                                    <ImageIcon />
                                </span>

                                <span className="mu-card-title">
                                    Referências
                                </span>

                                <span className="mu-card-description">
                                    Suas imagens e inspirações
                                </span>

                                <ChevronRight className="mu-card-arrow" />
                            </button>

                            <button
                                type="button"
                                className="mu-dashboard-card"
                                onClick={() => abrirAba('assistente')}
                            >
                                <span className="mu-card-icon">
                                    <Sparkles />
                                </span>

                                <span className="mu-card-title">
                                    Assistente
                                </span>

                                <span className="mu-card-description">
                                    Dúvidas, cuidados e ideias de tattoo
                                </span>

                                <ChevronRight className="mu-card-arrow" />
                            </button>

                            <button
                                type="button"
                                className="mu-dashboard-card"
                                onClick={() => abrirAba('perfil')}
                            >
                                <span className="mu-card-icon">
                                    <UserRound />
                                </span>

                                <span className="mu-card-title">
                                    Meu perfil
                                </span>

                                <span className="mu-card-description">
                                    Consulte seus dados pessoais
                                </span>

                                <ChevronRight className="mu-card-arrow" />
                            </button>
                        </div>
                    </section>
                );
        }
    }

    return (
        <main className="marsali-user-page">
            <header className="mu-header">
                <div className="mu-header-content">
                    <div className="mu-avatar" aria-hidden="true">
                        {iniciais}
                    </div>

                    <div className="mu-header-info">
                        <span className="mu-header-label">MARSALI TATTOO</span>
                        <h1>{perfil.nome}</h1>
                        <p>{perfil.whatsapp || 'WhatsApp não informado'}</p>
                    </div>
                </div>

                <div className="mu-header-link">
                    <Link to="/">Início</Link>
                </div>
            </header>

            <div className="mu-container">
                <nav className="mu-tabs" aria-label="Sessão da área do cliente">
                    {abas.map(({ id, nome, Icone }) => (
                        <button
                            key={id}
                            type="button"
                            className={`mu-tab ${abaAtiva === id ? 'active' : ''}`}
                            onClick={() => abrirAba(id)}
                            aria-current={abaAtiva === id ? 'page' : undefined}
                        >
                            <Icone />

                            <span>{nome}</span>
                        </button>
                    ))}
                </nav>

                <div
                    className="mu-content"
                    key={abaAtiva}
                >
                    {renderizarConteudo()}
                </div>

                <footer className="mu-footer" />
            </div>

            <IaClienteBotaoFlutuante
                abaAtiva={abaAtiva}
                onSelecionarAba={abrirAba}
            />
        </main>
    );
}

export default MarsaliUser;