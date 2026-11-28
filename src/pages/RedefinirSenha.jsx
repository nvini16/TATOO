import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';

function RedefinirSenha() {
    const [email, setEmail] = useState('');
    const [senha, setSenha] = useState('');
    const [confirmarSenha, setConfirmarSenha] = useState('');
    const [mostrarSenha, setMostrarSenha] = useState(false);
    const [mostrarConfirmacao, setMostrarConfirmacao] = useState(false);
    const [modoRedefinicao, setModoRedefinicao] = useState(false);
    const [carregando, setCarregando] = useState(false);
    const [mensagem, setMensagem] = useState('');
    const [erro, setErro] = useState('');

    useEffect(() => {
        let ativo = true;

        const {
            data: { subscription },
        } = supabase.auth.onAuthStateChange((evento) => {
            if (!ativo) return;

            if (evento === 'PASSWORD_RECOVERY') {
                setModoRedefinicao(true);
                setErro('');
                setMensagem('');
            }
        });

        return () => {
            ativo = false;
            subscription.unsubscribe();
        };
    }, []);

    async function solicitarRecuperacao(event) {
        event.preventDefault();

        if (carregando) return;

        setCarregando(true);
        setMensagem('');
        setErro('');

        try {
            const baseUrl = new URL(import.meta.env.BASE_URL || '/', window.location.origin);
            const redirectUrl = new URL('RedefinirSenha', baseUrl).toString();

            const { error } = await supabase.auth.resetPasswordForEmail(
                email.trim(),
                {
                    redirectTo: redirectUrl,
                }
            );

            if (error) {
                throw error;
            }

            setMensagem(
                'Se o e-mail estiver cadastrado, você receberá as instruções para redefinir sua senha.'
            );
        } catch (error) {
            console.error('Erro ao solicitar recuperação de senha:', error);

            setErro(
                error.message || 'Não foi possível solicitar a recuperação de senha.'
            );
        } finally {
            setCarregando(false);
        }
    }

    async function salvarNovaSenha(event) {
        event.preventDefault();

        if (carregando) return;

        setMensagem('');
        setErro('');

        if (senha.length < 6) {
            setErro('A senha deve ter pelo menos 6 caracteres.');
            return;
        }

        if (senha !== confirmarSenha) {
            setErro('As senhas não coincidem.');
            return;
        }

        setCarregando(true);

        try {
            const { error } = await supabase.auth.updateUser({
                password: senha,
            });

            if (error) {
                throw error;
            }

            setMensagem(
                'Senha redefinida com sucesso. Você já pode acessar o painel administrativo.'
            );

            setSenha('');
            setConfirmarSenha('');
            setMostrarSenha(false);
            setMostrarConfirmacao(false);
            setModoRedefinicao(false);

            await supabase.auth.signOut();
        } catch (error) {
            console.error('Erro ao redefinir senha:', error);

            setErro(
                error.message || 'Não foi possível redefinir senha.'
            );
        } finally {
            setCarregando(false);
        }
    }

    return (
        <main className="login-admin-page">
            <section className="login-admin-content">
                <h1>Recuperar senha</h1>

                {!modoRedefinicao ? (
                    <>
                        <p>
                            Informe seu e-mail administrativo para receber as instruções de recuperação.
                        </p>

                        <form onSubmit={solicitarRecuperacao}>
                            <label htmlFor="recuperacao-email">
                                E-mail
                            </label>

                            <input
                                type="email"
                                id="recuperacao-email"
                                value={email}
                                onChange={(event) => setEmail(event.target.value)}
                                placeholder="Digite seu e-mail administrativo"
                                autoComplete="email"
                                required
                            />

                            <button type="submit" disabled={carregando}>
                                {carregando ? 'Enviando...' : 'Enviar e-mail de recuperação'}
                            </button>
                        </form>
                    </>
                ) : (
                    <>
                        <p>
                            Cadastre sua nova senha para acessar o painel.
                        </p>

                        <form onSubmit={salvarNovaSenha}>
                            <label htmlFor="nova-senha">
                                Nova senha
                            </label>

                            <div className="login-admin-password-wrapper">
                                <input
                                    type={mostrarSenha ? 'text' : 'password'}
                                    id="nova-senha"
                                    value={senha}
                                    onChange={(event) => setSenha(event.target.value)}
                                    autoComplete="new-password"
                                    minLength={6}
                                    required
                                />

                                <button
                                    type="button"
                                    className="login-admin-password-toggle"
                                    onClick={() => setMostrarSenha((prev) => !prev)}
                                    aria-label={mostrarSenha ? 'Ocultar nova senha' : 'Mostrar nova senha'}
                                >
                                    {mostrarSenha ? 'Ocultar' : 'Mostrar'}
                                </button>
                            </div>

                            <label htmlFor="confirmar-senha">
                                Confirmar nova senha
                            </label>

                            <div className="login-admin-password-wrapper">
                                <input
                                    type={mostrarConfirmacao ? 'text' : 'password'}
                                    id="confirmar-senha"
                                    value={confirmarSenha}
                                    onChange={(event) => setConfirmarSenha(event.target.value)}
                                    autoComplete="new-password"
                                    minLength={6}
                                    required
                                />

                                <button
                                    type="button"
                                    className="login-admin-password-toggle"
                                    onClick={() => setMostrarConfirmacao((prev) => !prev)}
                                    aria-label={
                                        mostrarConfirmacao
                                            ? 'Ocultar confirmação de senha'
                                            : 'Mostrar confirmação de senha'
                                    }
                                >
                                    {mostrarConfirmacao ? 'Ocultar' : 'Mostrar'}
                                </button>
                            </div>

                            <button
                                type="submit"
                                disabled={carregando}
                            >
                                {carregando ? 'Salvando...' : 'Salvar nova senha'}
                            </button>
                        </form>
                    </>
                )}

                {mensagem && (
                    <p role="status">{mensagem}</p>
                )}

                {erro && (
                    <p role="alert">{erro}</p>
                )}

                <Link to="/LoginAdmin">
                    Voltar para login
                </Link>
            </section>
        </main>
    );
}

export default RedefinirSenha;