import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';

const API_URL = import.meta.env.VITE_API_URL || '';

function obterMensagemErroLogin(error) {
    const detalhe = `${error?.message || ''} ${error?.code || ''}`.toLowerCase();

    if (
        detalhe.includes('invalid login credentials') ||
        detalhe.includes('invalid_credentials')
    ) {
        return 'E-mail ou senha inválidos.';
    }

    if (detalhe.includes('email not confirmed')) {
        return 'Confirme seu e-mail antes de acessar o painel administrativo.';
    }

    if (detalhe.includes('rate limit') || detalhe.includes('too many requests')) {
        return 'Muitas tentativas seguidas. Aguarde um momento e tente novamente.';
    }

    return error?.message || 'Não foi possível realizar o login.';
}

function LoginAdmin() {
    const [email, setEmail] = useState('');
    const [senha, setSenha] = useState('');
    const [mostrarSenha, setMostrarSenha] = useState(false);
    const [carregando, setCarregando] = useState(false);
    const [mensagem, setMensagem] = useState('');
    const [erro, setErro] = useState('');

    const navigate = useNavigate();
    const verificandoRef = useRef(false);

    useEffect(() => {
        let ativo = true;

        async function verificarAcesso(session) {
            if (!session || verificandoRef.current) return;

            verificandoRef.current = true;

            if (ativo) {
                setErro('');
                setMensagem('');
            }

            try {
                const resposta = await fetch(
                    `${API_URL}/api/admin/verify`,
                    {
                        headers: {
                            Authorization: `Bearer ${session.access_token}`,
                        },
                    }
                );

                if (!ativo) return;

                if (resposta.status === 401 || resposta.status === 403) {
                    await supabase.auth.signOut();

                    if (ativo) {
                        setErro(
                            'Este e-mail não tem autorização para acessar o painel administrativo.'
                        );
                    }

                    return;
                }

                if (!resposta.ok) {
                    throw new Error(
                        'Não foi possível verificar a autorização administrativa.'
                    );
                }

                navigate('/Insights', { replace: true });
            } catch (error) {
                if (ativo) {
                    setErro(
                        error.message ||
                        'Erro ao verificar o acesso administrativo.'
                    );
                }
            } finally {
                verificandoRef.current = false;
            }
        }

        async function verificarSessao() {
            const { data: { session }, error } =
                await supabase.auth.getSession();

            if (!ativo) return;

            if (error) {
                setErro('Não foi possível verificar a sessão.');
                return;
            }

            if (session) {
                await verificarAcesso(session);
            }
        }

        void verificarSessao();

        const { data: { subscription } } =
            supabase.auth.onAuthStateChange((evento, session) => {
                if (evento === 'SIGNED_IN' && session) {
                    void verificarAcesso(session);
                }
            });

        return () => {
            ativo = false;
            subscription.unsubscribe();
        };
    }, [navigate]);

    async function handleSubmit(event) {
        event.preventDefault();

        if (carregando) return;

        setCarregando(true);
        setMensagem('');
        setErro('');

        try {
            const { error } = await supabase.auth.signInWithPassword({
                email: email.trim(),
                password: senha,
            });

            if (error) {
                throw error;
            }
        } catch (error) {
            console.error('Erro ao entrar no painel administrativo:', error);
            setErro(obterMensagemErroLogin(error));
        } finally {
            setCarregando(false);
        }
    }

    return (
        <main className="login-admin-page">
            <section className="login-admin-content">
                <h1>Acesso administrativo</h1>

                <p>
                    Entre com seu e-mail para acessar
                    o painel Marsali Tattoo.
                </p>

                <form onSubmit={handleSubmit}>
                    <label htmlFor="admin-email">
                        E-mail
                    </label>

                    <input
                        id="admin-email"
                        type="email"
                        value={email}
                        onChange={(event) =>
                            setEmail(event.target.value)
                        }
                        placeholder="Digite seu e-mail administrativo"
                        autoComplete="email"
                        required
                    />

                    <label htmlFor="admin-senha">
                        Senha
                    </label>

                    <div className="login-admin-password-wrapper">
                        <input
                            id="admin-senha"
                            type={mostrarSenha ? 'text' : 'password'}
                            value={senha}
                            onChange={(event) => setSenha(event.target.value)}
                            placeholder="Digite sua senha administrativa"
                            autoComplete="current-password"
                            required
                        />

                        <button
                            type="button"
                            className="login-admin-password-toggle"
                            onClick={() => setMostrarSenha((prev) => !prev)}
                            aria-label={mostrarSenha ? 'Ocultar senha' : 'Mostrar senha'}
                        >
                            {mostrarSenha ? 'Ocultar' : 'Mostrar'}
                        </button>
                    </div>

                    <button
                        type="submit"
                        disabled={carregando}
                    >
                        {carregando
                            ? 'Entrando...'
                            : 'Entrar'}
                    </button>

                    {mensagem && (
                        <p role="status">{mensagem}</p>
                    )}

                    {erro && (
                        <p role="alert">{erro}</p>
                    )}
                </form>

                <p>
                    <Link to="/RedefinirSenha" className="login-admin-link-redefinicao">
                        Esqueci minha senha
                    </Link>
                </p>

                <Link to="/">Voltar</Link>
            </section>
        </main>
    );
}

export default LoginAdmin;