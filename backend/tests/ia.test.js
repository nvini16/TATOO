const test = require('node:test');
const assert = require('node:assert/strict');

process.env.SUPABASE_URL ||= 'https://example.supabase.co';
process.env.SUPABASE_SECRET_KEY ||= 'test-secret-key';

const { iaAdministrativa } = require('../services/iaAdministrativa');
const {
    responderIaCliente,
    montarContextoCliente,
} = require('../services/iaCliente');
const {
    obterListaModelos,
    extrairCodigoErroGemini,
    deveTentarProximoModelo,
} = require('../services/geminiModels');

test('IA administrativa rejeita pergunta vazia com erro de validação', async () => {
    await assert.rejects(
        iaAdministrativa({ pergunta: '  ' }, {}),
        (error) => error.statusCode === 400
    );
});

test('IA do cliente rejeita pergunta vazia antes de consultar o modelo', async () => {
    await assert.rejects(
        responderIaCliente({ pergunta: '', cliente: { id: 'cliente-1' } }, {}),
        (error) => error.statusCode === 400
    );
});

test('contexto do cliente mantém consulta de agendamentos restrita ao cliente autenticado', async () => {
    const cliente = { id: 'cliente-1', nome: 'Cliente' };
    const filtros = [];
    const supabaseSimulado = {
        from(tabela) {
            const consulta = {
                select() { return this; },
                eq(coluna, valor) {
                    filtros.push({ tabela, coluna, valor });
                    return this;
                },
                order() { return this; },
                limit() { return this; },
                in() { return Promise.resolve({ count: null, error: new Error('opcional') }); },
                then(resolve, reject) {
                    const resultado = tabela === 'agendamentos'
                        ? { data: [{ id: 'agenda-1' }], error: null }
                        : { data: null, error: new Error('catálogo indisponível') };
                    return Promise.resolve(resultado).then(resolve, reject);
                },
            };
            return consulta;
        },
    };
    const consoleErrorOriginal = console.error;
    console.error = () => {};
    let contexto;

    try {
        contexto = await montarContextoCliente(cliente, supabaseSimulado);
    } finally {
        console.error = consoleErrorOriginal;
    }

    assert.ok(filtros.some((filtro) =>
        filtro.tabela === 'agendamentos' &&
        filtro.coluna === 'cliente_id' &&
        filtro.valor === cliente.id
    ));
    assert.deepEqual(contexto.agendamentos, [{ id: 'agenda-1' }]);
    assert.deepEqual(contexto.estilosCatalogo, []);
});

test('fallback Gemini usa modelos comuns e identifica indisponibilidade e quota', () => {
    const modeloAnterior = process.env.GEMINI_MODEL;
    const fallbackAnterior = process.env.GEMINI_FALLBACK_MODELS;
    process.env.GEMINI_MODEL = 'modelo-principal';
    process.env.GEMINI_FALLBACK_MODELS = 'modelo-alternativo, modelo-principal';

    try {
        assert.deepEqual(obterListaModelos(), ['modelo-principal', 'modelo-alternativo']);
        assert.equal(extrairCodigoErroGemini({ status: 429 }), 429);
        assert.equal(extrairCodigoErroGemini({ message: 'UNAVAILABLE' }), 503);
        assert.equal(deveTentarProximoModelo(404), true);
        assert.equal(deveTentarProximoModelo(403), false);
    } finally {
        if (modeloAnterior === undefined) delete process.env.GEMINI_MODEL;
        else process.env.GEMINI_MODEL = modeloAnterior;
        if (fallbackAnterior === undefined) delete process.env.GEMINI_FALLBACK_MODELS;
        else process.env.GEMINI_FALLBACK_MODELS = fallbackAnterior;
    }
});
