const { createHmac } = require('node:crypto');

const LIMITE_AVALIACOES = 3;
const JANELA_SEGUNDOS = 60 * 60;

function criarLimitadorAvaliacoes({
    supabaseClient,
    segredo = process.env.SUPABASE_SECRET_KEY,
    limite = LIMITE_AVALIACOES,
    janelaSegundos = JANELA_SEGUNDOS,
} = {}) {
    return async function limitarEnviosDeAvaliacao(req, res, next) {
        const ip = req.ip || req.socket?.remoteAddress;

        if (!ip || !segredo) {
            console.error('Não foi possível identificar a origem da avaliação.');
            return res.status(503).json({
                erro: 'Não foi possível verificar o limite de envios. Tente novamente.',
            });
        }

        const identificador = createHmac('sha256', segredo)
            .update(ip)
            .digest('hex');

        try {
            const { data, error } = await supabaseClient.rpc(
                'registrar_tentativa_avaliacao',
                {
                    p_identificador: identificador,
                    p_limite: limite,
                    p_janela_segundos: janelaSegundos,
                }
            );

            if (error) throw error;

            const resultado = Array.isArray(data) ? data[0] : data;
            if (!resultado || typeof resultado.permitido !== 'boolean') {
                throw new Error('Resposta inválida do limite de avaliações.');
            }

            if (!resultado.permitido) {
                const retryAfter = Math.max(
                    1,
                    Math.ceil(Number(resultado.retry_after_segundos) || janelaSegundos)
                );
                res.set('Retry-After', String(retryAfter));
                return res.status(429).json({
                    erro: 'Você atingiu o limite de avaliações. Tente novamente mais tarde.',
                });
            }

            return next();
        } catch (error) {
            console.error('Erro ao verificar limite de avaliações:', error);
            return res.status(503).json({
                erro: 'Não foi possível verificar o limite de envios. Tente novamente.',
            });
        }
    };
}

module.exports = criarLimitadorAvaliacoes;
