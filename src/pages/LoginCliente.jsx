import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';

import '../styles/loginCliente.css';

import fundoLogin from '../assets/login-image/image-login.jpg';
import logoMarsali from '../assets/logo/marsali-tatoo-logo-fundo-none.png';
import AvisoPrivacidadeCurto from '../components/AvisoPrivacidadeCurto';

function LoginCliente() {
    const [email, setEmail] = useState('');
    const [senha, setSenha] = useState('');
    const [mostrarSenha, setMostrarSenha] = useState(false);
    const [carregando, setCarregando] = useState(false);
    const [carregandoGoogle, setCarregandoGoogle] = useState(false);
    const [erro, setErro] = useState('');

    const location = useLocation();
    const navigate = useNavigate();

    const rotaRetorno = location.state?.from;
    const destinoAposLogin =
        typeof rotaRetorno === 'string' &&
        rotaRetorno.startsWith('/') &&
        !rotaRetorno.startsWith('//')
            ? rotaRetorno
            : '/Agendamento';

    const ocupado = carregando || carregandoGoogle;

    async function handleSubmit(event) {
        event.preventDefault();

        if (ocupado) return;

        setErro('');
        setCarregando(true);

        try {
            const { error } = await supabase.auth.signInWithPassword({
                email: email.trim(),
                password: senha,
            });

            if (error) {
                throw error;
            }

            navigate(destinoAposLogin, { replace: true });
        } catch (error) {
            console.error('Erro ao entrar na conta do cliente:', error);
            setErro(
                'Não foi possível entrar. Verifique seu e-mail e sua senha.'
            );
        } finally {
            setCarregando(false);
        }
    }

    async function handleLoginGoogle() {
        if (ocupado) return;

        setErro('');
        setCarregandoGoogle(true);

        try {
            const basePath = (import.meta.env.BASE_URL || '/').replace(/\/+$/, '');
            const caminhoDestino = destinoAposLogin.startsWith('/')
                ? destinoAposLogin
                : `/${destinoAposLogin}`;
            const redirectTo = `${window.location.origin}${basePath}${caminhoDestino}`;

            const { error } = await supabase.auth.signInWithOAuth({
                provider: 'google',
                options: {
                    redirectTo,
                },
            });

            if (error) {
                throw error;
            }
        } catch (error) {
            console.error('Erro ao entrar com Google:', error);
            setErro('Não foi possível iniciar o login com o Google.');
            setCarregandoGoogle(false);
        }
    }

    return (
        <main
            className="login-cliente-page"
            style={{ backgroundImage: `url(${fundoLogin})` }}
        >
            <div className="login-cliente-overlay" aria-hidden="true" />

            <Link to="/" className="login-cliente-home-link">
                Voltar ao início
            </Link>

            <section className="login-cliente-content">
                <img
                    src={logoMarsali}
                    alt="Marsali Tattoo"
                    className="login-cliente-logo"
                />

                <h1>Bem-vindo de volta</h1>

                <p className="login-cliente-description">
                    Entre na sua conta para continuar.
                </p>

                <form onSubmit={handleSubmit}>
                    <div className="login-cliente-field">
                        <label htmlFor="login-cliente-email">
                            E-mail
                        </label>

                        <input
                            id="login-cliente-email"
                            type="email"
                            value={email}
                            onChange={(event) => setEmail(event.target.value)}
                            placeholder="Seu e-mail"
                            autoComplete="email"
                            disabled={ocupado}
                            required
                        />
                    </div>

                    <div className="login-cliente-field">
                        <label htmlFor="login-cliente-senha">
                            Senha
                        </label>

                        <div className="login-cliente-password-wrapper">
                            <input
                                id="login-cliente-senha"
                                type={mostrarSenha ? 'text' : 'password'}
                                value={senha}
                                onChange={(event) => setSenha(event.target.value)}
                                placeholder="Sua senha"
                                autoComplete="current-password"
                                disabled={ocupado}
                                required
                            />

                            <button
                                type="button"
                                className="login-cliente-password-toggle"
                                onClick={() => setMostrarSenha((prev) => !prev)}
                                disabled={ocupado}
                                aria-label={mostrarSenha ? 'Ocultar senha' : 'Mostrar senha'}
                            >
                                {mostrarSenha ? 'Ocultar' : 'Mostrar'}
                            </button>
                        </div>
                    </div>

                    {erro && (
                        <p className="login-cliente-error" role="alert">
                            {erro}
                        </p>
                    )}

                    <button
                        type="submit"
                        className="login-cliente-button"
                        disabled={ocupado}
                    >
                        {carregando ? 'Entrando...' : 'Entrar'}
                    </button>
                </form>

                <div className="login-cliente-divider" role="separator" aria-hidden="true">
                    <span>ou</span>
                </div>

                <button
                    type="button"
                    className="login-cliente-google-button"
                    onClick={handleLoginGoogle}
                    disabled={ocupado}
                >
                    {carregandoGoogle ? 'Redirecionando...' : 'Entrar com Google'}
                </button>

                <AvisoPrivacidadeCurto texto="Autenticação segura para acesso à sua área do cliente." />

                <p className="login-cliente-register">
                    Ainda não possui uma conta?{' '}
                    <Link to="/CadastroCliente" state={location.state}>
                        Cadastre-se
                    </Link>
                </p>
            </section>
        </main>
    );
}

export default LoginCliente;