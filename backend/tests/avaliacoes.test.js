const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');

process.env.SUPABASE_URL ||= 'https://example.supabase.co';
process.env.SUPABASE_SECRET_KEY ||= 'test-secret-key';

const { criarRotasAvaliacoes } = require('../routes/avaliacoes');

const AVALIACAO_ID = '123e4567-e89b-42d3-a456-426614174000';
const ADMIN_ID = '123e4567-e89b-42d3-a456-426614174001';

async function comServidor(teste) {
    const app = express();
    app.use(express.json());
    app.use(criarRotasAvaliacoes({
        supabaseClient: teste.supabaseClient,
        middlewareAdmin(req, res, next) {
            req.admin = { id: ADMIN_ID };
            next();
        },
    }));

    const servidor = app.listen(0);
    await new Promise((resolve) => servidor.once('listening', resolve));

    try {
        const endereco = servidor.address();
        await teste.teste(`http://127.0.0.1:${endereco.port}`);
    } finally {
        await new Promise((resolve, reject) => {
            servidor.close((error) => error ? reject(error) : resolve());
        });
    }
}

function criarSupabaseSimulado({
    resultadoLista = { data: [], count: 0, error: null },
    resultadoAtualizacao = { data: null, error: null },
} = {}) {
    const operacoes = { filtros: [], intervalo: null, atualizacao: null };
    const consulta = {
        select(colunas, opcoes) {
            operacoes.colunas = colunas;
            operacoes.opcoes = opcoes;
            return this;
        },
        order(coluna, opcoes) {
            operacoes.ordem ||= [];
            operacoes.ordem.push({ coluna, opcoes });
            return this;
        },
        eq(coluna, valor) {
            operacoes.filtros.push({ coluna, valor });
            return this;
        },
        range(inicio, fim) {
            operacoes.intervalo = { inicio, fim };
            return this;
        },
        update(valores) {
            operacoes.atualizacao = valores;
            return this;
        },
        maybeSingle() {
            return Promise.resolve(resultadoAtualizacao);
        },
        then(resolve, reject) {
            return Promise.resolve(resultadoLista).then(resolve, reject);
        },
    };

    return {
        operacoes,
        supabaseClient: {
            from(tabela) {
                operacoes.tabela = tabela;
                return consulta;
            },
        },
    };
}

test('lista avaliações com filtros de status e anonimato e paginação', async () => {
    const avaliacao = {
        id: AVALIACAO_ID,
        nota: 5,
        anonimato: true,
        status: 'pendente',
    };
    const simulacao = criarSupabaseSimulado({
        resultadoLista: { data: [avaliacao], count: 21, error: null },
    });

    await comServidor({
        supabaseClient: simulacao.supabaseClient,
        async teste(baseUrl) {
            const resposta = await fetch(
                `${baseUrl}/admin/avaliacoes?status=pendente&identificacao=anonima&pagina=2`
            );
            const corpo = await resposta.json();

            assert.equal(resposta.status, 200);
            assert.deepEqual(corpo.avaliacoes, [avaliacao]);
            assert.equal(corpo.total, 21);
            assert.equal(corpo.pagina, 2);
            assert.deepEqual(simulacao.operacoes.filtros, [
                { coluna: 'status', valor: 'pendente' },
                { coluna: 'anonimato', valor: true },
            ]);
            assert.deepEqual(simulacao.operacoes.intervalo, {
                inicio: 20,
                fim: 39,
            });
        },
    });
});

test('rejeita filtros e página inválidos antes de consultar o banco', async () => {
    const simulacao = criarSupabaseSimulado();

    await comServidor({
        supabaseClient: simulacao.supabaseClient,
        async teste(baseUrl) {
            const respostaStatus = await fetch(
                `${baseUrl}/admin/avaliacoes?status=oculta`
            );
            const respostaPagina = await fetch(
                `${baseUrl}/admin/avaliacoes?pagina=0`
            );

            assert.equal(respostaStatus.status, 400);
            assert.equal(respostaPagina.status, 400);
            assert.equal(simulacao.operacoes.tabela, undefined);
        },
    });
});

test('atualiza status e registra a identidade da administradora', async () => {
    const avaliacao = { id: AVALIACAO_ID, status: 'aprovada' };
    const simulacao = criarSupabaseSimulado({
        resultadoAtualizacao: { data: avaliacao, error: null },
    });

    await comServidor({
        supabaseClient: simulacao.supabaseClient,
        async teste(baseUrl) {
            const resposta = await fetch(
                `${baseUrl}/admin/avaliacoes/${AVALIACAO_ID}`,
                {
                    method: 'PATCH',
                    headers: { 'content-type': 'application/json' },
                    body: JSON.stringify({ status: 'aprovada' }),
                }
            );
            const corpo = await resposta.json();

            assert.equal(resposta.status, 200);
            assert.deepEqual(corpo.avaliacao, avaliacao);
            assert.equal(simulacao.operacoes.atualizacao.status, 'aprovada');
            assert.equal(
                simulacao.operacoes.atualizacao.moderado_por,
                ADMIN_ID
            );
            assert.ok(simulacao.operacoes.atualizacao.moderado_em);
        },
    });
});

test('rejeita status e identificadores inválidos na moderação', async () => {
    const simulacao = criarSupabaseSimulado();

    await comServidor({
        supabaseClient: simulacao.supabaseClient,
        async teste(baseUrl) {
            const respostaId = await fetch(
                `${baseUrl}/admin/avaliacoes/id-invalido`,
                {
                    method: 'PATCH',
                    headers: { 'content-type': 'application/json' },
                    body: JSON.stringify({ status: 'aprovada' }),
                }
            );
            const respostaStatus = await fetch(
                `${baseUrl}/admin/avaliacoes/${AVALIACAO_ID}`,
                {
                    method: 'PATCH',
                    headers: { 'content-type': 'application/json' },
                    body: JSON.stringify({ status: 'oculta' }),
                }
            );

            assert.equal(respostaId.status, 400);
            assert.equal(respostaStatus.status, 400);
            assert.equal(simulacao.operacoes.atualizacao, null);
        },
    });
});

test('retorna 404 quando a avaliação alvo não existe', async () => {
    const simulacao = criarSupabaseSimulado({
        resultadoAtualizacao: { data: null, error: null },
    });

    await comServidor({
        supabaseClient: simulacao.supabaseClient,
        async teste(baseUrl) {
            const resposta = await fetch(
                `${baseUrl}/admin/avaliacoes/${AVALIACAO_ID}`,
                {
                    method: 'PATCH',
                    headers: { 'content-type': 'application/json' },
                    body: JSON.stringify({ status: 'rejeitada' }),
                }
            );

            assert.equal(resposta.status, 404);
        },
    });
});
