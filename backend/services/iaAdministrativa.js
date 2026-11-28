const supabase = require('../lib/supabase');

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function criarErroIA(statusCode, mensagem, contexto, erroOriginal = null) {
    const erro = new Error(mensagem);
    erro.statusCode = statusCode;
    erro.contexto = contexto;
    erro.originalError = erroOriginal;
    return erro;
}

async function obterClienteGenAI() {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
        throw criarErroIA(
            500,
            'Configuração da IA indisponível no servidor.',
            'GEMINI_API_KEY não configurada:'
        );
    }

    const { GoogleGenAI } = await import('@google/genai');
    return new GoogleGenAI({ apiKey });
}

function calcularIndicadoresFallback(clientes = [], agendamentos = []) {
    return clientes.map((cliente) => {
        const doCliente = agendamentos.filter(
            (ag) => String(ag.cliente_id) === String(cliente.id)
        );
        const total_agendamentos = doCliente.length;
        const total_concluidos = doCliente.filter((ag) => ag.status === 'concluido').length;
        const total_faltas = doCliente.filter((ag) => ag.status === 'faltou').length;
        const total_cancelamentos = doCliente.filter((ag) => ag.status === 'cancelado').length;

        let indicador_principal = 'cliente_novo';
        if (total_faltas > 0) indicador_principal = 'cliente_que_ja_faltou';
        else if (total_cancelamentos > 0) indicador_principal = 'cliente_que_cancelou';
        else if (total_concluidos > 0) indicador_principal = 'cliente_com_historico_positivo';
        else if (total_agendamentos >= 2) indicador_principal = 'cliente_recorrente';

        return {
            id: cliente.id,
            nome: cliente.nome,
            total_agendamentos,
            total_concluidos,
            total_faltas,
            total_cancelamentos,
            indicador_principal,
        };
    });
}

async function montarContextoAdmin({ clienteId = null, modo = 'livre' }, supabaseClient = supabase) {
    const [resAgendamentos, resClientes, resIndicadores] = await Promise.all([
        supabaseClient
            .from('agendamentos')
            .select('id, cliente_id, arte, estilo, data, horario, status, pagamento_sinal, valor_sinal, criado_em')
            .order('data', { ascending: true })
            .order('horario', { ascending: true })
            .limit(50),
        supabaseClient
            .from('clientes')
            .select('id, nome, whatsapp')
            .limit(100),
        supabaseClient
            .from('clientes_indicadores')
            .select('id, nome, total_agendamentos, total_concluidos, total_faltas, total_cancelamentos, indicador_principal')
            .limit(50),
    ]);

    if (resAgendamentos.error || resClientes.error) {
        console.error('Detalhes do erro Supabase em montarContextoAdmin:', {
            agendamentos: resAgendamentos.error,
            clientes: resClientes.error,
            indicadores: resIndicadores.error,
        });

        throw criarErroIA(
            500,
            'Não foi possível reunir os dados operacionais para a IA.',
            'Erro ao consultar contexto administrativo:',
            resAgendamentos.error || resClientes.error
        );
    }

    let indicadoresClientes = resIndicadores.data || [];

    if (resIndicadores.error) {
        if (resIndicadores.error.code === '42501') {
            console.warn('Permissão negada em clientes_indicadores (42501); usando fallback calculado.');
            indicadoresClientes = calcularIndicadoresFallback(
                resClientes.data || [],
                resAgendamentos.data || []
            );
        } else {
            throw criarErroIA(
                500,
                'Não foi possível reunir os dados operacionais para a IA.',
                'Erro ao consultar contexto administrativo:',
                resIndicadores.error
            );
        }
    }

    const mapaClientes = new Map(
        (resClientes.data || []).map((cliente) => [String(cliente.id), cliente])
    );

    const agendamentosEnriquecidos = (resAgendamentos.data || []).map((agendamento) => ({
        ...agendamento,
        cliente: mapaClientes.get(String(agendamento.cliente_id)) || null,
    }));

    let clienteDetalhado = null;
    let historicoCliente = [];
    let totalImagensCliente = 0;

    if (clienteId) {
        if (!UUID_REGEX.test(clienteId)) {
            throw criarErroIA(400, 'Identificador de cliente inválido.');
        }

        const [resCliente, resHistorico] = await Promise.all([
            supabaseClient
                .from('clientes')
                .select('id, nome, whatsapp, auth_user_id, criado_em')
                .eq('id', clienteId)
                .maybeSingle(),
            supabaseClient
                .from('historico_agendamentos')
                .select('id, agendamento_id, status_anterior, status_novo, ocorrido_em, detalhes')
                .order('ocorrido_em', { ascending: false })
                .limit(50),
        ]);

        if (resCliente.error || resHistorico.error) {
            throw criarErroIA(
                500,
                'Não foi possível carregar o histórico do cliente para a IA.',
                'Erro ao consultar cliente/histórico:',
                resCliente.error || resHistorico.error
            );
        }

        if (!resCliente.data) {
            throw criarErroIA(404, 'Cliente não encontrado.');
        }

        const agendamentosDoCliente = agendamentosEnriquecidos.filter(
            (item) => String(item.cliente_id) === String(clienteId)
        );
        const idsAgendamentosCliente = agendamentosDoCliente.map((item) => item.id);
        const setIds = new Set(idsAgendamentosCliente);

        clienteDetalhado = {
            ...resCliente.data,
            agendamentos: agendamentosDoCliente,
        };

        historicoCliente = (resHistorico.data || []).filter(
            (evento) => setIds.has(evento.agendamento_id)
        );

        if (idsAgendamentosCliente.length > 0) {
            const { count, error: erroImagens } = await supabaseClient
                .from('agendamento_imagens')
                .select('id', { count: 'exact', head: true })
                .in('agendamento_id', idsAgendamentosCliente);

            if (!erroImagens && typeof count === 'number') {
                totalImagensCliente = count;
            }
        }
    }

    return {
        modo,
        agendamentos: agendamentosEnriquecidos,
        indicadoresClientes,
        clienteDetalhado,
        historicoCliente,
        totalImagensCliente,
    };
}

