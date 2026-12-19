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

function criarSupabasePublicoSimulado({
    user = null,
    cliente = null,
    avaliacoes = [],
    total = avaliacoes.length,
    notaMedia = 0,
    limiteEnvio = { permitido: true, retry_after_segundos: 3600 },
} = {}) {
    const chamadas = [];

    return {
        chamadas,
        auth: {
            async getUser(token) {
                chamadas.push({ tipo: 'auth', token });
                return user
                    ? { data: { user }, error: null }
                    : { data: { user: null }, error: new Error('sessão inválida') };
            },
        },
        async rpc(nome, parametros) {
            chamadas.push({ tipo: 'rpc', nome, parametros });
            return { data: [limiteEnvio], error: null };
        },
        from(tabela) {
            const operacao = { tabela };
            chamadas.push(operacao);
            const consulta = {
                select(colunas, opcoes) {
                    operacao.colunas = colunas;
                    operacao.opcoes = opcoes;
                    return this;
                },
                order(coluna, opcoes) {
                    operacao.ordem ||= [];
                    operacao.ordem.push({ coluna, opcoes });
                    return this;
                },
                range(inicio, fim) {
                    operacao.intervalo = { inicio, fim };
                    return this;
                },
                eq(coluna, valor) {
                    operacao.filtro = { coluna, valor };
                    return this;
                },
                maybeSingle() {
                    return Promise.resolve({ data: cliente, error: null });
                },
                insert(valores) {
                    operacao.valores = valores;
                    return this;
                },
                single() {
                    if (tabela === 'avaliacoes_resumo') {
                        return Promise.resolve({
                            data: { nota_media: notaMedia, total },
                            error: null,
                        });
                    }
                    return Promise.resolve({
                        data: { id: AVALIACAO_ID },
                        error: null,
                    });
                },
                then(resolve, reject) {
                    const resultado =
                        tabela === 'avaliacoes_publicas'
                            ? { data: avaliacoes, count: total, error: null }
                            : { data: { nota_media: notaMedia, total }, error: null };
                    return Promise.resolve(resultado).then(resolve, reject);
                },
            };
            return consulta;
        },
        storage: {
            from() {
                return {
                    upload: async () => ({ error: null }),
                    getPublicUrl: () => ({
                        data: { publicUrl: 'https://storage.example/foto.webp' },
                    }),
                    remove: async () => ({ error: null }),
                };
            },
        },
    };
}

test('endpoint público lista somente a view de aprovadas e retorna média', async () => {
    const avaliacao = {
        id: AVALIACAO_ID,
        nota: 5,
        nome_usuario: null,
        feedback: 'Adorei!',
    };
    const supabaseClient = criarSupabasePublicoSimulado({
        avaliacoes: [avaliacao],
        total: 4,
        notaMedia: 4.5,
    });

    await comServidor({
        supabaseClient,
        async teste(baseUrl) {
            const resposta = await fetch(`${baseUrl}/avaliacoes?limite=3&inicio=0`);
            const corpo = await resposta.json();

            assert.equal(resposta.status, 200);
            assert.equal(resposta.headers.get('cache-control'), 'no-store');
            assert.deepEqual(corpo.avaliacoes, [avaliacao]);
            assert.equal(corpo.notaMedia, 4.5);
            assert.equal(corpo.total, 4);
            assert.ok(supabaseClient.chamadas.some(
                (chamada) => chamada.tabela === 'avaliacoes_publicas'
            ));
            assert.ok(!supabaseClient.chamadas.some(
                (chamada) => chamada.tabela === 'avaliacoes'
            ));
        },
    });
});

test('envio público anônimo sempre cria avaliação pendente sem identidade', async () => {
    const supabaseClient = criarSupabasePublicoSimulado();

    await comServidor({
        supabaseClient,
        async teste(baseUrl) {
            const formulario = new FormData();
            formulario.set('nota', '5');
            formulario.set('feedback', '  Atendimento excelente!  ');
            formulario.set('mostrarNome', 'false');

            const resposta = await fetch(`${baseUrl}/avaliacoes`, {
                method: 'POST',
                body: formulario,
            });
            const corpo = await resposta.json();
            const insercao = supabaseClient.chamadas.find(
                (chamada) => chamada.tabela === 'avaliacoes'
            );

            assert.equal(resposta.status, 201, JSON.stringify(corpo));
            assert.match(corpo.mensagem, /aguardando aprovação/i);
            assert.equal(insercao.valores.nota, 5);
            assert.equal(insercao.valores.feedback, 'Atendimento excelente!');
            assert.equal(insercao.valores.status, 'pendente');
            assert.equal(insercao.valores.anonimato, true);
            assert.equal(insercao.valores.nome_usuario, null);
            assert.equal(insercao.valores.auth_user_id, null);
            assert.equal(insercao.valores.cliente_id, null);
        },
    });
});

