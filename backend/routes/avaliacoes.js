const express = require('express');
const { randomUUID } = require('node:crypto');
const imageType = require('image-type');
const supabase = require('../lib/supabase');
const requireAdmin = require('../middleware/requireAdmin');
const upload = require('../middleware/upload');
const criarLimitadorAvaliacoes = require('../middleware/rateLimitAvaliacoes');

const STATUS_AVALIACAO = new Set(['pendente', 'aprovada', 'rejeitada']);
const IDENTIFICACAO_AVALIACAO = new Set(['anonima', 'identificada']);
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ITENS_POR_PAGINA = 20;
const TIPOS_FOTO = new Map([
    ['image/jpeg', 'jpg'],
    ['image/png', 'png'],
    ['image/webp', 'webp'],
]);
const TAMANHO_MAXIMO_FEEDBACK = 1000;
const TAMANHO_MAXIMO_LISTA_PUBLICA = 12;

async function obterSessaoOpcional(req, supabaseClient) {
    const authorization = req.headers.authorization;
    if (!authorization) return null;

    if (!/^Bearer\s+/i.test(authorization)) {
        const erro = new Error('Cabeçalho de autenticação inválido.');
        erro.statusCode = 401;
        throw erro;
    }

    const token = authorization.replace(/^Bearer\s+/i, '').trim();
    if (!token) {
        const erro = new Error('Token de autenticação não informado.');
        erro.statusCode = 401;
        throw erro;
    }

    const {
        data: { user },
        error,
    } = await supabaseClient.auth.getUser(token);

    if (error || !user) {
        const erro = new Error('Sessão inválida ou expirada.');
        erro.statusCode = 401;
        throw erro;
    }

    return user;
}

async function obterPerfilPublico(user, supabaseClient) {
    if (!user) return { clienteId: null, nomeUsuario: null };

    const { data: cliente, error } = await supabaseClient
        .from('clientes')
        .select('id, nome')
        .eq('auth_user_id', user.id)
        .maybeSingle();

    if (error) throw error;

    const nomeUsuario =
        user.user_metadata?.nickname?.trim() ||
        user.user_metadata?.full_name?.trim() ||
        user.user_metadata?.name?.trim() ||
        cliente?.nome?.trim() ||
        null;

    return {
        clienteId: cliente?.id || null,
        nomeUsuario,
    };
}

