import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Paintbrush } from 'lucide-react';
import { apiUrl } from '../lib/api';
import '../styles/avaliacoes.css';

const ITENS_POR_CARREGAMENTO = 3;

function NotaPinceis({ nota, rotulo }) {
  return (
    <div className="avaliacoes-nota" role="img" aria-label={rotulo}>
      {Array.from({ length: 5 }, (_, indice) => (
        <Paintbrush
          key={indice}
          aria-hidden="true"
          className={indice < nota ? 'ativo' : ''}
          size={18}
        />
      ))}
    </div>
  );
}

function CartaoAvaliacao({ avaliacao }) {
  return (
    <article className="avaliacao-card">
      <NotaPinceis
        nota={avaliacao.nota}
        rotulo={`Nota ${avaliacao.nota} de 5`}
      />

      {avaliacao.foto_url && (
        <a
          className="avaliacao-card-foto"
          href={avaliacao.foto_url}
          target="_blank"
          rel="noreferrer"
          aria-label="Abrir foto da tatuagem em uma nova aba"
        >
          <img
            src={avaliacao.foto_url}
            alt="Tatuagem enviada com a avaliação"
            loading="lazy"
          />
        </a>
      )}

      {avaliacao.feedback && (
        <p className="avaliacao-card-feedback">{avaliacao.feedback}</p>
      )}

      {avaliacao.nome_usuario && (
        <p className="avaliacao-card-nome">{avaliacao.nome_usuario}</p>
      )}
    </article>
  );
}

function Avaliacoes() {
  const [avaliacoes, setAvaliacoes] = useState([]);
  const [total, setTotal] = useState(0);
  const [notaMedia, setNotaMedia] = useState(0);
  const [carregando, setCarregando] = useState(true);
  const [carregandoMais, setCarregandoMais] = useState(false);
  const [erro, setErro] = useState('');
  const [tentativa, setTentativa] = useState(0);

  useEffect(() => {
    let ativo = true;
    let carregamentoEmAndamento = false;

    async function carregarAvaliacoes() {
      if (carregamentoEmAndamento) return;
      carregamentoEmAndamento = true;

      try {
        const resposta = await fetch(
          `${apiUrl('/avaliacoes')}?limite=${ITENS_POR_CARREGAMENTO}&inicio=0`,
          { cache: 'no-store' }
        );
        const corpo = await resposta.json().catch(() => ({}));
        if (!resposta.ok) {
          throw new Error(corpo.erro || 'Não foi possível carregar as avaliações.');
        }
        if (
          !Array.isArray(corpo.avaliacoes) ||
          !Number.isInteger(corpo.total) ||
          typeof corpo.notaMedia !== 'number'
        ) {
          throw new Error('A API retornou dados de avaliações inválidos.');
        }

        if (ativo) {
          setAvaliacoes(corpo.avaliacoes);
          setTotal(corpo.total);
          setNotaMedia(corpo.notaMedia);
        }
      } catch (erroCarregamento) {
        if (ativo) {
          setErro(
            erroCarregamento.message || 'Ocorreu um erro ao carregar as avaliações.'
          );
        }
      } finally {
        if (ativo) setCarregando(false);
        carregamentoEmAndamento = false;
      }
    }

    function atualizarQuandoVisivel() {
      if (!document.hidden) void carregarAvaliacoes();
    }

    void carregarAvaliacoes();
    window.addEventListener('focus', atualizarQuandoVisivel);
    document.addEventListener('visibilitychange', atualizarQuandoVisivel);

    return () => {
      ativo = false;
      window.removeEventListener('focus', atualizarQuandoVisivel);
      document.removeEventListener('visibilitychange', atualizarQuandoVisivel);
    };
  }, [tentativa]);

  async function carregarMais() {
    setCarregandoMais(true);
    setErro('');

    try {
      const resposta = await fetch(
        `${apiUrl('/avaliacoes')}?limite=${ITENS_POR_CARREGAMENTO}&inicio=${avaliacoes.length}`,
        { cache: 'no-store' }
      );
      const corpo = await resposta.json().catch(() => ({}));
      if (!resposta.ok) {
        throw new Error(corpo.erro || 'Não foi possível carregar mais avaliações.');
      }
      if (!Array.isArray(corpo.avaliacoes)) {
        throw new Error('A API retornou dados de avaliações inválidos.');
      }

      setAvaliacoes((atuais) => {
        const idsAtuais = new Set(atuais.map((item) => item.id));
        return [
          ...atuais,
          ...corpo.avaliacoes.filter((item) => !idsAtuais.has(item.id)),
        ];
      });
    } catch (erroCarregamento) {
      setErro(
        erroCarregamento.message || 'Ocorreu um erro ao carregar mais avaliações.'
      );
    } finally {
      setCarregandoMais(false);
    }
  }

  return (
    <section className="avaliacoes" id="avaliacoes">
      <div className="avaliacoes-container">
        <header className="avaliacoes-header">
          <p className="avaliacoes-label">Experiências reais</p>
          <h2>O que dizem nossos clientes</h2>
          <div className="avaliacoes-divider" aria-hidden="true" />
          {!carregando && !erro && total > 0 && (
            <div className="avaliacoes-resumo" aria-label="Resumo das avaliações">
              <NotaPinceis
                nota={Math.round(notaMedia)}
                rotulo={`Média de ${notaMedia.toFixed(1)} de 5`}
              />
              <p>
                <strong>{notaMedia.toFixed(1).replace('.', ',')}</strong> de 5
                <span aria-hidden="true"> · </span>
                {total} {total === 1 ? 'avaliação' : 'avaliações'}
              </p>
            </div>
          )}
        </header>

        <div className="avaliacoes-lista" aria-live="polite">
          {carregando && <p className="avaliacoes-estado" role="status">Carregando avaliações...</p>}
          {erro && <p className="avaliacoes-estado erro" role="alert">{erro}</p>}
          {!carregando && !erro && total === 0 && (
            <p className="avaliacoes-estado">As avaliações dos clientes aparecerão aqui.</p>
          )}
          {avaliacoes.map((avaliacao) => (
            <CartaoAvaliacao key={avaliacao.id} avaliacao={avaliacao} />
          ))}
        </div>

        {erro && !carregando && (
          <button
            className="avaliacoes-acao-secundaria"
            type="button"
            onClick={() => {
              setErro('');
              setCarregando(true);
              setTentativa((atual) => atual + 1);
            }}
          >
            Tentar novamente
          </button>
        )}

        {!carregando && !erro && avaliacoes.length < total && (
          <button
            className="avaliacoes-acao-secundaria"
            type="button"
            onClick={carregarMais}
            disabled={carregandoMais}
          >
            {carregandoMais ? 'Carregando...' : 'Ver mais avaliações'}
          </button>
        )}

        <Link className="avaliacoes-acao-principal" to="/Avaliar">
          Deixe sua avaliação
        </Link>
      </div>
    </section>
  );
}

export default Avaliacoes;
