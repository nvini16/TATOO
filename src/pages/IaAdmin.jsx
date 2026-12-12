import { useEffect, useId, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowUp, ImagePlus, Sparkles, Trash2, X } from 'lucide-react';
import AdminLayout from '../components/AdminLayout';
import Alert from '../components/Alert';
import { supabase } from '../lib/supabase';
import logoEstudio from '../assets/logo/marsali-tatoo-logo-fundo-none.png';
import '../styles/iaAnalise.css';

const API_URL = import.meta.env.VITE_API_URL || '';
const CHAVE_HISTORICO_ADMIN = 'mt_ia_pagina_admin_v1';

const SUGESTOES_RAPIDAS = [
    'Resuma os agendamentos da semana e sinais pendentes.',
    'Quais clientes tiveram maior recorrência ou pendências?',
    'Sugira melhorias para a gestão de trabalhos e agenda do estúdio.',
    'Crie um trabalho no portfólio com a imagem anexada.',
];

function carregarHistoricoPagina() {
    try {
        const bruto = window.localStorage.getItem(CHAVE_HISTORICO_ADMIN);
        if (!bruto) return [];
        const parsed = JSON.parse(bruto);
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
}

function salvarHistoricoPagina(lista) {
    try {
        const serializavel = lista.map((msg) => {
            if (!msg?.acaoProposta) return msg;
            const { arquivoImagem: _arquivoImagem, ...acaoLimpa } = msg.acaoProposta;
            return { ...msg, acaoProposta: acaoLimpa };
        });
        window.localStorage.setItem(
            CHAVE_HISTORICO_ADMIN,
            JSON.stringify(serializavel.slice(-80))
        );
    } catch {
        // Ignora erro de storage
    }
}

function formatarInline(linha, chavePrefixo) {
    const partes = linha.split(/(\*\*[^*]+\*\*)/g);
    return partes.map((parte, idx) => {
        if (/^\*\*[^*]+\*\*$/.test(parte)) {
            return <strong key={`${chavePrefixo}-b-${idx}`}>{parte.slice(2, -2)}</strong>;
        }
        return <span key={`${chavePrefixo}-t-${idx}`}>{parte}</span>;
    });
}

function renderizarMarkdownSimples(texto) {
    if (!texto) return null;

    const linhas = String(texto).split('\n');
    const elementos = [];
    let listaItens = [];

    function fecharLista(chave) {
        if (listaItens.length > 0) {
            elementos.push(
                <ul key={chave} className="ia-analise-lista">
                    {listaItens.map((item, i) => (
                        <li key={`${chave}-li-${i}`}>{formatarInline(item, `${chave}-${i}`)}</li>
                    ))}
                </ul>
            );
            listaItens = [];
        }
    }

    linhas.forEach((linhaBruta, idx) => {
        const linha = linhaBruta.trim();

        if (!linha) {
            fecharLista(`ul-${idx}`);
            return;
        }

        if (/^---+$/.test(linha)) {
            fecharLista(`ul-${idx}`);
            elementos.push(<hr key={`hr-${idx}`} className="ia-analise-divisor" />);
            return;
        }

        const matchTitulo = linha.match(/^#{1,3}\s+(.*)$/);
        if (matchTitulo) {
            fecharLista(`ul-${idx}`);
            elementos.push(
                <h4 key={`h-${idx}`} className="ia-analise-titulo">
                    {formatarInline(matchTitulo[1], `h-${idx}`)}
                </h4>
            );
            return;
        }

        const matchLista = linha.match(/^[-*]\s+(.*)$/);
        if (matchLista) {
            listaItens.push(matchLista[1]);
            return;
        }

        fecharLista(`ul-${idx}`);
        elementos.push(
            <p key={`p-${idx}`} className="ia-analise-paragrafo">
                {formatarInline(linha, `p-${idx}`)}
            </p>
        );
    });

    fecharLista('ul-final');
    return elementos;
}

function IaAdmin() {
    const navigate = useNavigate();
    const perguntaId = useId();
    const fimChatRef = useRef(null);
    const carrosselSugestoesRef = useRef(null);
    const inputArquivoRef = useRef(null);
    const previewUrlRef = useRef(null);

    const [verificandoSessao, setVerificandoSessao] = useState(true);
    const [pergunta, setPergunta] = useState('');
    const [mensagens, setMensagens] = useState(() => carregarHistoricoPagina());
    const [carregando, setCarregando] = useState(false);
    const [alerta, setAlerta] = useState(null);
    const [copiadoId, setCopiadoId] = useState(null);
    const [confirmandoLimpeza, setConfirmandoLimpeza] = useState(false);
    const [executandoAcaoId, setExecutandoAcaoId] = useState(null);
    const [imagemArquivo, setImagemArquivo] = useState(null);
    const [imagemPreview, setImagemPreview] = useState(null);

    const FRASES_BOAS_VINDAS = [
    'Escolha uma sugestão abaixo ou escreva uma pergunta sobre o estúdio.',
    'Consulte agendamentos da semana, sinais pendentes e clientes recorrentes.',
    'Peça para cadastrar clientes, atualizar sinais ou criar trabalhos no portfólio.',
];

    const [fraseExibida, setFraseExibida] = useState('');

useEffect(() => {
    if (mensagens.length > 0 || verificandoSessao) {
        setFraseExibida('');
        return;
    }

    let indiceFrase = 0;
    let indiceLetra = 0;
    let apagando = false;
    let timerId = null;

    function tick() {
        const fraseAtual = FRASES_BOAS_VINDAS[indiceFrase];

        if (!apagando) {
            indiceLetra += 1;
            setFraseExibida(fraseAtual.slice(0, indiceLetra));

            if (indiceLetra >= fraseAtual.length) {
                apagando = true;
                timerId = window.setTimeout(tick, 2200);
                return;
            }
            timerId = window.setTimeout(tick, 34);
        } else {
            indiceLetra -= 1;
            setFraseExibida(fraseAtual.slice(0, Math.max(0, indiceLetra)));

            if (indiceLetra <= 0) {
                apagando = false;
                indiceFrase = (indiceFrase + 1) % FRASES_BOAS_VINDAS.length;
                timerId = window.setTimeout(tick, 320);
                return;
            }
            timerId = window.setTimeout(tick, 18);
        }
    }

    timerId = window.setTimeout(tick, 250);

    return () => {
        window.clearTimeout(timerId);
    };
}, [mensagens.length, verificandoSessao]);

    useEffect(() => {
        if (verificandoSessao) return;

        const trilho = carrosselSugestoesRef.current;
        if (!trilho || carregando) return;

        let pausado = false;

        function aoEntrar() {
            pausado = true;
        }

        function aoSair() {
            pausado = false;
        }

        trilho.addEventListener('mouseenter', aoEntrar);
        trilho.addEventListener('mouseleave', aoSair);
        trilho.addEventListener('focusin', aoEntrar);
        trilho.addEventListener('focusout', aoSair);

        const intervalo = window.setInterval(() => {
            if (pausado || !carrosselSugestoesRef.current) return;

            const el = carrosselSugestoesRef.current;
            const metade = el.scrollWidth / 2;
            if (metade <= el.clientWidth) return;

            if (el.scrollLeft >= metade - 4) {
                el.style.scrollBehavior = 'auto';
                el.scrollLeft = 0;
                void el.offsetWidth;
                el.style.scrollBehavior = 'smooth';
            }

            const botoes = Array.from(el.querySelectorAll('.ia-admin-sugestao-btn'));
            const proximoBotao = botoes.find((btn) => btn.offsetLeft > el.scrollLeft + 8);

            if (proximoBotao) {
                el.scrollTo({
                    left: proximoBotao.offsetLeft,
                    behavior: 'smooth',
                });
            } else {
                el.style.scrollBehavior = 'auto';
                el.scrollLeft = 0;
                el.style.scrollBehavior = 'smooth';
            }
        }, 2600);

        return () => {
            window.clearInterval(intervalo);
            trilho.removeEventListener('mouseenter', aoEntrar);
            trilho.removeEventListener('mouseleave', aoSair);
            trilho.removeEventListener('focusin', aoEntrar);
            trilho.removeEventListener('focusout', aoSair);
        };
    }, [carregando, verificandoSessao]);

    useEffect(() => {
        let ativo = true;

        async function verificarAcessoAdmin() {
            try {
                const {
                    data: { session },
                    error,
                } = await supabase.auth.getSession();

                if (error || !session?.access_token) {
                    await supabase.auth.signOut();
                    if (ativo) navigate('/LoginAdmin', { replace: true });
                    return;
                }

                const resposta = await fetch(`${API_URL}/api/admin/verify`, {
                    headers: {
                        Authorization: `Bearer ${session.access_token}`,
                    },
                });

                if (resposta.status === 401 || resposta.status === 403) {
                    await supabase.auth.signOut();
                    if (ativo) navigate('/LoginAdmin', { replace: true });
                    return;
                }
            } catch {
                // Se falhar a rede na verificação prévia, as chamadas seguintes continuam protegidas no backend
            } finally {
                if (ativo) {
                    setVerificandoSessao(false);
                }
            }
        }

        void verificarAcessoAdmin();

        return () => {
            ativo = false;
        };
    }, [navigate]);

    function atualizarMensagens(updater) {
        setMensagens((anterior) => {
            const proximas = typeof updater === 'function' ? updater(anterior) : updater;
            salvarHistoricoPagina(proximas);
            return proximas;
        });
    }

    function limparPreviewAtual() {
        if (previewUrlRef.current) {
            URL.revokeObjectURL(previewUrlRef.current);
            previewUrlRef.current = null;
        }
    }

    function removerImagemAnexada() {
        limparPreviewAtual();
        setImagemArquivo(null);
        setImagemPreview(null);
        if (inputArquivoRef.current) {
            inputArquivoRef.current.value = '';
        }
    }

    function aoSelecionarImagem(event) {
        const arquivo = event.target.files?.[0] || null;
        if (!arquivo) {
            removerImagemAnexada();
            return;
        }

        if (!arquivo.type.startsWith('image/')) {
            setAlerta({
                tipo: 'aviso',
                titulo: 'Arquivo inválido',
                mensagem: 'Selecione um arquivo de imagem válido.',
            });
            event.target.value = '';
            return;
        }

        limparPreviewAtual();
        const novaUrl = URL.createObjectURL(arquivo);
        previewUrlRef.current = novaUrl;
        setImagemArquivo(arquivo);
        setImagemPreview(novaUrl);
    }

    useEffect(() => {
        return () => limparPreviewAtual();
    }, []);

    useEffect(() => {
        fimChatRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, [mensagens, carregando]);

    if (verificandoSessao) {
    return (
        <AdminLayout>
            <section className="ia-admin-pagina ia-admin-loading-page">
                <div
                    className="ia-admin-loading-box"
                    role="status"
                    aria-live="polite"
                >
                    <div className="ia-admin-loading-seal-wrap" aria-hidden="true">
                        <span className="ia-admin-loading-ring" />
                        <span className="ia-admin-loading-seal">MT</span>
                    </div>

                    <span className="ia-admin-loading-brand">MARSALI TATTOO</span>
                    <p className="ia-admin-loading-text">Verificando acesso...</p>
                </div>
            </section>
        </AdminLayout>
    );
}

    async function enviarConsulta(textoEntrada) {
        if (carregando) return;

        const textoLimpo = String(textoEntrada || '').trim();
        if (!textoLimpo) {
            setAlerta({
                tipo: 'aviso',
                titulo: 'Campo vazio',
                mensagem: 'Digite uma pergunta ou instrução para a IA.',
            });
            return;
        }

        setCarregando(true);
        setAlerta(null);

        const arquivoAtual = imagemArquivo;
        const nomeArquivoAtual = imagemArquivo?.name || null;

        atualizarMensagens((prev) => [
            ...prev,
            {
                id: `u-${Date.now()}`,
                autor: 'admin',
                texto: textoLimpo,
                nomeArquivo: nomeArquivoAtual,
                geradoEm: new Date().toISOString(),
            },
        ]);
        setPergunta('');

        try {
            const {
                data: { session },
                error: erroSessao,
            } = await supabase.auth.getSession();

            if (erroSessao || !session?.access_token) {
                throw new Error('Sessão inválida ou expirada. Faça login novamente.');
            }

            const respostaHttp = await fetch(`${API_URL}/api/ia/analise`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${session.access_token}`,
                },
                body: JSON.stringify({
                    pergunta: textoLimpo,
                    clienteId: null,
                    temImagemAnexada: Boolean(arquivoAtual),
                }),
            });

            if (respostaHttp.status === 401 || respostaHttp.status === 403) {
                await supabase.auth.signOut();
                navigate('/LoginAdmin', { replace: true });
                return;
            }

            const dados = await respostaHttp.json().catch(() => ({}));

            if (!respostaHttp.ok) {
                throw new Error(dados?.erro || 'Não foi possível obter a análise da IA.');
            }

            let acaoFinal = dados.acaoProposta || null;
            if (acaoFinal && acaoFinal.tipo === 'CRIAR_TRABALHO' && arquivoAtual instanceof File) {
                acaoFinal = {
                    ...acaoFinal,
                    arquivoImagem: arquivoAtual,
                    nomeArquivo: arquivoAtual.name,
                };
            }

            atualizarMensagens((prev) => [
                ...prev,
                {
                    id: `ia-${Date.now() + 1}`,
                    autor: 'ia',
                    texto: dados.resposta || '',
                    acaoProposta: acaoFinal,
                    geradoEm: dados.geradoEm || new Date().toISOString(),
                },
            ]);

            removerImagemAnexada();
        } catch (err) {
            setAlerta({
                tipo: 'erro',
                titulo: 'Erro na análise',
                mensagem: err.message || 'Erro ao consultar a IA.',
            });
        } finally {
            setCarregando(false);
        }
    }

    async function executarAcaoProposta(msgId, acao) {
        if (!acao || executandoAcaoId) return;

        setExecutandoAcaoId(msgId);
        setAlerta(null);

        try {
            const {
                data: { session },
                error: erroSessao,
            } = await supabase.auth.getSession();

            if (erroSessao || !session?.access_token) {
                throw new Error('Sessão inválida ou expirada. Faça login novamente.');
            }

            const opcoes = {
                method: acao.metodo,
                headers: {
                    Authorization: `Bearer ${session.access_token}`,
                },
            };

            if (acao.tipo === 'CRIAR_TRABALHO' || acao.arquivoImagem instanceof File) {
                if (!(acao.arquivoImagem instanceof File)) {
                    throw new Error('Anexe uma imagem no chat antes de confirmar a criação do trabalho.');
                }

                const formData = new FormData();
                formData.append('imagem', acao.arquivoImagem);
                if (acao.payload?.titulo) formData.append('titulo', String(acao.payload.titulo));
                if (acao.payload?.categoria) formData.append('categoria', String(acao.payload.categoria));
                if (
                    acao.payload?.ordem !== undefined &&
                    acao.payload?.ordem !== null &&
                    acao.payload?.ordem !== ''
                ) {
                    formData.append('ordem', String(acao.payload.ordem));
                }
                opcoes.body = formData;
            } else if (acao.metodo !== 'DELETE' && acao.payload) {
                opcoes.headers['Content-Type'] = 'application/json';
                opcoes.body = JSON.stringify(acao.payload);
            }

            const respostaHttp = await fetch(`${API_URL}${acao.endpoint}`, opcoes);

            if (respostaHttp.status === 401 || respostaHttp.status === 403) {
                await supabase.auth.signOut();
                navigate('/LoginAdmin', { replace: true });
                return;
            }

            const dados = await respostaHttp.json().catch(() => ({}));

            if (!respostaHttp.ok) {
                throw new Error(dados?.erro || 'Não foi possível executar a ação.');
            }

            atualizarMensagens((prev) => [
                ...prev.map((item) =>
                    item.id === msgId
                        ? { ...item, acaoProposta: { ...item.acaoProposta, executada: true } }
                        : item
                ),
                {
                    id: `ia-ok-${Date.now()}`,
                    autor: 'ia',
                    texto: `Ação **${acao.titulo}** executada com sucesso.`,
                    geradoEm: new Date().toISOString(),
                },
            ]);

            setAlerta({
                tipo: 'sucesso',
                titulo: 'Ação concluída',
                mensagem: `${acao.titulo} executada com sucesso.`,
            });
        } catch (err) {
            setAlerta({
                tipo: 'erro',
                titulo: 'Falha ao executar ação',
                mensagem: err.message || 'Erro ao executar a ação.',
            });
        } finally {
            setExecutandoAcaoId(null);
        }
    }

    async function copiarTexto(idMsg, texto) {
        if (!texto) return;
        try {
            if (navigator.clipboard && window.isSecureContext) {
                await navigator.clipboard.writeText(texto);
            }
            setCopiadoId(idMsg);
            window.setTimeout(() => setCopiadoId(null), 2000);
        } catch {
            setAlerta({
                tipo: 'erro',
                titulo: 'Erro ao copiar',
                mensagem: 'Não foi possível copiar a resposta.',
            });
        }
    }

    function confirmarLimpeza() {
        setMensagens([]);
        setConfirmandoLimpeza(false);
        try {
            window.localStorage.removeItem(CHAVE_HISTORICO_ADMIN);
        } catch {
            // Ignora erro de storage
        }
    }

    return (
        <AdminLayout>
            <section className="ia-admin-pagina">
                <header className="ia-admin-topo">
                    <div className="ia-admin-topo-identidade">
                        <div className="ia-admin-logo-wrap">
                            <img
                                src={logoEstudio}
                                alt=""
                                className="ia-admin-logo"
                                aria-hidden="true"
                            />
                        </div>
                        <div>
                            <h1>MT.IA</h1>
                            <p>Central administrativa do estúdio</p>
                        </div>
                    </div>

                    <div className="ia-analise-acoes-topo">
                        {mensagens.length > 0 && (
                            confirmandoLimpeza ? (
                                <div className="ia-analise-confirmar-limpeza" role="group">
                                    <span className="ia-analise-confirmar-texto">Apagar histórico?</span>
                                    <button
                                        type="button"
                                        className="ia-analise-btn-confirmar-sim"
                                        onClick={confirmarLimpeza}
                                        disabled={carregando}
                                    >
                                        Sim
                                    </button>
                                    <button
                                        type="button"
                                        className="ia-analise-btn-confirmar-nao"
                                        onClick={() => setConfirmandoLimpeza(false)}
                                        disabled={carregando}
                                    >
                                        Não
                                    </button>
                                </div>
                            ) : (
                                <button
                                    type="button"
                                    className="ia-analise-btn-limpar"
                                    onClick={() => setConfirmandoLimpeza(true)}
                                    disabled={carregando}
                                    aria-label="Limpar conversa"
                                    title="Limpar conversa"
                                >
                                    <Trash2 size={16} aria-hidden="true" />
                                </button>
                            )
                        )}
                    </div>
                </header>

                {alerta && (
                    <Alert
                        tipo={alerta.tipo}
                        titulo={alerta.titulo}
                        mensagem={alerta.mensagem}
                        fechar={() => setAlerta(null)}
                    />
                )}

                <div className="ia-analise-historico ia-admin-historico" role="log" aria-live="polite">
                    {mensagens.length === 0 ? (
                <div className="ia-analise-vazio">
                    <span>{fraseExibida}</span>
                    <span className="ia-analise-cursor" aria-hidden="true" />
                </div>
            ) : (
                        mensagens.map((msg) => (
                            <div
                                key={msg.id}
                                className={`ia-analise-msg ${msg.autor === 'admin' ? 'is-admin' : 'is-ia'}`}
                            >
                                <div className="ia-analise-msg-topo">
                                    <strong>{msg.autor === 'admin' ? 'Você' : 'MT.IA'}</strong>
                                    {msg.autor === 'ia' && (
                                        <button
                                            type="button"
                                            onClick={() => void copiarTexto(msg.id, msg.texto)}
                                        >
                                            {copiadoId === msg.id ? 'Copiado!' : 'Copiar'}
                                        </button>
                                    )}
                                </div>

                                <div className="ia-analise-conteudo">
                                    {msg.autor === 'ia' ? renderizarMarkdownSimples(msg.texto) : msg.texto}
                                    {msg.autor === 'admin' && msg.nomeArquivo && (
                                        <small className="ia-analise-anexo-tag">
                                            Imagem anexada: {msg.nomeArquivo}
                                        </small>
                                    )}
                                </div>

                                {msg.autor === 'ia' && msg.acaoProposta && (
                                    <div
                                        className={`ia-analise-acao-card${
                                            msg.acaoProposta.destrutiva ? ' is-destrutiva' : ''
                                        }`}
                                    >
                                        <strong>{msg.acaoProposta.titulo}</strong>
                                        <p className="ia-analise-paragrafo">{msg.acaoProposta.resumo}</p>
                                        {msg.acaoProposta.executada ? (
                                            <span className="ia-analise-acao-concluida">✓ Executada</span>
                                        ) : (
                                            <button
                                                type="button"
                                                className="ia-analise-btn-confirmar-acao"
                                                disabled={executandoAcaoId === msg.id || carregando}
                                                onClick={() =>
                                                    void executarAcaoProposta(msg.id, msg.acaoProposta)
                                                }
                                            >
                                                {executandoAcaoId === msg.id
                                                    ? 'Executando...'
                                                    : 'Confirmar ação'}
                                            </button>
                                        )}
                                    </div>
                                )}

                                {msg.geradoEm && (
                                    <small className="ia-analise-meta">
                                        {new Date(msg.geradoEm).toLocaleString('pt-BR')}
                                    </small>
                                )}
                            </div>
                        ))
                    )}

                    {carregando && (
                        <div className="ia-analise-msg is-ia">
                            <div className="ia-analise-msg-topo">
                                <strong>MT.IA</strong>
                            </div>
                            <p className="ia-analise-paragrafo">Analisando dados...</p>
                        </div>
                    )}

                    <div ref={fimChatRef} />
                </div>

                <div
                    ref={carrosselSugestoesRef}
                    className="ia-admin-sugestoes"
                    aria-label="Sugestões rápidas de consulta"
                >
                    {[...SUGESTOES_RAPIDAS, ...SUGESTOES_RAPIDAS].map((item, idx) => (
                        <button
                            key={`${item}-${idx}`}
                            type="button"
                            className="ia-admin-sugestao-btn"
                            disabled={carregando}
                            onClick={() => void enviarConsulta(item)}
                        >
                            <Sparkles size={13} aria-hidden="true" />
                            <span>{item}</span>
                        </button>
                    ))}
                </div>

                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        void enviarConsulta(pergunta);
                    }}
                    className="ia-analise-form ia-admin-form"
                >
                    <label htmlFor={perguntaId} className="ia-analise-sr-only">
                        Pergunta para análise administrativa
                    </label>

                    <input
                        ref={inputArquivoRef}
                        type="file"
                        accept="image/*"
                        className="ia-analise-sr-only"
                        onChange={aoSelecionarImagem}
                        disabled={carregando}
                    />

                    {imagemArquivo && (
                        <div className="ia-analise-anexo-barra">
                            <div className="ia-analise-anexo-info">
                                {imagemPreview && (
                                    <img
                                        src={imagemPreview}
                                        alt=""
                                        className="ia-analise-anexo-thumb"
                                    />
                                )}
                                <span className="ia-analise-anexo-nome">{imagemArquivo.name}</span>
                            </div>
                            <button
                                type="button"
                                className="ia-analise-btn-remover-anexo"
                                onClick={removerImagemAnexada}
                                disabled={carregando}
                                aria-label="Remover imagem anexada"
                            >
                                <X size={14} aria-hidden="true" />
                            </button>
                        </div>
                    )}

                    <div className="ia-analise-input-box">
                        <button
                            type="button"
                            className={`ia-analise-btn-anexo${imagemArquivo ? ' is-ativo' : ''}`}
                            onClick={() => inputArquivoRef.current?.click()}
                            disabled={carregando}
                            aria-label="Anexar imagem"
                            title="Anexar imagem"
                        >
                            <ImagePlus size={17} aria-hidden="true" />
                        </button>

                        <textarea
                            id={perguntaId}
                            rows={2}
                            maxLength={1000}
                            placeholder="Pergunte sobre agenda, clientes, sinais, portfólio ou solicite uma ação..."
                            value={pergunta}
                            onChange={(e) => setPergunta(e.target.value)}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter' && !e.shiftKey && !e.altKey) {
                                    e.preventDefault();
                                    void enviarConsulta(pergunta);
                                }
                            }}
                            disabled={carregando}
                        />

                        <button
                            type="submit"
                            className={`ia-analise-btn-enviar-seta${carregando ? ' is-carregando' : ''}`}
                            disabled={carregando || !pergunta.trim()}
                            aria-label={carregando ? 'Analisando...' : 'Enviar mensagem'}
                        >
                            {carregando ? (
                                <span className="ia-analise-spinner" aria-hidden="true" />
                            ) : (
                                <ArrowUp size={18} aria-hidden="true" />
                            )}
                        </button>
                    </div>
                </form>
            </section>
        </AdminLayout>
    );
}

export default IaAdmin;