function criarRotasAvaliacoes({
    supabaseClient = supabase,
    middlewareAdmin = requireAdmin,
    uploadMiddleware = upload,
    middlewareLimiteAvaliacoes = criarLimitadorAvaliacoes({
        supabaseClient,
    }),
} = {}) {
    const router = express.Router();

    router.get('/avaliacoes/formulario', async (req, res) => {
        try {
            const user = await obterSessaoOpcional(req, supabaseClient);
            if (!user) {
                return res.status(200).json({
                    autenticado: false,
                    nomeUsuario: null,
                });
            }

            const perfil = await obterPerfilPublico(user, supabaseClient);
            return res.status(200).json({
                autenticado: true,
                nomeUsuario: perfil.nomeUsuario,
            });
        } catch (error) {
            if (error.statusCode) {
                return res.status(error.statusCode).json({ erro: error.message });
            }
            console.error('Erro ao preparar formulário de avaliação:', error);
            return res.status(500).json({
                erro: 'Não foi possível preparar o formulário de avaliação.',
            });
        }
    });

    router.get('/avaliacoes', async (req, res) => {
        res.set('Cache-Control', 'no-store');
        const limite = Number(req.query.limite || 3);
        const inicio = Number(req.query.inicio || 0);

        if (
            !Number.isSafeInteger(limite) ||
            limite < 1 ||
            limite > TAMANHO_MAXIMO_LISTA_PUBLICA ||
            !Number.isSafeInteger(inicio) ||
            inicio < 0
        ) {
            return res.status(400).json({ erro: 'Intervalo de avaliações inválido.' });
        }

        try {
            const [resultadoLista, resultadoResumo] = await Promise.all([
                supabaseClient
                    .from('avaliacoes_publicas')
                    .select('id, nota, feedback, foto_url, nome_usuario, criado_em', {
                        count: 'exact',
                    })
                    .order('nota', { ascending: false })
                    .order('criado_em', { ascending: false })
                    .order('id', { ascending: true })
                    .range(inicio, inicio + limite - 1),
                supabaseClient
                    .from('avaliacoes_resumo')
                    .select('nota_media, total')
                    .single(),
            ]);

            if (
                resultadoLista.error ||
                !Array.isArray(resultadoLista.data) ||
                !Number.isInteger(resultadoLista.count) ||
                resultadoResumo.error ||
                !resultadoResumo.data
            ) {
                console.error(
                    'Erro ao consultar avaliações públicas:',
                    resultadoLista.error || resultadoResumo.error
                );
                return res.status(500).json({
                    erro: 'Não foi possível carregar as avaliações.',
                });
            }

            return res.status(200).json({
                avaliacoes: resultadoLista.data,
                total: resultadoLista.count,
                notaMedia: Number(resultadoResumo.data.nota_media) || 0,
            });
        } catch (error) {
            console.error('Erro inesperado ao consultar avaliações públicas:', error);
            return res.status(500).json({
                erro: 'Ocorreu um erro ao carregar as avaliações.',
            });
        }
    });

    router.post(
        '/avaliacoes',
        middlewareLimiteAvaliacoes,
        uploadMiddleware.single('foto'),
        uploadMiddleware.validarConteudo,
        async (req, res) => {
            if (typeof req.body?.website === 'string' && req.body.website.trim()) {
                return res.status(400).json({ erro: 'Envio inválido.' });
            }

            const nota = Number(req.body?.nota);
            const feedbackInformado = req.body?.feedback;
            const feedback =
                typeof feedbackInformado === 'string'
                    ? feedbackInformado.trim()
                    : '';
            const mostrarNome = req.body?.mostrarNome === 'true';
            const fotoAutorizada = req.body?.fotoAutorizada === 'true';

            if (!Number.isInteger(nota) || nota < 1 || nota > 5) {
                return res.status(400).json({
                    erro: 'A nota deve ser um número inteiro de 1 a 5.',
                });
            }

            if (
                feedbackInformado !== undefined &&
                typeof feedbackInformado !== 'string'
            ) {
                return res.status(400).json({ erro: 'Feedback inválido.' });
            }

            if (feedback.length > TAMANHO_MAXIMO_FEEDBACK) {
                return res.status(400).json({
                    erro: `O feedback deve ter no máximo ${TAMANHO_MAXIMO_FEEDBACK} caracteres.`,
                });
            }

            if (req.file && !fotoAutorizada) {
                return res.status(400).json({
                    erro: 'Confirme que tem autorização para compartilhar a foto.',
                });
            }

            let user;
            let perfil;
            try {
                user = await obterSessaoOpcional(req, supabaseClient);
                perfil = await obterPerfilPublico(user, supabaseClient);
            } catch (error) {
                if (error.statusCode) {
                    return res.status(error.statusCode).json({ erro: error.message });
                }
                console.error('Erro ao validar sessão para avaliação:', error);
                return res.status(500).json({
                    erro: 'Não foi possível validar a sessão.',
                });
            }

            if (mostrarNome && !user) {
                return res.status(400).json({
                    erro: 'É necessário entrar na conta para exibir o nome de usuário.',
                });
            }

            if (mostrarNome && !perfil.nomeUsuario) {
                return res.status(400).json({
                    erro: 'Não há um nome de usuário disponível para exibir.',
                });
            }

            const anonimato = !user || !mostrarNome;
            let fotoPath;
            let fotoUrl;

            if (req.file) {
                const tipoDetectado = imageType(req.file.buffer);
                const extensao = tipoDetectado && TIPOS_FOTO.get(tipoDetectado.mime);

                if (!extensao || tipoDetectado.mime !== req.file.mimetype) {
                    return res.status(400).json({
                        erro: 'O arquivo enviado não é uma imagem compatível.',
                    });
                }

                fotoPath = `avaliacoes/${randomUUID()}.${extensao}`;
                try {
                    const { error: erroUpload } = await supabaseClient.storage
                        .from('avaliacoes-fotos')
                        .upload(fotoPath, req.file.buffer, {
                            contentType: tipoDetectado.mime,
                            upsert: false,
                        });

                    if (erroUpload) throw erroUpload;

                    const { data: urlPublica } = supabaseClient.storage
                        .from('avaliacoes-fotos')
                        .getPublicUrl(fotoPath);
                    fotoUrl = urlPublica?.publicUrl;

                    if (!fotoUrl) {
                        throw new Error('Não foi possível gerar a URL da foto.');
                    }
                } catch (error) {
                    console.error('Erro ao enviar foto da avaliação:', error);
                    return res.status(500).json({
                        erro: 'Não foi possível enviar a foto. Tente novamente.',
                    });
                }
            }

            try {
                const { data, error } = await supabaseClient
                    .from('avaliacoes')
                    .insert({
                        nota,
                        feedback: feedback || null,
                        foto_url: fotoUrl || null,
                        foto_path: fotoPath || null,
                        foto_autorizada: Boolean(req.file && fotoAutorizada),
                        anonimato,
                        nome_usuario: anonimato ? null : perfil.nomeUsuario,
                        origem: 'qr',
                        status: 'pendente',
                        cliente_id: perfil.clienteId,
                        auth_user_id: user?.id || null,
                    })
                    .select('id')
                    .single();

                if (error) throw error;

                return res.status(201).json({
                    mensagem: 'Avaliação recebida e aguardando aprovação.',
                    id: data.id,
                });
            } catch (error) {
                console.error('Erro ao registrar avaliação:', error);
                if (fotoPath) {
                    const { error: erroRemocao } = await supabaseClient.storage
                        .from('avaliacoes-fotos')
                        .remove([fotoPath]);
                    if (erroRemocao) {
                        console.error(
                            'Erro ao remover foto de avaliação após falha do registro:',
                            erroRemocao
                        );
                    }
                }
                return res.status(500).json({
                    erro: 'Não foi possível registrar a avaliação.',
                });
            }
        }
    );

    router.get('/admin/avaliacoes', middlewareAdmin, async (req, res) => {
        const { status, identificacao } = req.query;
        const pagina = Number(req.query.pagina || 1);

        if (status && !STATUS_AVALIACAO.has(status)) {
            return res.status(400).json({ erro: 'Filtro de status inválido.' });
        }

        if (identificacao && !IDENTIFICACAO_AVALIACAO.has(identificacao)) {
            return res.status(400).json({ erro: 'Filtro de identificação inválido.' });
        }

        if (!Number.isSafeInteger(pagina) || pagina < 1) {
            return res.status(400).json({ erro: 'Número de página inválido.' });
        }

        try {
            let consulta = supabaseClient
                .from('avaliacoes')
                .select(
                    'id, nota, feedback, foto_url, foto_path, foto_autorizada, anonimato, nome_usuario, origem, status, cliente_id, auth_user_id, criado_em, atualizado_em, moderado_em, moderado_por',
                    { count: 'exact' }
                )
                .order('criado_em', { ascending: false })
                .order('id', { ascending: true });

            if (status) {
                consulta = consulta.eq('status', status);
            }

            if (identificacao === 'anonima') {
                consulta = consulta.eq('anonimato', true);
            } else if (identificacao === 'identificada') {
                consulta = consulta.eq('anonimato', false);
            }

            const inicio = (pagina - 1) * ITENS_POR_PAGINA;
            const { data, error, count } = await consulta.range(
                inicio,
                inicio + ITENS_POR_PAGINA - 1
            );

            if (error || !Array.isArray(data) || !Number.isInteger(count)) {
                console.error('Erro ao consultar avaliações:', error);
                return res.status(500).json({
                    erro: 'Não foi possível carregar as avaliações.',
                });
            }

            return res.status(200).json({
                avaliacoes: data,
                total: count,
                pagina,
                porPagina: ITENS_POR_PAGINA,
            });
        } catch (error) {
            console.error('Erro inesperado ao consultar avaliações:', error);
            return res.status(500).json({
                erro: 'Ocorreu um erro ao carregar as avaliações.',
            });
        }
    });

    router.patch('/admin/avaliacoes/:id', middlewareAdmin, async (req, res) => {
        const { id } = req.params;
        const { status } = req.body || {};

        if (!UUID_REGEX.test(id)) {
            return res.status(400).json({ erro: 'Identificador inválido.' });
        }

        if (!STATUS_AVALIACAO.has(status)) {
            return res.status(400).json({
                erro: 'Status inválido. Use pendente, aprovada ou rejeitada.',
            });
        }

        try {
            const { data, error } = await supabaseClient
                .from('avaliacoes')
                .update({
                    status,
                    moderado_em: status === 'pendente' ? null : new Date().toISOString(),
                    moderado_por: status === 'pendente' ? null : req.admin.id,
                })
                .eq('id', id)
                .select(
                    'id, nota, feedback, foto_url, anonimato, nome_usuario, origem, status, criado_em, atualizado_em, moderado_em, moderado_por'
                )
                .maybeSingle();

            if (error) {
                console.error('Erro ao atualizar status da avaliação:', error);
                return res.status(500).json({
                    erro: 'Não foi possível atualizar a avaliação.',
                });
            }

            if (!data) {
                return res.status(404).json({ erro: 'Avaliação não encontrada.' });
            }

            return res.status(200).json({ avaliacao: data });
        } catch (error) {
            console.error('Erro inesperado ao atualizar avaliação:', error);
            return res.status(500).json({
                erro: 'Ocorreu um erro ao atualizar a avaliação.',
            });
        }
    });

    return router;
}

module.exports = criarRotasAvaliacoes();
module.exports.criarRotasAvaliacoes = criarRotasAvaliacoes;
