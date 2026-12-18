const supabase = require('../lib/supabase');
const {
    obterListaModelos,
    extrairCodigoErroGemini,
    deveTentarProximoModelo,
    dormir,
} = require('./geminiModels');

const MODOS_VALIDOS = new Set([
    'agendamentos',
    'estilos_cuidados',
    'ideia_tattoo',
    'livre',
]);

function criarErroIA(statusCode, mensagem, contexto = null, erroOriginal = null) {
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
            'GEMINI_API_KEY não configurada para IA do cliente:'
        );
    }

    const { GoogleGenAI } = await import('@google/genai');
    return new GoogleGenAI({ apiKey });
}

async function montarContextoCliente(cliente, supabaseClient = supabase) {
    if (!cliente?.id) {
        throw criarErroIA(401, 'Cliente não autenticado.');
    }

    const resAgendamentos = await supabaseClient
        .from('agendamentos')
        .select(
            'id, arte, estilo, descricao, data, horario, status, pagamento_sinal, valor_sinal, criado_em'
        )
        .eq('cliente_id', cliente.id)
        .order('data', { ascending: true })
        .order('horario', { ascending: true })
        .limit(40);

    if (resAgendamentos.error) {
        throw criarErroIA(
            500,
            'Não foi possível carregar seus agendamentos para a assistente.',
            'Erro ao consultar agendamentos do cliente na IA:',
            resAgendamentos.error
        );
    }

    const agendamentos = resAgendamentos.data || [];
    const idsAgendamentos = agendamentos.map((item) => item.id).filter(Boolean);

    let estilos = [];
    try {
        const { data, error } = await supabaseClient
            .from('trabalhos_admin')
            .select('titulo, categoria')
            .order('ordem', { ascending: true })
            .limit(40);

        if (error) {
            console.error('Erro ao carregar o catálogo para a IA do cliente:', error);
        } else {
            estilos = data || [];
        }
    } catch (error) {
        console.error('Erro inesperado ao carregar o catálogo para a IA do cliente:', error);
    }

    let totalReferenciasEnviadas = 0;
    if (idsAgendamentos.length > 0) {
        try {
            const { count, error: erroImagens } = await supabaseClient
                .from('agendamento_imagens')
                .select('id', { count: 'exact', head: true })
                .in('agendamento_id', idsAgendamentos);

            if (erroImagens) {
                console.error('Erro ao contar referências da IA do cliente:', erroImagens);
            } else if (typeof count === 'number') {
                totalReferenciasEnviadas = count;
            }
        } catch (error) {
            console.error('Erro inesperado ao contar referências da IA do cliente:', error);
        }
    }

    const estilosCatalogo = Array.from(
        new Set(
            estilos
                .map((item) => item.categoria || item.titulo)
                .filter(Boolean)
        )
    );

    return {
        cliente: {
            nome: cliente.nome || 'Cliente',
            whatsapp: cliente.whatsapp || null,
        },
        agendamentos,
        totalReferenciasEnviadas,
        estilosCatalogo,
    };
}

function montarSystemInstruction(modo) {
    const base = [
        'Você é a assistente virtual do estúdio Marsali Tattoo para clientes autenticados.',
        'Responda em português acolhedor, claro e objetivo.',
        'Use apenas os dados do próprio cliente fornecidos no contexto para falar sobre agendamentos, datas, horários, status ou sinais.',
        'Nunca mencione nem assuma dados de outros clientes, métricas internas do estúdio ou informações administrativas.',
        'Nunca afirme que realizou alterações, cancelamentos, remarcações ou confirmações de pagamento no sistema; caso o cliente queira mudar algo, oriente como proceder pelo painel ou com o estúdio.',
    ];

    if (modo === 'agendamentos') {
        base.push(
            'Foque em esclarecer os agendamentos do cliente, próximos horários, status atuais e dúvidas sobre sinal de forma simples.'
        );
    } else if (modo === 'estilos_cuidados') {
        base.push(
            'Foque em orientações gerais sobre estilos de tatuagem e cuidados pré e pós-sessão, sem fazer diagnóstico médico.'
        );
    } else if (modo === 'ideia_tattoo') {
        base.push(
            'Ajude o cliente a organizar e descrever a ideia da tatuagem (conceito, estilo, local do corpo, tamanho aproximado e referências) para facilitar um futuro agendamento.'
        );
    }

    return base.join(' ');
}

async function responderIaCliente(
    { pergunta, modo = 'livre', cliente },
    supabaseClient = supabase
) {
    const perguntaLimpa = typeof pergunta === 'string' ? pergunta.trim() : '';
    if (!perguntaLimpa || perguntaLimpa.length > 1000) {
        throw criarErroIA(
            400,
            'A mensagem é obrigatória e deve ter até 1.000 caracteres.'
        );
    }

    const modoNormalizado = MODOS_VALIDOS.has(modo) ? modo : 'livre';
    const contexto = await montarContextoCliente(cliente, supabaseClient);
    const ai = await obterClienteGenAI();
    const modelos = obterListaModelos();
    let ultimoErro = null;
    let ultimoCodigo = 0;

    for (const nomeModelo of modelos) {
        for (let tentativa = 0; tentativa < 2; tentativa++) {
            try {
                const resposta = await ai.models.generateContent({
                    model: nomeModelo,
                    contents: [
                        `Contexto privado do cliente (JSON):\n${JSON.stringify(contexto)}`,
                        `Modo solicitado: ${modoNormalizado}`,
                        `Pergunta do cliente:\n${perguntaLimpa}`,
                    ],
                    config: {
                        systemInstruction: montarSystemInstruction(modoNormalizado),
                    },
                });

                const texto = typeof resposta?.text === 'string' ? resposta.text.trim() : '';
                if (!texto) {
                    throw criarErroIA(
                        502,
                        'A assistente não retornou uma resposta válida no momento.',
                        'Resposta vazia do modelo Gemini para IA do cliente:'
                    );
                }

                return {
                    resposta: texto,
                    contexto: {
                        modo: modoNormalizado,
                        totalAgendamentos: contexto.agendamentos.length,
                        totalReferenciasEnviadas: contexto.totalReferenciasEnviadas,
                        geradoEm: new Date().toISOString(),
                    },
                };
            } catch (error) {
                if (error?.statusCode && error.statusCode !== 502) {
                    throw error;
                }

                ultimoErro = error;
                ultimoCodigo = extrairCodigoErroGemini(error);
                console.error(`Erro ao chamar o modelo Gemini (${nomeModelo}) para IA do cliente:`, error);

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
            'Cota do Gemini excedida para IA do cliente',
            ultimoErro
        );
    }

    if (ultimoCodigo === 503) {
        throw criarErroIA(
            503,
            'A IA está com alta demanda no momento. Tente novamente em instantes.',
            'Modelo Gemini indisponível para IA do cliente (503)',
            ultimoErro
        );
    }

    throw criarErroIA(
        502,
        'Não foi possível consultar a assistente no momento.',
        'Erro ao chamar o modelo Gemini na IA do cliente',
        ultimoErro
    );
}

module.exports = {
    responderIaCliente,
    montarContextoCliente,
};