import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';

import fundoCadastro from '../assets/login-image/image-login.jpg';
import logoMarsali from '../assets/logo/marsali-tatoo-logo-fundo-none.png';
import AvisoPrivacidadeCurto from '../components/AvisoPrivacidadeCurto';
import BonecoNeve from '../components/temas/natal/BonecoNeve';

function CadastroCliente() {
    const [nome, setNome] = useState('');
    const [email, setEmail] = useState('');
    const [senha, setSenha] = useState('');
    const [confirmarSenha, setConfirmarSenha] = useState('');

    const [mostrarSenha, setMostrarSenha] = useState(false);
    const [mostrarConfirmacao, setMostrarConfirmacao] = useState(false);

    const [carregando, setCarregando] = useState(false);
    const [mensagem, setMensagem] = useState('');
    const [erro, setErro] = useState('');

    const location = useLocation();
    const navigate = useNavigate();

    const rotaRetorno = location.state?.from;
    const destinoAposCadastro =
        typeof rotaRetorno === 'string' &&
        rotaRetorno.startsWith('/') &&
        !rotaRetorno.startsWith('//')
            ? rotaRetorno
            : '/Agendamento';

    function obterMensagemErroCadastro(error) {
        const detalhe = `${error?.message || ''} ${error?.code || ''}`.toLowerCase();

        if (
            detalhe.includes('already registered') ||
            detalhe.includes('already exists') ||
            detalhe.includes('user_already_exists')
        ) {
            return 'Este e-mail já está cadastrado. Tente fazer login ou redefinir sua senha.';
        }

        if (detalhe.includes('rate limit') || detalhe.includes('too many requests')) {
            return 'Muitas tentativas em pouco tempo. Aguarde alguns minutos e tente novamente.';
        }

        if (detalhe.includes('invalid email')) {
            return 'Informe um endereço de e-mail válido.';
        }

        return 'Ocorreu um erro ao cadastrar o usuário. Por favor, tente novamente.';
    }

    async function handleSubmit(event) {
        event.preventDefault();

        setMensagem('');
        setErro('');

        const nomeLimpo = nome.trim();
        const emailLimpo = email.trim();

        if (!nomeLimpo) {
            setErro('Informe seu nome antes de criar a conta.');
            return;
        }

        if (senha.length < 6) {
            setErro('A senha precisa ter pelo menos 6 caracteres.');
            return;
        }

        if (senha.length > 72) {
            setErro('A senha não pode ter mais de 72 caracteres.');
            return;
        }

        if (senha !== confirmarSenha) {
            setErro('As senhas não coincidem.');
            return;
        }

        setCarregando(true);

        try {
            const { data, error } = await supabase.auth.signUp({
                email: emailLimpo,
                password: senha,
                options: {
                    data: {
                        nome: nomeLimpo,
                    },
                },
            });

            if (error) {
                throw error;
            }

            if (data.session) {
                navigate(destinoAposCadastro, { replace: true });
                return;
            }

            setMensagem(
                'Cadastro realizado com sucesso! Por favor, verifique seu e-mail para confirmar sua conta. Em seguida, faça login para acessar o sistema.'
            );

            setNome('');
            setEmail('');
            setSenha('');
            setConfirmarSenha('');
        } catch (error) {
            console.error('Erro ao cadastrar usuário:', error);
            setErro(obterMensagemErroCadastro(error));
        } finally {
            setCarregando(false);
        }
    }

    return (
        <>
            <main className="cadastro-page">
                <div className="cadastro-image">
                    <img
                        src={fundoCadastro}
                        alt=""
                        aria-hidden="true"
                    />
                </div>

                <Link
                    to="/"
                    className="cadastro-home-link"
                >
                    Voltar
                </Link>

                <section className="cadastro-content">
                    <div className="cadastro-brand">
                        <BonecoNeve
  bloco
  bonecos={[
    {
      id: 'principal',
      width: '46px',
      height: '50px',
      posicao: 'direita',
      offsetX: '-150px',
      offsetY: '1px',
      rotate: -2,
    }
  ]}
>
                        <img src={logoMarsali} alt="Marsali Tattoo" />
                        </BonecoNeve>

                        <h1>Criar conta</h1>
<BonecoNeve
  bloco
  bonecos={[
    {
      id: 'companheiro',
      width: '34px',
      height: '38px',
      posicao: '20%',
      offsetY: '2px',
      flip: true,
      rotate: 15,
    },
  ]}
>
                        <p>Crie sua conta para acompanhar seus agendamentos.</p>
                        </BonecoNeve>
                    </div>

                    <form
                        className="cadastro-form"
                        onSubmit={handleSubmit}
                    >
                        <div className="cadastro-field">
                            <label htmlFor="cadastro-nome">
                                Nome
                            </label>

                            <input
                                id="cadastro-nome"
                                type="text"
                                value={nome}
                                onChange={(event) => setNome(event.target.value)}
                                placeholder="Digite seu nome"
                                autoComplete="name"
                                maxLength={50}
                                required
                            />
                        </div>

                        <div className="cadastro-field">
                            <label htmlFor="cadastro-email">
                                E-mail
                            </label>

                            <input
                                id="cadastro-email"
                                type="email"
                                value={email}
                                onChange={(event) => setEmail(event.target.value)}
                                placeholder="seuemail@exemplo.com"
                                autoComplete="email"
                                required
                            />
                        </div>

                        <div className="cadastro-field">
                            <label htmlFor="cadastro-senha">
                                Senha
                            </label>

                            <div className="cadastro-password-wrapper">
                                <input
                                    id="cadastro-senha"
                                    type={mostrarSenha ? 'text' : 'password'}
                                    value={senha}
                                    onChange={(event) => setSenha(event.target.value)}
                                    placeholder="Mínimo 6 caracteres"
                                    autoComplete="new-password"
                                    minLength={6}
                                    maxLength={72}
                                    required
                                />

                                <button
                                    type="button"
                                    className="cadastro-password-toggle"
                                    onClick={() => setMostrarSenha((prev) => !prev)}
                                    aria-label={mostrarSenha ? 'Ocultar senha' : 'Mostrar senha'}
                                >
                                    {mostrarSenha ? 'Ocultar' : 'Mostrar'}
                                </button>
                            </div>
                        </div>

                        <div className="cadastro-field">
                            <label htmlFor="cadastro-confirmar-senha">
                                Confirmar senha
                            </label>

                            <div className="cadastro-password-wrapper">
                                <input
                                    id="cadastro-confirmar-senha"
                                    type={mostrarConfirmacao ? 'text' : 'password'}
                                    value={confirmarSenha}
                                    onChange={(event) => setConfirmarSenha(event.target.value)}
                                    placeholder="Digite sua senha novamente"
                                    autoComplete="new-password"
                                    minLength={6}
                                    maxLength={72}
                                    required
                                />

                                <button
                                    type="button"
                                    className="cadastro-password-toggle"
                                    onClick={() => setMostrarConfirmacao((prev) => !prev)}
                                    aria-label={mostrarConfirmacao ? 'Ocultar senha' : 'Mostrar senha'}
                                >
                                    {mostrarConfirmacao ? 'Ocultar' : 'Mostrar'}
                                </button>
                            </div>
                        </div>

<BonecoNeve
  bloco
  bonecos={[
    {
      id: 'companheiro',
      width: '34px',
      height: '38px',
      posicao: '10%',
      offsetY: '2px',
      flip: true,
      rotate: 4,
    },
  ]}
>
                        <button
                            type="submit"
                            disabled={carregando}
                        >
                            {carregando ? 'Criando conta...' : 'Criar minha conta'}
                        </button>
                        </BonecoNeve>

                        <AvisoPrivacidadeCurto texto="Seus dados de cadastro são utilizados para sua conta e atendimentos no estúdio." />

                        {mensagem && (
                            <p className="cadastro-message" role="status">
                                {mensagem}
                            </p>
                        )}

                        {erro && (
                            <p className="cadastro-error" role="alert">
                                {erro}
                            </p>
                        )}
                    </form>

<BonecoNeve
  bloco
  bonecos={[
    {
      id: 'principal',
      width: '46px',
      height: '50px',
      posicao: 'centro',
      offsetX: '-1px',
      offsetY: '19px',
      rotate: -5,
    },
  ]}
>
                    <p className="cadastro-login-link">
                        Já possui uma conta?{' '}
                        <Link to="/LoginCliente" state={location.state}>Entrar</Link>
                    </p>
                    </BonecoNeve>
                </section>
            </main>
        </>
    );
}

export default CadastroCliente;