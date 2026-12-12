import { useEffect, useId, useRef, useState } from 'react';
import { Trash2, X, ArrowUp, ImagePlus } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import logoEstudio from '../../assets/logo/marsali-tatoo-logo-fundo-none.png';

const API_URL = import.meta.env.VITE_API_URL || '';

function obterChaveHistorico(clienteId) {
    return `mt_ia_historico_v1:${clienteId || 'geral'}`;
}

function carregarMensagensSalvas(clienteId) {
    try {
        const bruto = window.localStorage.getItem(obterChaveHistorico(clienteId));
        if (!bruto) return [];
        const parsed = JSON.parse(bruto);
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
}

function salvarMensagens(clienteId, listaMensagens) {
    try {
        const serializavel = listaMensagens.map((msg) => {
            if (!msg?.acaoProposta) return msg;
            const { arquivoImagem, ...acaoLimpa } = msg.acaoProposta;
            return {
                ...msg,
                acaoProposta: acaoLimpa,
            };
        });
        window.localStorage.setItem(
            obterChaveHistorico(clienteId),
            JSON.stringify(serializavel.slice(-60))
        );
    } catch {
        // Ignora falha de quota ou modo privado restrito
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

function FraseDigitandoVazio({ nomeCliente = '', ativo = false }) {
    const frases = nomeCliente
        ? [
              `Peça um resumo do histórico de ${nomeCliente}.`,
              `Analise os agendamentos e sinais de ${nomeCliente}.`,
              `Consulte as referências e atendimentos de ${nomeCliente}.`,
          ]
        : [
              'Peça um resumo da agenda e próximos horários.',
              'Confira os sinais pendentes e o status da sessão.',
              'Cadastre clientes ou gerencie trabalhos do portfólio.',
          ];

    const [indiceFrase, setIndiceFrase] = useState(0);
    const [quantidadeLetras, setQuantidadeLetras] = useState(0);
    const [apagando, setApagando] = useState(false);

    useEffect(() => {
        setIndiceFrase(0);
        setQuantidadeLetras(0);
        setApagando(false);
    }, [nomeCliente]);

    useEffect(() => {
        if (!ativo || frases.length === 0) return;

        const fraseAtual = frases[indiceFrase % frases.length];

        let timeoutId;
        if (!apagando && quantidadeLetras < fraseAtual.length) {
            timeoutId = window.setTimeout(() => {
                setQuantidadeLetras((atual) => atual + 1);
            }, 42);
        } else if (!apagando && quantidadeLetras === fraseAtual.length) {
            timeoutId = window.setTimeout(() => {
                setApagando(true);
            }, 2200);
        } else if (apagando && quantidadeLetras > 0) {
            timeoutId = window.setTimeout(() => {
                setQuantidadeLetras((atual) => atual - 1);
            }, 24);
        } else {
            timeoutId = window.setTimeout(() => {
                setApagando(false);
                setIndiceFrase((atual) => (atual + 1) % frases.length);
            }, 300);
        }

        return () => window.clearTimeout(timeoutId);
    }, [ativo, frases, indiceFrase, quantidadeLetras, apagando]);

    const fraseAtual = frases[indiceFrase % frases.length] || '';
    const textoVisivel = fraseAtual.slice(0, quantidadeLetras);

    return (
        <div className="ia-analise-vazio">
            <span>{textoVisivel}</span>
            <span className="ia-analise-cursor" aria-hidden="true" />
        </div>
    );
}

function IaAnalisePainel({
    clienteId = null,
    nomeCliente = '',
    titulo = 'MT.IA',
    onAcaoExecutada = null,
}) {
    const perguntaId = useId();
    const fimChatRef = useRef(null);
    const wrapperRef = useRef(null);
    const inputArquivoRef = useRef(null);
    const previewUrlRef = useRef(null);
    const clienteIdAnteriorRef = useRef(clienteId);

    const [aberto, setAberto] = useState(false);
    const [pergunta, setPergunta] = useState('');
    const [mensagens, setMensagens] = useState(() => carregarMensagensSalvas(clienteId));
    const [carregando, setCarregando] = useState(false);
    const [erro, setErro] = useState('');
    const [copiadoId, setCopiadoId] = useState(null);
    const [confirmandoLimpeza, setConfirmandoLimpeza] = useState(false);
    const [executandoAcaoId, setExecutandoAcaoId] = useState(null);
    const [imagemArquivo, setImagemArquivo] = useState(null);
    const [imagemPreview, setImagemPreview] = useState(null);

    function atualizarMensagens(updater) {
        setMensagens((anterior) => {
            const proximas = typeof updater === 'function' ? updater(anterior) : updater;
            salvarMensagens(clienteId, proximas);
            return proximas;
        });
    }

    if (clienteIdAnteriorRef.current !== clienteId) {
        clienteIdAnteriorRef.current = clienteId;
        setMensagens(carregarMensagensSalvas(clienteId));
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
            setErro('Selecione um arquivo de imagem válido.');
            event.target.value = '';
            return;
        }

        setErro('');
        limparPreviewAtual();

        const novaUrl = URL.createObjectURL(arquivo);
        previewUrlRef.current = novaUrl;
        setImagemArquivo(arquivo);
        setImagemPreview(novaUrl);
    }

    useEffect(() => {
        return () => {
            limparPreviewAtual();
        };
    }, []);

    async function executarAcaoProposta(msgId, acao) {
        if (!acao || executandoAcaoId) return;

        setExecutandoAcaoId(msgId);
        setErro('');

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
                if (acao.payload?.titulo) {
                    formData.append('titulo', String(acao.payload.titulo));
                }
                if (acao.payload?.categoria) {
                    formData.append('categoria', String(acao.payload.categoria));
                }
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
            const dados = await respostaHttp.json().catch(() => ({}));

            if (!respostaHttp.ok) {
                throw new Error(dados?.erro || 'Não foi possível executar a ação.');
            }

            atualizarMensagens((prev) => [
                ...prev.map((item) =>
                    item.id === msgId
                        ? {
                              ...item,
                              acaoProposta: { ...item.acaoProposta, executada: true },
                          }
                        : item
                ),
                {
                    id: `ia-ok-${Date.now()}`,
                    autor: 'ia',
                    texto: `Ação **${acao.titulo}** executada com sucesso.`,
                    geradoEm: new Date().toISOString(),
                },
            ]);

            if (typeof onAcaoExecutada === 'function') {
                void onAcaoExecutada(acao);
            }
        } catch (err) {
            setErro(err.message || 'Erro ao executar a ação.');
        } finally {
            setExecutandoAcaoId(null);
        }
    }

    useEffect(() => {
        if (!aberto) return;

        function aoPressionarTecla(evento) {
            if (evento.key === 'Escape') {
                setAberto(false);
            }
        }

        function aoClicarFora(evento) {
            if (wrapperRef.current && !wrapperRef.current.contains(evento.target)) {
                setAberto(false);
            }
        }

        document.addEventListener('keydown', aoPressionarTecla);
        document.addEventListener('mousedown', aoClicarFora);

        return () => {
            document.removeEventListener('keydown', aoPressionarTecla);
            document.removeEventListener('mousedown', aoClicarFora);
        };
    }, [aberto]);

    useEffect(() => {
        if (aberto && fimChatRef.current) {
            fimChatRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
    }, [mensagens, carregando, aberto]);

    async function enviarConsulta(textoEntrada) {
        if (carregando) return;

        const textoLimpo = String(textoEntrada || '').trim();
        if (!textoLimpo) {
            setErro('Digite uma pergunta para análise.');
            return;
        }

        setCarregando(true);
        setErro('');

        const arquivoAtual = imagemArquivo;
        const nomeArquivoAtual = imagemArquivo?.name || null;

        const idUsuario = `u-${Date.now()}`;
        atualizarMensagens((prev) => [
            ...prev,
            {
                id: idUsuario,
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
                    clienteId: clienteId || null,
                    temImagemAnexada: Boolean(arquivoAtual),
                }),
            });

            const dados = await respostaHttp.json().catch(() => ({}));

            if (!respostaHttp.ok) {
                throw new Error(
                    dados?.erro || 'Não foi possível obter a análise da IA.'
                );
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
            setErro(err.message || 'Erro ao consultar a IA.');
        } finally {
            setCarregando(false);
        }
    }

    function aoSubmit(event) {
        event.preventDefault();
        void enviarConsulta(pergunta);
    }

    function aoPressionarTecla(event) {
        if (event.key === 'Enter' && !event.shiftKey && !event.altKey) {
            event.preventDefault();
            void enviarConsulta(pergunta);
        }
    }

    async function copiarTexto(idMsg, texto) {
        if (!texto) return;

        try {
            if (navigator.clipboard && window.isSecureContext) {
                await navigator.clipboard.writeText(texto);
            } else {
                const area = document.createElement('textarea');
                area.value = texto;
                area.setAttribute('readonly', '');
                area.style.position = 'fixed';
                area.style.opacity = '0';
                document.body.appendChild(area);
                area.select();
                document.execCommand('copy');
                document.body.removeChild(area);
            }

            setCopiadoId(idMsg);
            window.setTimeout(() => setCopiadoId(null), 2000);
        } catch {
            setErro('Não foi possível copiar a resposta.');
        }
    }

    function solicitarLimpeza() {
        if (carregando) return;
        setConfirmandoLimpeza(true);
    }

    function cancelarLimpeza() {
        setConfirmandoLimpeza(false);
    }

    function confirmarLimpeza() {
        setMensagens([]);
        setErro('');
        setConfirmandoLimpeza(false);
        try {
            window.localStorage.removeItem(obterChaveHistorico(clienteId));
        } catch {
            // Ignora erro de storage
        }
    }

    return (
        <div ref={wrapperRef} className="ia-analise-widget">
            {aberto && (
                <section
                    className="ia-analise-janela"
                    role="dialog"
                    aria-label={titulo}
                >
                    <header className="ia-analise-cabecalho">
                        <div className="ia-analise-identidade">
                            <div className="ia-analise-avatar-wrap">
                                <img
                                    src={logoEstudio}
                                    alt=""
                                    className="ia-analise-avatar"
                                    aria-hidden="true"
                                />
                                <span
                                    className="ia-analise-ponto-online"
                                    aria-hidden="true"
                                />
                            </div>

                            <div className="ia-analise-info">
                                <h2>{titulo}</h2>
                                <span className="ia-analise-status">
                                    ● Online{nomeCliente ? ` · ${nomeCliente}` : ''}
                                </span>
                            </div>
                        </div>

                        <div className="ia-analise-acoes-topo">
                            {mensagens.length > 0 && (
                                confirmandoLimpeza ? (
                                    <div
                                        className="ia-analise-confirmar-limpeza"
                                        role="group"
                                        aria-label="Confirmar exclusão do bate-papo"
                                    >
                                        <span className="ia-analise-confirmar-texto">
                                            Apagar?
                                        </span>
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
                                            onClick={cancelarLimpeza}
                                            disabled={carregando}
                                        >
                                            Não
                                        </button>
                                    </div>
                                ) : (
                                    <button
                                        type="button"
                                        className="ia-analise-btn-limpar"
                                        onClick={solicitarLimpeza}
                                        disabled={carregando}
                                        aria-label="Limpar conversa"
                                        title="Limpar conversa"
                                    >
                                        <Trash2 size={16} aria-hidden="true" />
                                    </button>
                                )
                            )}

                            <button
                                type="button"
                                className="ia-analise-btn-fechar"
                                onClick={() => setAberto(false)}
                                aria-label={`Fechar ${titulo}`}
                            >
                                <X size={18} aria-hidden="true" />
                            </button>
                        </div>
                    </header>

                    <div className="ia-analise-historico" role="log" aria-live="polite">
                        {mensagens.length === 0 ? (
                            <FraseDigitandoVazio nomeCliente={nomeCliente} ativo={aberto} />
                        ) : (
                            mensagens.map((msg) => (
                                <div
                                    key={msg.id}
                                    className={`ia-analise-msg ${msg.autor === 'admin' ? 'is-admin' : 'is-ia'}`}
                                >
                                    <div className="ia-analise-msg-topo">
                                        <strong>{msg.autor === 'admin' ? 'Você' : titulo}</strong>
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
                                            <p className="ia-analise-paragrafo">
                                                {msg.acaoProposta.resumo}
                                            </p>
                                            {msg.acaoProposta.tipo === 'CRIAR_TRABALHO' && (
                                                <small className="ia-analise-meta">
                                                    {msg.acaoProposta.nomeArquivo
                                                        ? `Arquivo: ${msg.acaoProposta.nomeArquivo}`
                                                        : 'Nenhuma imagem anexada à proposta.'}
                                                </small>
                                            )}

                                            {msg.acaoProposta.executada ? (
                                                <span className="ia-analise-acao-concluida">
                                                    ✓ Executada
                                                </span>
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
                                    <strong>{titulo}</strong>
                                </div>
                                <p className="ia-analise-paragrafo">Analisando dados...</p>
                            </div>
                        )}

                        <div ref={fimChatRef} />
                    </div>

                    {erro && (
                        <p className="ia-analise-erro" role="alert">
                            {erro}
                        </p>
                    )}

                    <form onSubmit={aoSubmit} className="ia-analise-form">
                        <label htmlFor={perguntaId} className="ia-analise-sr-only">
                            Pergunta para análise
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
                                    <span className="ia-analise-anexo-nome">
                                        {imagemArquivo.name}
                                    </span>
                                </div>
                                <button
                                    type="button"
                                    className="ia-analise-btn-remover-anexo"
                                    onClick={removerImagemAnexada}
                                    disabled={carregando}
                                    aria-label="Remover imagem anexada"
                                    title="Remover imagem"
                                >
                                    <X size={14} aria-hidden="true" />
                                </button>
                            </div>
                        )}

                        <div className={`ia-analise-input-box${imagemArquivo ? ' has-imagem' : ''}`}>
    <button
        type="button"
        className={`ia-analise-btn-anexo${imagemArquivo ? ' is-ativo' : ''}`}
        onClick={() => inputArquivoRef.current?.click()}
        disabled={carregando}
        aria-label="Anexar imagem para trabalho do portfólio"
        title={imagemArquivo ? `Imagem: ${imagemArquivo.name}` : 'Anexar imagem'}
    >
        <ImagePlus size={17} aria-hidden="true" />
    </button>

    <textarea
        id={perguntaId}
        rows={2}
        maxLength={1000}
        placeholder={
            nomeCliente
                ? `Ex.: Quais agendamentos ${nomeCliente} possui?`
                : 'Ex.: Resuma os sinais pendentes ou adicione um trabalho...'
        }
        value={pergunta}
        onChange={(e) => setPergunta(e.target.value)}
        onKeyDown={aoPressionarTecla}
        disabled={carregando}
    />

    <button
        type="submit"
        className={`ia-analise-btn-enviar-seta${carregando ? ' is-carregando' : ''}`}
        aria-label={carregando ? 'Analisando...' : 'Enviar mensagem'}
        title={carregando ? 'Analisando...' : 'Enviar (Enter)'}
        disabled={carregando || !pergunta.trim()}
    >
        {carregando ? (
            <span className="ia-analise-spinner" aria-hidden="true" />
        ) : (
            <ArrowUp size={18} aria-hidden="true" />
        )}
    </button>
</div>

                        <div className="ia-analise-acoes">
                            <small>{pergunta.length}/1000 · Enter envia · Shift+Enter nova linha</small>
                        </div>
                    </form>
                </section>
            )}

            <button
                type="button"
                className="ia-analise-fab"
                aria-label={aberto ? `Fechar ${titulo}` : `Abrir ${titulo}`}
                aria-expanded={aberto}
                onClick={() => setAberto((atual) => !atual)}
            >
                {aberto ? (
                    <X size={22} aria-hidden="true" />
                ) : (
                    <img
                        src={logoEstudio}
                        alt=""
                        className="ia-analise-fab-logo"
                        aria-hidden="true"
                    />
                )}
            </button>
        </div>
    );
}

export default IaAnalisePainel;