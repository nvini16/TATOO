const supabase = require('../lib/supabase');

const TIPOS_ACAO_PERMITIDOS = [
    'ATUALIZAR_SINAL',
    'EDITAR_AGENDAMENTO',
    'EXCLUIR_AGENDAMENTO',
    'CADASTRAR_CLIENTE',
    'EXCLUIR_CLIENTE',
    'EDITAR_TRABALHO',
    'EXCLUIR_TRABALHO',
    'EXCLUIR_SESSAO_TRABALHOS',
    'CRIAR_TRABALHO',
];

function normalizarAcaoProposta(acao) {
    if (!acao || typeof acao !== 'object') return null;
    if (!TIPOS_ACAO_PERMITIDOS.includes(acao.tipo)) return null;
    if (typeof acao.titulo !== 'string' || !acao.titulo.trim()) return null;
    if (typeof acao.resumo !== 'string' || !acao.resumo.trim()) return null;
    if (typeof acao.endpoint !== 'string' || !acao.endpoint.startsWith('/api/')) return null;

    const metodo = String(acao.metodo || '').toUpperCase();
    if (!['POST', 'PATCH', 'DELETE'].includes(metodo)) return null;

    return {
        tipo: acao.tipo,
        titulo: acao.titulo.trim(),
        resumo: acao.resumo.trim(),
        endpoint: acao.endpoint.trim(),
        metodo,
        payload: acao.payload && typeof acao.payload === 'object' ? acao.payload : null,
        destrutiva: Boolean(acao.destrutiva || metodo === 'DELETE'),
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
        // Fallback caso o modelo retorne texto puro
    }

    return {
        resposta: String(textoBruto || '').trim(),
        acaoProposta: null,
    };
}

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
            'GEMINI_API_KEY não configurada'
        );
    }

    const { GoogleGenAI } = await import('@google/genai');
    return new GoogleGenAI({ apiKey });
}

async function montarContextoLeitura({ clienteId = null }, supabaseClient = supabase) {
    const [resAgendamentos, resClientes, resTrabalhos] = await Promise.all([
        supabaseClient
            .from('agendamentos')
            .select('id, cliente_id, arte, estilo, data, horario, status, pagamento_sinal, valor_sinal')
            .order('data', { ascending: true })
            .order('horario', { ascending: true })
            .limit(80),
        supabaseClient
            .from('clientes')
            .select('id, nome, whatsapp')
            .limit(150),
        supabaseClient
            .from('trabalhos_admin')
            .select('id, titulo, categoria, ordem')
            .order('ordem', { ascending: true })
            .limit(60),
    ]);

    if (resAgendamentos.error || resClientes.error) {
        throw criarErroIA(
            500,
            'Não foi possível reunir os dados operacionais para consulta.',
            'Erro ao montar contexto de leitura',
            resAgendamentos.error || resClientes.error
        );
    }

    const mapaClientes = new Map(
        (resClientes.data || []).map((cliente) => [String(cliente.id), cliente.nome])
    );

    const agendamentos = (resAgendamentos.data || []).map((ag) => ({
        ...ag,
        cliente_nome: mapaClientes.get(String(ag.cliente_id)) || null,
    }));

    let clienteFoco = null;
    if (clienteId) {
        if (!UUID_REGEX.test(clienteId)) {
            throw criarErroIA(400, 'Identificador de cliente inválido.');
        }

        const { data: cliente, error: erroCliente } = await supabaseClient
            .from('clientes')
            .select('id, nome, whatsapp, criado_em')
            .eq('id', clienteId)
            .maybeSingle();

        if (erroCliente) {
            throw criarErroIA(
                500,
                'Não foi possível carregar os dados do cliente.',
                'Erro ao buscar cliente selecionado',
                erroCliente
            );
        }

        if (!cliente) {
            throw criarErroIA(404, 'Cliente não encontrado.');
        }

        clienteFoco = {
            ...cliente,
            agendamentos: agendamentos.filter((ag) => String(ag.cliente_id) === String(clienteId)),
        };
    }

    const idsComAgendamento = new Set(
        agendamentos.map((ag) => String(ag.cliente_id || '')).filter(Boolean)
    );

    const clientesLista = resClientes.data || [];
    const clientesSemAgendamento = clientesLista.filter(
        (cliente) => !idsComAgendamento.has(String(cliente.id))
    );

    return {
        dataReferenciaSP: new Date().toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' }),
        totalAgendamentos: agendamentos.length,
        totalClientes: clientesLista.length,
        clientes: clientesLista,
        clientesSemAgendamento,
        agendamentos,
        trabalhosPortfolio: resTrabalhos.error ? [] : (resTrabalhos.data || []),
        clienteFoco,
    };
}

function extrairCodigoErroGemini(error) {
    const statusDireto = Number(error?.status || error?.statusCode || error?.error?.code);
    if (statusDireto) return statusDireto;

    const msg = String(error?.message || '');
    const matchJson = msg.match(/"code"\s*:\s*(\d{3})/);
    if (matchJson) return Number(matchJson[1]);

    if (/RESOURCE_EXHAUSTED|quota|rate.?limit/i.test(msg)) return 429;
    if (/UNAVAILABLE|overloaded|high demand/i.test(msg)) return 503;

    return 0;
}

