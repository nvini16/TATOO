import { useEffect, useId, useRef, useState } from 'react';
import { CheckCircle2, AlertTriangle, ExternalLink, Play, XCircle, Trash2 } from 'lucide-react';
import { supabase } from '../../lib/supabase';

const API_URL = import.meta.env.VITE_API_URL || '';

const MODOS_DISPONIVEIS = [
    { id: 'livre', label: 'Assistência livre' },
    { id: 'acao', label: 'Executar ação' },
    { id: 'resumo', label: 'Resumo & análises' },
    { id: 'cliente', label: 'Análise de cliente' },
    { id: 'whatsapp', label: 'Rascunho WhatsApp' },
];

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
                <ul key={chave} className="ia-admin-lista-resposta">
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
            elementos.push(<hr key={`hr-${idx}`} className="ia-admin-divisor-resposta" />);
            return;
        }

        const matchTitulo = linha.match(/^#{1,3}\s+(.*)$/);
        if (matchTitulo) {
            fecharLista(`ul-${idx}`);
            elementos.push(
                <h4 key={`h-${idx}`} className="ia-admin-titulo-resposta">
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
            <p key={`p-${idx}`} className="ia-admin-paragrafo-resposta">
                {formatarInline(linha, `p-${idx}`)}
            </p>
        );
    });

    fecharLista('ul-final');
    return elementos;
}

