const supabase = require('../lib/supabase');

function createRequireAdmin(supabaseClient = supabase) {
    return async function requireAdmin(req, res, next) {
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
                error,
            } = await supabaseClient.auth.getUser(token);

            if (error || !user) {
                return res.status(401).json({
                    erro: 'Sessão inválida ou expirada.',
                });
            }

            const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();

            const adminEmails = (process.env.ADMIN_EMAILS || '')
                .split(',')
                .map((email) => email.trim().toLowerCase())
                .filter(Boolean);

            const emailUsuario = user.email?.trim().toLowerCase();

            const emailAutorizado =
                Boolean(adminEmail && emailUsuario === adminEmail) ||
                Boolean(emailUsuario && adminEmails.includes(emailUsuario));

            if (!emailAutorizado) {
                return res.status(403).json({
                    erro: 'Acesso restrito à administradora.',
                });
            }

            req.admin = user;

            return next();
        } catch (erro) {
            return next(erro);
        }
    };
}

const requireAdmin = createRequireAdmin();

module.exports = requireAdmin;
module.exports.createRequireAdmin = createRequireAdmin;