function deveTentarProximoModelo(codigo) {
    return codigo === 429 || codigo === 503 || codigo === 500 || codigo === 404;
}

function dormir(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

function obterListaModelos() {
    const principal = (process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite').trim();
    const extras = String(process.env.GEMINI_FALLBACK_MODELS || 'gemini-2.5-flash-lite')
        .split(',')
        .map((m) => m.trim())
        .filter(Boolean);

    return Array.from(new Set([principal, ...extras]));
}

async function iaAdministrativa(
    { pergunta, clienteId = null, temImagemAnexada = false },
    supabaseClient = supabase
) {
    if (typeof pergunta !== 'string' || !pergunta.trim() || pergunta.trim().length > 1000) {
        throw criarErroIA(
            400,
            'A pergunta é obrigatória e deve ter até 1.000 caracteres.'
        );
    }

    const contexto = await montarContextoLeitura({ clienteId }, supabaseClient);
    const ai = await obterClienteGenAI();
    const modelos = obterListaModelos();

    const systemInstruction = [
        'Você é a MT.IA, assistente administrativa do estúdio Marsali Tattoo.',
        'Você pode consultar, resumir e analisar dados, e também propor ações administrativas (CRUD) para confirmação da administradora.',
        'Responda SEMPRE em JSON válido no formato: {"resposta": "texto em markdown", "acaoProposta": null ou objeto}.',
        'Quando a administradora pedir para criar, alterar ou excluir um registro, preencha acaoProposta com: tipo (um de: ATUALIZAR_SINAL, EDITAR_AGENDAMENTO, EXCLUIR_AGENDAMENTO, CADASTRAR_CLIENTE, EXCLUIR_CLIENTE, CRIAR_TRABALHO, EDITAR_TRABALHO, EXCLUIR_TRABALHO, EXCLUIR_SESSAO_TRABALHOS), titulo, resumo, endpoint (ex.: /api/clientes, /api/clientes/:id, /api/trabalhos, /api/agendamentos/:id/pagamento-sinal, /api/agendamentos/:id, /api/trabalhos/:id), metodo (POST, PATCH ou DELETE), payload (objeto ou null) e destrutiva (boolean).',
        'Para EXCLUIR_CLIENTE, use metodo "DELETE", endpoint "/api/clientes/{uuid}", payload null e destrutiva true.',
        'Para CRIAR_TRABALHO, use metodo "POST", endpoint "/api/trabalhos", payload {"titulo": string, "categoria": string, "ordem": number opcional} e destrutiva false (o arquivo da imagem é anexado pela administradora no chat; se ela não tiver anexado imagem ainda, avise na resposta para anexar antes de confirmar).',
        'Nunca afirme que a alteração já foi salva antes da confirmação da administradora.',
        'Em perguntas apenas de leitura ou saudações simples, mantenha acaoProposta como null.',
    ].join(' ');

    const contents = [
        `Dados do estúdio (JSON):\n${JSON.stringify(contexto)}`,
        `Imagem anexada nesta mensagem: ${temImagemAnexada ? 'sim' : 'não'}\nSolicitação da administração:\n${pergunta.trim()}`,
    ];

    let ultimoErro = null;
    let ultimoCodigo = 0;

    for (const nomeModelo of modelos) {
        for (let tentativa = 0; tentativa < 2; tentativa++) {
            try {
                const resposta = await ai.models.generateContent({
                    model: nomeModelo,
                    contents,
                    config: {
                        systemInstruction,
                        responseMimeType: 'application/json',
                    },
                });

                const textoBruto = String(resposta?.text || '').trim();
                if (!textoBruto) {
                    throw criarErroIA(
                        502,
                        'A IA não retornou uma análise válida.',
                        'Resposta vazia do modelo'
                    );
                }

                const { resposta: textoResposta, acaoProposta } = extrairJsonResposta(textoBruto);

                return {
                    resposta: textoResposta,
                    acaoProposta,
                    modo: acaoProposta ? 'proposta_acao' : 'leitura',
                    geradoEm: new Date().toISOString(),
                };
            } catch (error) {
                if (error?.statusCode && error.statusCode !== 502) {
                    throw error;
                }

                ultimoErro = error;
                ultimoCodigo = extrairCodigoErroGemini(error);
                console.error(`Erro ao chamar o modelo Gemini (${nomeModelo}):`, error);

                if (ultimoCodigo === 503 && tentativa === 0) {
                    await dormir(600);
                    continue;
                }

                break;
            }
        }

        if (!deveTentarProximoModelo(ultimoCodigo)) {
            break;
        }
    }

    if (ultimoCodigo === 429) {
        throw criarErroIA(
            429,
            'Limite de requisições da IA atingido no momento. Tente novamente mais tarde.',
            'Cota do Gemini excedida',
            ultimoErro
        );
    }

    if (ultimoCodigo === 503) {
        throw criarErroIA(
            503,
            'A IA está com alta demanda no momento. Tente novamente em instantes.',
            'Modelo Gemini indisponível (503)',
            ultimoErro
        );
    }

    throw criarErroIA(
        502,
        'Não foi possível consultar a IA no momento.',
        'Erro ao chamar o modelo Gemini',
        ultimoErro
    );
}

module.exports = {
    iaAdministrativa,
};