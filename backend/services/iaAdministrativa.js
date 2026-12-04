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
    const [resAgendamentos, resClientes, resIndicadores, resTrabalhos] = await Promise.all([
        supabaseClient
            .from('agendamentos')
            .select('id, cliente_id, arte, estilo, descricao, data, horario, status, pagamento_sinal, valor_sinal, criado_em')
            .order('data', { ascending: true })
            .order('horario', { ascending: true })
            .limit(80),
        supabaseClient
            .from('clientes')
            .select('id, nome, whatsapp')
            .limit(150),
        supabaseClient
            .from('clientes_indicadores')
            .select('id, nome, total_agendamentos, total_concluidos, total_faltas, total_cancelamentos, indicador_principal')
            .limit(80),
        supabaseClient
            .from('trabalhos_admin')
            .select('id, titulo, categoria, ordem, criado_em')
            .order('ordem', { ascending: true })
            .limit(60),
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
        dataAtualReferencia: new Date().toISOString().slice(0, 10),
        modo,
        agendamentos: agendamentosEnriquecidos,
        indicadoresClientes,
        trabalhosPortfolio: resTrabalhos.error ? [] : (resTrabalhos.data || []),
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

function normalizarAcaoProposta(acao) {
    if (!acao || typeof acao !== 'object') return null;

    const tiposPermitidos = [
        'ATUALIZAR_SINAL',
        'EDITAR_AGENDAMENTO',
        'EXCLUIR_AGENDAMENTO',
        'CADASTRAR_CLIENTE',
        'EDITAR_TRABALHO',
        'EXCLUIR_TRABALHO',
        'EXCLUIR_SESSAO_TRABALHOS',
        'ABRIR_WHATSAPP',
    ];

    if (!tiposPermitidos.includes(acao.tipo)) return null;
    if (typeof acao.titulo !== 'string' || !acao.titulo.trim()) return null;
    if (typeof acao.resumo !== 'string' || !acao.resumo.trim()) return null;

    return {
        tipo: acao.tipo,
        titulo: acao.titulo.trim(),
        resumo: acao.resumo.trim(),
        endpoint: typeof acao.endpoint === 'string' ? acao.endpoint.trim() : null,
        metodo: typeof acao.metodo === 'string' ? acao.metodo.trim().toUpperCase() : null,
        payload: acao.payload && typeof acao.payload === 'object' ? acao.payload : null,
        whatsapp: acao.whatsapp && typeof acao.whatsapp === 'object' ? acao.whatsapp : null,
        destrutiva: Boolean(acao.destrutiva),
    };
}

function extrairJsonResposta(textoBruto) {
    const limpo = String(textoBruto || '')
        .trim()
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/```\s*$/i, '')
        .trim();

    try {
        const parsed = JSON.parse(limpo);
        if (parsed && typeof parsed.resposta === 'string') {
            return {
                resposta: parsed.resposta.trim(),
                acaoProposta: normalizarAcaoProposta(parsed.acaoProposta),
            };
        }
    } catch {
        // Fallback para resposta textual pura
    }

    return {
        resposta: String(textoBruto || '').trim(),
        acaoProposta: null,
    };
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
                        responseMimeType: 'application/json',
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

    const modosPermitidos = ['resumo', 'cliente', 'whatsapp', 'acao', 'livre'];
    const modoValido = modosPermitidos.includes(modo) ? modo : 'livre';

    const contexto = await montarContextoAdmin({ clienteId, modo: modoValido }, supabaseClient);
    const ai = await obterClienteGenAI();
    const modeloPrincipal = (process.env.GEMINI_MODEL || 'gemini-3.8-flash').trim();
    const modelos = Array.from(
        new Set([modeloPrincipal, 'gemini-3.8-flash'].filter(Boolean))
    );

    const systemInstruction = [
        'Você é a IA Administrativa e de Gestão Paralela do estúdio Marsali Tattoo.',
        'Responda SEMPRE em JSON válido com o formato: {"resposta": "texto formatado em Markdown", "acaoProposta": null | {...}}.',
        'Não despeje o resumo completo da agenda quando a mensagem for apenas uma saudação ("olá", "oi", "tudo bem") ou pergunta solta fora da agenda, a menos que a administração peça resumo, agenda, sinais ou clientes.',
        'Em saudações simples, cumprimente de forma curta e pergunte o que você pode analisar ou executar agora.',
        'Quando a administração pedir apenas consulta/análise, deixe "acaoProposta": null.',
        'Quando a administração pedir para executar uma alteração ou abrir rascunho n  o WhatsApp, preencha "acaoProposta" usando apenas dados reais do contexto:',
        '1) ATUALIZAR_SINAL: endpoint "/api/agendamentos/{id}/pagamento-sinal", metodo "PATCH", payload {"pagamento_sinal": true|false}, destrutiva: false.',
        '2) EDITAR_AGENDAMENTO: endpoint "/api/agendamentos/{id}", m etodo "PATCH", payload {"nome": string, "whatsapp": string, "arte": string, "estilo": string, "descricao": string|null, "data": "YYYY-MM-DD", "horario": "HH:MM", "status": "aguardando_sinal"|"sinal_pago"|"aguardando_confirmacao"|"confirmado"|"concluido"|"cancelado"|"faltou", "pagamento_sinal": boolean, "valor_sinal": number|null}, destrutiva: false.',
        '3) EXCLUIR_AGENDAMENTO: endpoint "/api/agendamentos/{id}", metodo "DELETE", payload null, destrutiva: true.',
        '4) CADASTRAR_CLIENTE: endpoint "/api/clientes", metodo "POST", payload {"nome": string, "whatsapp": string}, destrutiva: false.',
        '5) EDITAR_TRABALHO: endpoint "/api/trabalhos/{uuid}", metodo "PATCH", payload {"titulo": string, "categoria": string}, destrutiva: false.',
        '6) EXCLUIR_TRABALHO: endpoint "/api/trabalhos/{uuid}", metodo "DELETE", payload null, destrutiva: true.',
        '7) EXCLUIR_SESSAO_TRABALHOS: endpoint "/api/trabalhos/sessao/{categoriaCodificada}", metodo "DELETE", payload null, destrutiva: true.',
        '8) ABRIR_WHATSAPP: endpoint null, metodo null, payload null, whatsapp {"numero": "apenas_digitos_com_55", "mensagem": "texto pronto"}, destrutiva: false.',
        'Nunca afirme que já alterou dados no banco antes da confirmação da administradora.',
    ].join(' ');

    const contents = [
        `Contexto do estúdio (JSON):\n${JSON.stringify(contexto)}`,
        `Modo selecionado: ${modoValido}\nSolicitação da administração:\n${pergunta.trim()}`,
    ];

    try {
        const resposta = await gerarConteudoComResiliencia(
            ai,
            modelos,
            contents,
            systemInstruction
        );

        const { resposta: texto, acaoProposta } = extrairJsonResposta(resposta?.text);

        if (!texto) {
            throw criarErroIA(
                502,
                'A IA não retornou uma resposta válida.',
                'Resposta vazia do modelo Gemini:'
            );
        }

        return {
            resposta: texto,
            acaoProposta,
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