function esperarMs(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

function erroEhIndisponivel(error) {
    const status = error?.status ?? error?.statusCode;
    const mensagem = String(error?.message || '');
    return (
        status === 503 ||
        /503|UNAVAILABLE|high demand|overloaded/i.test(mensagem)
    );
}

async function gerarConteudoComResiliencia(ai, modelos, contents, systemInstruction) {
    let ultimoErro = null;

    for (const modelo of modelos) {
        for (let tentativa = 0; tentativa < 2; tentativa += 1) {
            try {
                return await ai.models.generateContent({
                    model: modelo,
                    contents,
                    config: {
                        systemInstruction,
                    },
                });
            } catch (error) {
                ultimoErro = error;

                if (erroEhIndisponivel(error) && tentativa === 0) {
                    await esperarMs(500);
                    continue;
                }

                if (erroEhIndisponivel(error)) {
                    break;
                }

                throw error;
            }
        }
    }

    throw ultimoErro;
}

async function responderIaAdministrativa({ pergunta, clienteId = null, modo = 'livre' }, supabaseClient = supabase) {
    if (typeof pergunta !== 'string' || !pergunta.trim() || pergunta.trim().length > 1000) {
        throw criarErroIA(
            400,
            'A pergunta é obrigatória e deve ter até 1.000 caracteres.'
        );
    }

    const modoValido = ['resumo', 'cliente', 'whatsapp', 'livre'].includes(modo)
        ? modo
        : 'livre';

    const contexto = await montarContextoAdmin({ clienteId, modo: modoValido }, supabaseClient);
    const ai = await obterClienteGenAI();
    const modeloPrincipal = (process.env.GEMINI_MODEL || 'gemini-3.8-flash').trim();
    const modelos = Array.from(
        new Set([modeloPrincipal, 'gemini-3.8-flash'].filter(Boolean))
    );

    const systemInstruction = [
        'Você é a IA Administrativa do estúdio Marsali Tattoo.',
        'Ajude a administração a resumir a agenda, acompanhar sinais/status, analisar histórico de clientes e redigir rascunhos de mensagens para WhatsApp.',
        'Nunca afirme que executou alterações no banco, alterou status, editou datas ou excluiu registros; sugira ações para a administradora confirmar no painel.',
        'Baseie-se apenas nos dados fornecidos no contexto e responda em português claro, objetivo e organizado.',
    ].join(' ');

    const contents = [
        `Contexto do estúdio (JSON):\n${JSON.stringify(contexto)}`,
        `Solicitação da administração:\n${pergunta.trim()}`,
    ];

    try {
        const resposta = await gerarConteudoComResiliencia(
            ai,
            modelos,
            contents,
            systemInstruction
        );

        const texto = typeof resposta?.text === 'string' ? resposta.text.trim() : '';
        if (!texto) {
            throw criarErroIA(
                502,
                'A IA não retornou uma resposta válida.',
                'Resposta vazia do modelo Gemini:'
            );
        }

        return {
            resposta: texto,
            contexto: {
                clienteId: clienteId || null,
                modo: modoValido,
                geradoEm: new Date().toISOString(),
            },
        };
    } catch (error) {
        if (error?.statusCode) {
            throw error;
        }

        if (erroEhIndisponivel(error)) {
            throw criarErroIA(
                503,
                'A IA está com alta demanda no momento. Tente novamente em instantes.',
                'Modelo Gemini indisponível (503):',
                error
            );
        }

        throw criarErroIA(
            502,
            'Não foi possível consultar a IA no momento.',
            'Erro ao chamar @google/genai:',
            error
        );
    }
}

module.exports = {
    responderIaAdministrativa,
};