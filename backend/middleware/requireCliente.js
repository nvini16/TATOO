const supabase = require('../lib/supabase');

async function obterOuCriarCliente(user, supabaseClient) {
    const {
        data: clienteExistente,
        error: erroBusca,
    } = await supabaseClient
        .from('clientes')
        .select('id, nome, whatsapp, criado_em')
        .eq('auth_user_id', user.id)
        .maybeSingle();

    if (erroBusca) {
        throw erroBusca;
    }

    if (clienteExistente) {
        return clienteExistente;
    }

    const nomeSugerido =
        user.user_metadata?.full_name?.trim() ||
        user.user_metadata?.name?.trim() ||
        user.email?.split('@')[0]?.trim() ||
        'Cliente';

    const {
        data: novoCliente,
        error: erroInsercao,
    } = await supabaseClient
        .from('clientes')
        .insert({
            auth_user_id: user.id,
            nome: nomeSugerido,
            whatsapp: null,
        })
        .select('id, nome, whatsapp, criado_em')
        .single();

    if (erroInsercao) {
        const { data: reconsulta } = await supabaseClient
            .from('clientes')
            .select('id, nome, whatsapp, criado_em')
            .eq('auth_user_id', user.id)
            .maybeSingle();

        if (reconsulta) {
            return reconsulta;
        }

        throw erroInsercao;
    }

    return novoCliente;
}

function createRequireCliente(supabaseClient = supabase) {
    return async function requireCliente(req, res, next) {
        try {
            const authorization = req.headers.authorization;

            if (!authorization || !/^Bearer\s+/i.test(authorization)) {
                return res.status(401).json({
                    erro: 'Autenticação necessária.',
                });
            }

            const token = authorization.replace(/^Bearer\s+/i, '').trim();

            if (!token) {
                return res.status(401).json({
                    erro: 'Token de autenticação não informado.',
                });
            }

            const {
                data: { user },
                error: erroAuth,
            } = await supabaseClient.auth.getUser(token);

            if (erroAuth || !user) {
                return res.status(401).json({
                    erro: 'Sessão inválida ou expirada.',
                });
            }

            const cliente = await obterOuCriarCliente(user, supabaseClient);

            req.usuario = user;
            req.cliente = cliente;

            return next();
        } catch (erro) {
            return next(erro);
        }
    };
}

const requireCliente = createRequireCliente();

module.exports = requireCliente;
module.exports.createRequireCliente = createRequireCliente;