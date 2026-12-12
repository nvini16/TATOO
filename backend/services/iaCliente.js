const supabase = require('../lib/supabase');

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

    const [resAgendamentos, resEstilos] = await Promise.all([
        supabaseClient
            .from('agendamentos')
            .select(
                'id, arte, estilo, descricao, data, horario, status, pagamento_sinal, valor_sinal, criado_em'
            )
            .eq('cliente_id', cliente.id)
            .order('data', { ascending: true })
            .order('horario', { ascending: true })
            .limit(40),
        supabaseClient
            .from('trabalhos_admin')
            .select('titulo, categoria')
            .order('ordem', { ascending: true })
            .limit(40),
    ]);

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

    let totalReferenciasEnviadas = 0;
    if (idsAgendamentos.length > 0) {
        const { count, error: erroImagens } = await supabaseClient
            .from('agendamento_imagens')
            .select('id', { count: 'exact', head: true })
            .in('agendamento_id', idsAgendamentos);

        if (!erroImagens && typeof count === 'number') {
            totalReferenciasEnviadas = count;
        }
    }

    const estilosCatalogo = Array.from(
        new Set(
            (resEstilos.data || [])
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
    const modelo = process.env.GEMINI_MODEL || 'gemini-2.5-flash';

    try {
        const resposta = await ai.models.generateContent({
            model: modelo,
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
        if (error?.statusCode) {
            throw error;
        }

        throw criarErroIA(
            502,
            'Não foi possível consultar a assistente no momento.',
            'Erro ao chamar @google/genai na IA do cliente:',
            error
        );
    }
}

module.exports = {
    responderIaCliente,
};