function IaAdministrativaPainel({
    clienteId = null,
    nomeCliente = '',
    modoInicial = 'livre',
    titulo = 'Assistente IA Administrativa',
    promptExterno = null,
    onAcaoExecutada = null,
}) {
    const modoId = useId();
    const perguntaId = useId();
    const fimChatRef = useRef(null);

    const [modo, setModo] = useState(
        clienteId && modoInicial === 'livre' ? 'cliente' : modoInicial
    );
    const [modoPersonalizado, setModoPersonalizado] = useState(false);
    const [pergunta, setPergunta] = useState('');
    const [mensagens, setMensagens] = useState([]);
    const [acaoPendente, setAcaoPendente] = useState(null);
    const [resultadoAcao, setResultadoAcao] = useState('');
    const [executandoAcao, setExecutandoAcao] = useState(false);
    const [carregando, setCarregando] = useState(false);
    const [erro, setErro] = useState('');
    const [copiadoId, setCopiadoId] = useState(null);

    useEffect(() => {
        if (modoPersonalizado) return;
        if (clienteId) {
            setModo('cliente');
        } else {
            setModo(modoInicial || 'livre');
        }
    }, [clienteId, modoInicial, modoPersonalizado]);

    useEffect(() => {
        if (!promptExterno?.texto) return;

        const modoAlvo = promptExterno.modo || modo;
        if (promptExterno.modo) {
            setModo(promptExterno.modo);
            setModoPersonalizado(true);
        }

        setPergunta(promptExterno.texto);
        if (promptExterno.enviarAutomaticamente) {
            void consultarIa(promptExterno.texto, modoAlvo);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [promptExterno?.id]);

    useEffect(() => {
        if (fimChatRef.current) {
            fimChatRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
    }, [mensagens, acaoPendente, carregando]);

    async function consultarIa(textoEntrada, modoConsulta = modo) {
        if (carregando) return;

        const textoLimpo = String(textoEntrada || '').trim();
        if (!textoLimpo) {
            setErro('Digite uma pergunta ou comando para a IA.');
            return;
        }

        setCarregando(true);
        setErro('');
        setResultadoAcao('');
        setAcaoPendente(null);

        const idUsuario = `u-${Date.now()}`;
        setMensagens((prev) => [
            ...prev,
            {
                id: idUsuario,
                autor: 'admin',
                texto: textoLimpo,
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
                throw new Error('Sua sessão expirou. Entre novamente.');
            }

            const respostaHttp = await fetch(`${API_URL}/api/ia/admin`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${session.access_token}`,
                },
                body: JSON.stringify({
                    pergunta: textoLimpo,
                    clienteId: clienteId || null,
                    modo: modoConsulta,
                }),
            });

            const dados = await respostaHttp.json().catch(() => ({}));

            if (!respostaHttp.ok) {
                throw new Error(
                    dados?.erro || 'Não foi possível consultar a IA administrativa.'
                );
            }

            const idIa = `ia-${Date.now() + 1}`;
            setMensagens((prev) => [
                ...prev,
                {
                    id: idIa,
                    autor: 'ia',
                    texto: dados.resposta || '',
                    geradoEm: dados?.contexto?.geradoEm || new Date().toISOString(),
                },
            ]);
            setAcaoPendente(dados.acaoProposta || null);
        } catch (err) {
            setErro(err.message || 'Erro ao comunicar com a IA administrativa.');
        } finally {
            setCarregando(false);
        }
    }

    async function enviarPergunta(event) {
        if (event) event.preventDefault();
        await consultarIa(pergunta, modo);
    }

    async function confirmarExecucaoAcao() {
        if (!acaoPendente || executandoAcao) return;

        if (acaoPendente.tipo === 'ABRIR_WHATSAPP' && acaoPendente.whatsapp) {
            const digitos = String(acaoPendente.whatsapp.numero || '').replace(/\D/g, '');
            const numeroComPais = digitos.startsWith('55') ? digitos : `55${digitos}`;
            const textoMsg = String(acaoPendente.whatsapp.mensagem || '');
            const url = `https://wa.me/${numeroComPais}?text=${encodeURIComponent(textoMsg)}`;
            window.open(url, '_blank', 'noopener,noreferrer');
            setResultadoAcao('WhatsApp aberto em uma nova aba com a mensagem pronta.');
            setAcaoPendente(null);
            return;
        }

        if (!acaoPendente.endpoint || !acaoPendente.metodo) {
            setErro('Esta ação não possui um endpoint válido para execução.');
            return;
        }

        setExecutandoAcao(true);
        setErro('');

        try {
            const {
                data: { session },
                error: erroSessao,
            } = await supabase.auth.getSession();

            if (erroSessao || !session?.access_token) {
                throw new Error('Sua sessão expirou. Entre novamente.');
            }

            const opcoesFetch = {
                method: acaoPendente.metodo,
                headers: {
                    Authorization: `Bearer ${session.access_token}`,
                },
            };

            if (acaoPendente.payload && ['POST', 'PATCH', 'PUT'].includes(acaoPendente.metodo)) {
                opcoesFetch.headers['Content-Type'] = 'application/json';
                opcoesFetch.body = JSON.stringify(acaoPendente.payload);
            }

            const respostaExecucao = await fetch(
                `${API_URL}${acaoPendente.endpoint}`,
                opcoesFetch
            );

            const dadosExecucao = await respostaExecucao.json().catch(() => ({}));

            if (!respostaExecucao.ok) {
                throw new Error(
                    dadosExecucao?.erro || 'Não foi possível executar a ação solicitada.'
                );
            }

            setResultadoAcao(
                dadosExecucao?.mensagem || `Ação "${acaoPendente.titulo}" executada com sucesso.`
            );
            setAcaoPendente(null);

            if (typeof onAcaoExecutada === 'function') {
                onAcaoExecutada();
            }
        } catch (err) {
            setErro(err.message || 'Erro ao executar a ação administrativa.');
        } finally {
            setExecutandoAcao(false);
        }
    }

    function aoPressionarTecla(event) {
        if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
            event.preventDefault();
            void consultarIa(pergunta, modo);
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
            setErro('Não foi possível copiar o texto automaticamente.');
        }
    }

    function limparConversa() {
        setMensagens([]);
        setAcaoPendente(null);
        setResultadoAcao('');
        setErro('');
    }

    return (
        <section className="ia-admin-painel" aria-label={titulo}>
            <div className="ia-admin-cabecalho">
                <div>
                    <h2>{titulo}</h2>
                    {nomeCliente && (
                        <p className="ia-admin-subtitulo">
                            Contexto focado em: <strong>{nomeCliente}</strong>
                        </p>
                    )}
                </div>

                <div className="ia-admin-controles-topo">
                    <div className="ia-admin-modo">
                        <label htmlFor={modoId}>Modo:</label>
                        <select
                            id={modoId}
                            value={modo}
                            onChange={(e) => {
                                setModoPersonalizado(true);
                                setModo(e.target.value);
                            }}
                            disabled={carregando || executandoAcao}
                        >
                            {MODOS_DISPONIVEIS.map((item) => (
                                <option key={item.id} value={item.id}>
                                    {item.label}
                                </option>
                            ))}
                        </select>
                    </div>

                    {mensagens.length > 0 && (
                        <button
                            type="button"
                            className="ia-admin-btn-limpar"
                            onClick={limparConversa}
                            disabled={carregando || executandoAcao}
                            title="Limpar conversa"
                        >
                            <Trash2 size={15} aria-hidden="true" />
                            <span>Limpar</span>
                        </button>
                    )}
                </div>
            </div>

            <div className="ia-admin-chat-historico" role="log" aria-live="polite">
                {mensagens.length === 0 ? (
                    <div className="ia-admin-chat-vazio">
                        {nomeCliente
                            ? `Converse sobre ${nomeCliente}, peça análise de histórico, confirme sinal ou prepare um texto no WhatsApp.`
                            : 'Envie uma dúvida, peça uma análise da agenda ou solicite uma ação de gestão.'}
                    </div>
                ) : (
                    mensagens.map((msg) => (
                        <div
                            key={msg.id}
                            className={`ia-admin-msg ${msg.autor === 'admin' ? 'is-admin' : 'is-ia'}`}
                        >
                            <div className="ia-admin-msg-topo">
                                <strong>{msg.autor === 'admin' ? 'Você' : 'IA Administrativa'}</strong>
                                <div className="ia-admin-msg-acoes">
                                    {msg.autor === 'ia' && (
                                        <button
                                            type="button"
                                            onClick={() => void copiarTexto(msg.id, msg.texto)}
                                        >
                                            {copiadoId === msg.id ? 'Copiado!' : 'Copiar'}
                                        </button>
                                    )}
                                </div>
                            </div>

                            <div className="ia-admin-resposta-conteudo">
                                {msg.autor === 'ia' ? renderizarMarkdownSimples(msg.texto) : msg.texto}
                            </div>

                            {msg.geradoEm && (
                                <small className="ia-admin-meta">
                                    {new Date(msg.geradoEm).toLocaleString('pt-BR')}
                                </small>
                            )}
                        </div>
                    ))
                )}

                {carregando && (
                    <div className="ia-admin-msg is-ia">
                        <div className="ia-admin-msg-topo">
                            <strong>IA Administrativa</strong>
                        </div>
                        <p className="ia-admin-paragrafo-resposta">Pensando...</p>
                    </div>
                )}

                <div ref={fimChatRef} />
            </div>

            {erro && (
                <p className="ia-admin-erro" role="alert">
                    {erro}
                </p>
            )}

            {resultadoAcao && (
                <p className="ia-admin-sucesso" role="status">
                    <CheckCircle2 size={16} aria-hidden="true" />
                    <span>{resultadoAcao}</span>
                </p>
            )}

            {acaoPendente && (
                <div
                    className={`ia-admin-acao-card ${acaoPendente.destrutiva ? 'is-destrutiva' : ''}`}
                    role="region"
                    aria-label="Ação pronta para confirmação"
                >
                    <div className="ia-admin-acao-card-topo">
                        {acaoPendente.destrutiva ? (
                            <AlertTriangle size={18} aria-hidden="true" />
                        ) : (
                            <Play size={18} aria-hidden="true" />
                        )}
                        <strong>{acaoPendente.titulo}</strong>
                    </div>

                    <p>{acaoPendente.resumo}</p>

                    <div className="ia-admin-acao-card-botoes">
                        <button
                            type="button"
                            className="ia-admin-btn-confirmar"
                            onClick={() => void confirmarExecucaoAcao()}
                            disabled={executandoAcao}
                        >
                            {acaoPendente.tipo === 'ABRIR_WHATSAPP' ? (
                                <>
                                    <ExternalLink size={15} aria-hidden="true" />
                                    <span>Abrir no WhatsApp</span>
                                </>
                            ) : (
                                <span>
                                    {executandoAcao ? 'Executando...' : 'Confirmar e executar'}
                                </span>
                            )}
                        </button>

                        <button
                            type="button"
                            className="ia-admin-btn-cancelar"
                            onClick={() => setAcaoPendente(null)}
                            disabled={executandoAcao}
                        >
                            <XCircle size={15} aria-hidden="true" />
                            <span>Descartar</span>
                        </button>
                    </div>
                </div>
            )}

            <form onSubmit={enviarPergunta} className="ia-admin-form">
                <label htmlFor={perguntaId} className="ia-admin-sr-only">
                    Sua mensagem ou comando para a IA
                </label>
                <textarea
                    id={perguntaId}
                    rows={3}
                    maxLength={1000}
                    placeholder={
                        nomeCliente
                            ? `Ex.: Resuma o histórico de ${nomeCliente} ou prepare mensagem no WhatsApp...`
                            : 'Digite uma mensagem ou comando de gestão...'
                    }
                    value={pergunta}
                    onChange={(e) => setPergunta(e.target.value)}
                    onKeyDown={aoPressionarTecla}
                    disabled={carregando || executandoAcao}
                />

                <div className="ia-admin-acoes">
                    <small>{pergunta.length}/1000 · Ctrl+Enter para enviar</small>
                    <button type="submit" disabled={carregando || executandoAcao}>
                        {carregando ? 'Consultando IA...' : 'Enviar'}
                    </button>
                </div>
            </form>
        </section>
    );
}

export default IaAdministrativaPainel;