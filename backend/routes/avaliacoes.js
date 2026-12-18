const express = require('express');
const supabase = require('../lib/supabase');
const requireAdmin = require('../middleware/requireAdmin');

const STATUS_AVALIACAO = new Set(['pendente', 'aprovada', 'rejeitada']);
const IDENTIFICACAO_AVALIACAO = new Set(['anonima', 'identificada']);
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ITENS_POR_PAGINA = 20;

function criarRotasAvaliacoes({
    supabaseClient = supabase,
    middlewareAdmin = requireAdmin,
} = {}) {
    const router = express.Router();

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
                    'id, nota, feedback, foto_url, foto_path, anonimato, nome_usuario, origem, status, cliente_id, auth_user_id, criado_em, atualizado_em, moderado_em, moderado_por',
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