test('envio autenticado usa nome e identidade obtidos pelo servidor', async () => {
    const supabaseClient = criarSupabasePublicoSimulado({
        user: {
            id: ADMIN_ID,
            user_metadata: { nickname: 'Tatuada' },
        },
        cliente: { id: AVALIACAO_ID, nome: 'Nome do perfil' },
    });

    await comServidor({
        supabaseClient,
        async teste(baseUrl) {
            const formulario = new FormData();
            formulario.set('nota', '4');
            formulario.set('mostrarNome', 'true');
            formulario.set('nome_usuario', 'Nome forjado');

            const resposta = await fetch(`${baseUrl}/avaliacoes`, {
                method: 'POST',
                headers: { authorization: 'Bearer token-valido' },
                body: formulario,
            });
            const insercao = supabaseClient.chamadas.find(
                (chamada) => chamada.tabela === 'avaliacoes'
            );

            assert.equal(resposta.status, 201);
            assert.equal(insercao.valores.anonimato, false);
            assert.equal(insercao.valores.nome_usuario, 'Tatuada');
            assert.equal(insercao.valores.auth_user_id, ADMIN_ID);
            assert.equal(insercao.valores.cliente_id, AVALIACAO_ID);
        },
    });
});

test('impede perfil anônimo de solicitar exibição de nome', async () => {
    const supabaseClient = criarSupabasePublicoSimulado();

    await comServidor({
        supabaseClient,
        async teste(baseUrl) {
            const formulario = new FormData();
            formulario.set('nota', '5');
            formulario.set('mostrarNome', 'true');
            const resposta = await fetch(`${baseUrl}/avaliacoes`, {
                method: 'POST',
                body: formulario,
            });

            assert.equal(resposta.status, 400);
            assert.equal(
                supabaseClient.chamadas.some(
                    (chamada) => chamada.tabela === 'avaliacoes'
                ),
                false
            );
        },
    });
});

test('rejeita nota fora do intervalo antes de consultar o banco', async () => {
    const supabaseClient = criarSupabasePublicoSimulado();

    await comServidor({
        supabaseClient,
        async teste(baseUrl) {
            const formulario = new FormData();
            formulario.set('nota', '6');
            const resposta = await fetch(`${baseUrl}/avaliacoes`, {
                method: 'POST',
                body: formulario,
            });

            assert.equal(resposta.status, 400);
            assert.equal(
                supabaseClient.chamadas.some(
                    (chamada) => chamada.tabela === 'avaliacoes'
                ),
                false
            );
        },
    });
});

test('limita envios públicos pela origem sem armazenar o IP em claro', async () => {
    const supabaseClient = criarSupabasePublicoSimulado({
        limiteEnvio: { permitido: false, retry_after_segundos: 120 },
    });

    await comServidor({
        supabaseClient,
        async teste(baseUrl) {
            const formulario = new FormData();
            formulario.set('nota', '5');

            const resposta = await fetch(`${baseUrl}/avaliacoes`, {
                method: 'POST',
                body: formulario,
            });
            const corpo = await resposta.json();
            const verificacaoLimite = supabaseClient.chamadas.find(
                (chamada) => chamada.tipo === 'rpc'
            );

            assert.equal(resposta.status, 429);
            assert.equal(resposta.headers.get('retry-after'), '120');
            assert.match(corpo.erro, /limite de avaliações/i);
            assert.equal(
                verificacaoLimite.nome,
                'registrar_tentativa_avaliacao'
            );
            assert.match(
                verificacaoLimite.parametros.p_identificador,
                /^[0-9a-f]{64}$/
            );
            assert.equal(
                supabaseClient.chamadas.some(
                    (chamada) => chamada.tabela === 'avaliacoes'
                ),
                false
            );
        },
    });
});
