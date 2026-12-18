const test = require('node:test');
const assert = require('node:assert/strict');

process.env.SUPABASE_URL ||= 'https://example.supabase.co';
process.env.SUPABASE_SECRET_KEY ||= 'test-secret-key';

const requireAdmin = require('../middleware/requireAdmin');
const requireCliente = require('../middleware/requireCliente');

function criarResposta() {
    return {
        statusCode: null,
        body: null,
        status(code) {
            this.statusCode = code;
            return this;
        },
        json(body) {
            this.body = body;
            return this;
        },
    };
}

test('requireAdmin rejeita requisição sem token', async () => {
    const middleware = requireAdmin.createRequireAdmin({
        auth: { getUser: async () => assert.fail('não deve consultar auth') },
    });
    const resposta = criarResposta();

    await middleware({ headers: {} }, resposta, assert.fail);

    assert.equal(resposta.statusCode, 401);
});

test('requireAdmin bloqueia usuário autenticado fora da lista de admins', async () => {
    const originalAdminEmail = process.env.ADMIN_EMAIL;
    const originalAdminEmails = process.env.ADMIN_EMAILS;
    process.env.ADMIN_EMAIL = 'admin@example.com';
    process.env.ADMIN_EMAILS = '';

    try {
        const middleware = requireAdmin.createRequireAdmin({
            auth: {
                getUser: async () => ({
                    data: { user: { id: 'user-1', email: 'cliente@example.com' } },
                    error: null,
                }),
            },
        });
        const resposta = criarResposta();

        await middleware(
            { headers: { authorization: 'Bearer valid-token' } },
            resposta,
            assert.fail
        );

        assert.equal(resposta.statusCode, 403);
    } finally {
        if (originalAdminEmail === undefined) delete process.env.ADMIN_EMAIL;
        else process.env.ADMIN_EMAIL = originalAdminEmail;
        if (originalAdminEmails === undefined) delete process.env.ADMIN_EMAILS;
        else process.env.ADMIN_EMAILS = originalAdminEmails;
    }
});

test('requireCliente associa o perfil que pertence ao usuário autenticado', async () => {
    const cliente = { id: 'cliente-1', nome: 'Cliente' };
    const middleware = requireCliente.createRequireCliente({
        auth: {
            getUser: async () => ({
                data: { user: { id: 'auth-user-1' } },
                error: null,
            }),
        },
        from(tabela) {
            assert.equal(tabela, 'clientes');
            return {
                select() { return this; },
                eq(coluna, valor) {
                    assert.equal(coluna, 'auth_user_id');
                    assert.equal(valor, 'auth-user-1');
                    return this;
                },
                maybeSingle: async () => ({ data: cliente, error: null }),
            };
        },
    });
    const req = { headers: { authorization: 'Bearer valid-token' } };
    const resposta = criarResposta();
    let chamadoNext = false;

    await middleware(req, resposta, () => { chamadoNext = true; });

    assert.equal(req.cliente, cliente);
    assert.equal(chamadoNext, true);
});

test('requireCliente rejeita sessão ausente', async () => {
    const middleware = requireCliente.createRequireCliente({
        auth: { getUser: async () => assert.fail('não deve consultar auth') },
    });
    const resposta = criarResposta();

    await middleware({ headers: {} }, resposta, assert.fail);

    assert.equal(resposta.statusCode, 401);
});
