import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Paintbrush, X } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { apiUrl } from '../lib/api';
import '../styles/avaliar.css';

const TAMANHO_MAXIMO_FOTO = 5 * 1024 * 1024;
const TIPOS_FOTO = new Set(['image/jpeg', 'image/png', 'image/webp']);

function Avaliar() {
  const [perfil, setPerfil] = useState({
    carregado: false,
    autenticado: false,
    nomeUsuario: null,
  });
  const [nota, setNota] = useState(0);
  const [feedback, setFeedback] = useState('');
  const [mostrarNome, setMostrarNome] = useState(false);
  const [foto, setFoto] = useState(null);
  const [fotoPreview, setFotoPreview] = useState('');
  const [fotoAutorizada, setFotoAutorizada] = useState(false);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState('');
  const [enviada, setEnviada] = useState(false);

  useEffect(() => {
    let ativo = true;

    async function carregarPerfil() {
      try {
        const { data: { session }, error: erroSessao } =
          await supabase.auth.getSession();
        if (erroSessao) throw erroSessao;

        const headers = session?.access_token
          ? { Authorization: `Bearer ${session.access_token}` }
          : undefined;
        const resposta = await fetch(apiUrl('/avaliacoes/formulario'), {
          headers,
        });
        const corpo = await resposta.json().catch(() => ({}));
        if (!resposta.ok) {
          throw new Error(corpo.erro || 'Não foi possível verificar a sessão.');
        }
        if (ativo) {
          setPerfil({
            carregado: true,
            autenticado: corpo.autenticado === true,
            nomeUsuario:
              typeof corpo.nomeUsuario === 'string' ? corpo.nomeUsuario : null,
          });
        }
      } catch {
        if (ativo) {
          setPerfil({
            carregado: true,
            autenticado: false,
            nomeUsuario: null,
          });
        }
      }
    }

    void carregarPerfil();
    return () => {
      ativo = false;
    };
  }, []);

  useEffect(() => {
    return () => {
      if (fotoPreview) URL.revokeObjectURL(fotoPreview);
    };
  }, [fotoPreview]);

  function selecionarFoto(evento) {
    const arquivo = evento.target.files?.[0] || null;
    setErro('');

    if (!arquivo) {
      setFoto(null);
      setFotoPreview('');
      setFotoAutorizada(false);
      return;
    }

    if (!TIPOS_FOTO.has(arquivo.type)) {
      setErro('Escolha uma foto JPEG, PNG ou WebP.');
      evento.target.value = '';
      return;
    }

    if (arquivo.size > TAMANHO_MAXIMO_FOTO) {
      setErro('A foto deve ter no máximo 5 MB.');
      evento.target.value = '';
      return;
    }

    setFoto(arquivo);
    setFotoPreview(URL.createObjectURL(arquivo));
    setFotoAutorizada(false);
  }

  async function enviarAvaliacao(evento) {
    evento.preventDefault();
    if (carregando || nota < 1 || nota > 5) return;

    setCarregando(true);
    setErro('');

    try {
      const { data: { session }, error: erroSessao } =
        await supabase.auth.getSession();
      if (erroSessao) throw erroSessao;

      const formulario = new FormData();
      formulario.set('nota', String(nota));
      formulario.set('feedback', feedback);
      formulario.set('mostrarNome', String(mostrarNome));
      formulario.set('fotoAutorizada', String(fotoAutorizada));
      formulario.set('website', '');
      if (foto) formulario.set('foto', foto);

      const resposta = await fetch(apiUrl('/avaliacoes'), {
        method: 'POST',
        headers: session?.access_token
          ? { Authorization: `Bearer ${session.access_token}` }
          : undefined,
        body: formulario,
      });
      const corpo = await resposta.json().catch(() => ({}));
      if (!resposta.ok) {
        throw new Error(corpo.erro || 'Não foi possível enviar sua avaliação.');
      }

      setEnviada(true);
    } catch (erroEnvio) {
      setErro(
        erroEnvio.message || 'Ocorreu um erro ao enviar sua avaliação.'
      );
    } finally {
      setCarregando(false);
    }
  }

  return (
    <main className="avaliar-page">
      <Link className="avaliar-voltar" to="/">Voltar ao início</Link>

      <section className="avaliar-cartao">
        <p className="avaliar-eyebrow">Sua experiência importa</p>
        <h1>Avalie sua experiência</h1>
        <p className="avaliar-introducao">
          Sua avaliação será revisada antes de aparecer publicamente no site.
        </p>

        {enviada ? (
          <div className="avaliar-sucesso" role="status">
            <h2>Obrigada pela avaliação!</h2>
            <p>
              Recebemos seu comentário. Ele ficará pendente até a aprovação da
              Leticia.
            </p>
            <Link to="/">Voltar ao início</Link>
          </div>
        ) : (
          <form className="avaliar-formulario" onSubmit={enviarAvaliacao}>
            <fieldset className="avaliar-nota">
              <legend>Escolha uma nota de 1 a 5</legend>
              <div className="avaliar-nota-opcoes">
                {[1, 2, 3, 4, 5].map((valor) => (
                  <button
                    key={valor}
                    type="button"
                    className={valor <= nota ? 'selecionado' : ''}
                    aria-label={`${valor} ${valor === 1 ? 'pincel' : 'pincéis'} de 5`}
                    aria-pressed={nota === valor}
                    onClick={() => setNota(valor)}
                    disabled={carregando}
                  >
                    <Paintbrush size={30} aria-hidden="true" />
                  </button>
                ))}
              </div>
            </fieldset>

            <label className="avaliar-campo" htmlFor="avaliacao-feedback">
              Feedback <span>(opcional)</span>
              <textarea
                id="avaliacao-feedback"
                value={feedback}
                onChange={(evento) => setFeedback(evento.target.value)}
                maxLength={1000}
                rows={5}
                placeholder="Conte um pouco sobre sua experiência..."
                disabled={carregando}
              />
              <small>{feedback.length}/1000 caracteres</small>
            </label>

            <div className="avaliar-campo">
              <label htmlFor="avaliacao-foto">
                Foto da tatuagem <span>(opcional)</span>
              </label>
              <input
                id="avaliacao-foto"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={selecionarFoto}
                disabled={carregando}
              />
              {fotoPreview && (
                <div className="avaliar-foto-preview">
                  <img src={fotoPreview} alt="Prévia da foto selecionada" />
                  <button
                    type="button"
                    aria-label="Remover foto"
                    onClick={() => {
                      setFoto(null);
                      setFotoPreview('');
                      setFotoAutorizada(false);
                    }}
                    disabled={carregando}
                  >
                    <X size={18} aria-hidden="true" />
                  </button>
                </div>
              )}
              {foto && (
                <label className="avaliar-consentimento">
                  <input
                    type="checkbox"
                    checked={fotoAutorizada}
                    onChange={(evento) => setFotoAutorizada(evento.target.checked)}
                    disabled={carregando}
                    required
                  />
                  Confirmo que tenho autorização para compartilhar esta foto e
                  que ela poderá ser exibida publicamente após aprovação.
                </label>
              )}
            </div>

            {perfil.autenticado && perfil.nomeUsuario && (
              <label className="avaliar-consentimento">
                <input
                  type="checkbox"
                  checked={mostrarNome}
                  onChange={(evento) => setMostrarNome(evento.target.checked)}
                  disabled={carregando}
                />
                Exibir meu nome de usuário ({perfil.nomeUsuario}) na avaliação
              </label>
            )}

            {!perfil.autenticado && (
              <p className="avaliar-aviso-anonimo">
                Sua avaliação será enviada como anônima. Entrar na conta é
                opcional.
                {' '}
                <Link to="/LoginCliente" state={{ from: '/Avaliar' }}>
                  Entrar na conta
                </Link>
              </p>
            )}

            {erro && <p className="avaliar-erro" role="alert">{erro}</p>}

            <button
              className="avaliar-enviar"
              type="submit"
              disabled={carregando || !perfil.carregado || nota < 1}
            >
              {carregando ? 'Enviando...' : 'Enviar avaliação'}
            </button>
          </form>
        )}
      </section>
    </main>
  );
}

export default Avaliar;
