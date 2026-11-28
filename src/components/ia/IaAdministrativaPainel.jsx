import { useState } from 'react';
import { supabase } from '../../lib/supabase';

const API_URL = import.meta.env.VITE_API_URL || '';

const MODOS_DISPONIVEIS = [
    { id: 'livre', label: 'Livre' },
    { id: 'resumo', label: 'Resumo da agenda' },
    { id: 'cliente', label: 'Análise de cliente' },
    { id: 'whatsapp', label: 'Rascunho WhatsApp' },
]; 

function IaAdministrativaPainel({
    clienteId = null,
    nomeCliente = '',
    modoInicial = 'livre',
    titulo = 'Assistente IA Administrativa',
}) {
    const [modo, setModo] = useState(
        clienteId && modoInicial === 'livre' ? 'cliente' : modoInicial
    );
    const [pergunta, setPergunta] = useState('');
    const [resposta, setResposta] = useState('');
    const [metaContexto, setMetaContexto] = useState(null);
    const [carregando, setCarregando] = useState(false);
    const [erro, setErro] = useState('');
    const [copiado, setCopiado] = useState(false);

    async function enviarPergunta(event) {
        event.preventDefault();
        if (carregando) return;

        const textoLimpo = pergunta.trim();
        if (!textoLimpo) {
            setErro('Digite uma pergunta ou solicitação para a IA.');
            return;
        }

        setCarregando(true);
        setErro('');
        setCopiado(false);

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
                    modo,
                }),
            });

            const dados = await respostaHttp.json();

            if (!respostaHttp.ok) {
                throw new Error(
                    dados?.erro || 'Não foi possível consultar a IA administrativa.'
                );
            }

            setResposta(dados.resposta || '');
            setMetaContexto(dados.contexto || null);
        } catch (err) {
            setErro(err.message || 'Erro ao comunicar com a IA administrativa.');
        } finally {
            setCarregando(false);
        }
    }

    async function copiarResposta() {
        if (!resposta) return;

        try {
            await navigator.clipboard.writeText(resposta);
            setCopiado(true);
            setTimeout(() => setCopiado(false), 2000);
        } catch {
            setErro('Não foi possível copiar o texto automaticamente.');
        }
    }

    return (
        <section
            className="ia-admin-painel"
            aria-label={titulo}
        >
            <div className="ia-admin-cabecalho">
                <div>
                    <h2>{titulo}</h2>
                    {nomeCliente && (
                        <p className="ia-admin-subtitulo">
                            Contexto focado em: <strong>{nomeCliente}</strong>
                        </p>
                    )}
                </div>

                <label className="ia-admin-modo">
                    <span>Modo:</span>
                    <select
                        value={modo}
                        onChange={(e) => setModo(e.target.value)}
                        disabled={carregando}
                    >
                        {MODOS_DISPONIVEIS.map((item) => (
                            <option key={item.id} value={item.id}>
                                {item.label}
                            </option>
                        ))}
                    </select>
                </label>
            </div>

            <form onSubmit={enviarPergunta} className="ia-admin-form">
                <textarea
                    rows={3}
                    maxLength={1000}
                    placeholder={
                        nomeCliente
                            ? `Ex.: Resuma o histórico de ${nomeCliente} e sugira uma mensagem de confirmação no WhatsApp...`
                            : 'Ex.: Resuma os próximos agendamentos e liste quem está com sinal pendente...'
                    }
                    value={pergunta}
                    onChange={(e) => setPergunta(e.target.value)}
                    disabled={carregando}
                />

                <div className="ia-admin-acoes">
                    <small>{pergunta.length}/1000</small>
                    <button type="submit" disabled={carregando}>
                        {carregando ? 'Consultando IA...' : 'Perguntar à IA'}
                    </button>
                </div>
            </form>

            {erro && (
                <p className="ia-admin-erro" role="alert">
                    {erro}
                </p>
            )}

            {resposta && (
                <div className="ia-admin-resposta">
                    <div className="ia-admin-resposta-topo">
                        <strong>Resposta da IA</strong>
                        <button type="button" onClick={copiarResposta}>
                            {copiado ? 'Copiado!' : 'Copiar texto'}
                        </button>
                    </div>

                    <div className="ia-admin-resposta-conteudo">
                        {resposta}
                    </div>

                    {metaContexto?.geradoEm && (
                        <small className="ia-admin-meta">
                            Gerado em {new Date(metaContexto.geradoEm).toLocaleString('pt-BR')}
                        </small>
                    )}
                </div>
            )}
        </section> 
    );
}

export default IaAdministrativaPainel;