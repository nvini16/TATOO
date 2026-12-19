import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Paintbrush } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { apiUrl } from '../lib/api';
import AdminLayout from '../components/AdminLayout';
import '../styles/avaliacoesAdmin.css';

const ITENS_POR_PAGINA = 20;

function formatarData(isoString) {
  if (!isoString) return 'Data indisponível';
  const data = new Date(isoString);
  if (Number.isNaN(data.getTime())) return 'Data indisponível';

  return data.toLocaleString('pt-BR', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

function AvaliacaoCard({ avaliacao, aoAlterarStatus, salvando }) {
  const identificada = !avaliacao.anonimato;
  const nome = identificada
    ? avaliacao.nome_usuario?.trim() || 'Nome não informado'
    : 'Anônimo';

  return (
    <article className="avaliacoes-admin-card">
      {avaliacao.foto_url && (
        <>
          <a
            className="avaliacoes-admin-foto"
            href={avaliacao.foto_url}
            target="_blank"
            rel="noreferrer"
            aria-label="Abrir foto da avaliação em uma nova aba"
          >
            <img src={avaliacao.foto_url} alt="Foto enviada com a avaliação" loading="lazy" />
          </a>
          <p className="avaliacoes-admin-autorizacao-foto">
            {avaliacao.foto_autorizada
              ? 'Autorização de publicação da foto confirmada'
              : 'Autorização de publicação da foto não registrada'}
          </p>
        </>
      )}

      <div className="avaliacoes-admin-card-conteudo">
        <div className="avaliacoes-admin-card-topo">
          <div className="avaliacoes-admin-nota" aria-label={`Nota ${avaliacao.nota} de 5`}>
            {Array.from({ length: 5 }, (_, indice) => (
              <Paintbrush
                key={indice}
                size={18}
                aria-hidden="true"
                className={indice < avaliacao.nota ? 'ativo' : ''}
              />
            ))}
            <span>{avaliacao.nota}/5</span>
          </div>
          <span className={`avaliacoes-admin-status ${avaliacao.status}`}>
            {avaliacao.status}
          </span>
        </div>

        <div className="avaliacoes-admin-identidade">
          <strong>{nome}</strong>
          {!identificada && (
            <span className="avaliacoes-admin-tag-anonimo">Anônimo</span>
          )}
          <span className="avaliacoes-admin-origem">
            {avaliacao.origem === 'qr' ? 'QR Code' : 'Cadastro manual'}
          </span>
        </div>

        {avaliacao.feedback ? (
          <p className="avaliacoes-admin-feedback">{avaliacao.feedback}</p>
        ) : (
          <p className="avaliacoes-admin-sem-feedback">Sem comentário.</p>
        )}

        <time dateTime={avaliacao.criado_em}>
          Recebida em {formatarData(avaliacao.criado_em)}
        </time>

        <div className="avaliacoes-admin-acoes">
          {avaliacao.status !== 'aprovada' && (
            <button
              type="button"
              className="aprovar"
              onClick={() => aoAlterarStatus(avaliacao.id, 'aprovada')}
              disabled={salvando}
            >
              Aprovar
            </button>
          )}
          {avaliacao.status === 'aprovada' && (
            <button
              type="button"
              className="ocultar"
              onClick={() => aoAlterarStatus(avaliacao.id, 'rejeitada')}
              disabled={salvando}
            >
              Ocultar
            </button>
          )}
          {avaliacao.status === 'pendente' && (
            <button
              type="button"
              className="rejeitar"
              onClick={() => aoAlterarStatus(avaliacao.id, 'rejeitada')}
              disabled={salvando}
            >
              Rejeitar
            </button>
          )}
          {avaliacao.status === 'rejeitada' && (
            <button
              type="button"
              className="reabrir"
              onClick={() => aoAlterarStatus(avaliacao.id, 'pendente')}
              disabled={salvando}
            >
              Reabrir
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

function AvaliacoesAdmin() {
  const navigate = useNavigate();
  const [avaliacoes, setAvaliacoes] = useState([]);
  const [status, setStatus] = useState('');
  const [identificacao, setIdentificacao] = useState('');
  const [pagina, setPagina] = useState(1);
  const [total, setTotal] = useState(0);
  const [carregando, setCarregando] = useState(true);
  const [salvandoId, setSalvandoId] = useState(null);
  const [erro, setErro] = useState('');
  const [aviso, setAviso] = useState('');

  const carregarAvaliacoes = useCallback(async () => {
    setCarregando(true);
    setErro('');

    try {
      const {
        data: { session },
        error: erroSessao,
      } = await supabase.auth.getSession();

      if (erroSessao || !session) {
        await supabase.auth.signOut();
        navigate('/LoginAdmin', { replace: true });
        return;
      }

      const parametros = new URLSearchParams({ pagina: String(pagina) });
      if (status) parametros.set('status', status);
      if (identificacao) parametros.set('identificacao', identificacao);

      const resposta = await fetch(
        `${apiUrl('/admin/avaliacoes')}?${parametros}`,
        { headers: { Authorization: `Bearer ${session.access_token}` } }
      );

      if (resposta.status === 401 || resposta.status === 403) {
        await supabase.auth.signOut();
        navigate('/LoginAdmin', { replace: true });
        return;
      }

      const corpo = await resposta.json().catch(() => ({}));
      if (!resposta.ok) {
        throw new Error(corpo.erro || 'Não foi possível carregar as avaliações.');
      }

      if (
        !Array.isArray(corpo.avaliacoes) ||
        !Number.isInteger(corpo.total)
      ) {
        throw new Error('A API retornou dados de avaliações inválidos.');
      }

      const ultimaPagina = Math.max(
        1,
        Math.ceil(corpo.total / ITENS_POR_PAGINA)
      );
      if (pagina > ultimaPagina) {
        setPagina(ultimaPagina);
        return;
      }

      setAvaliacoes(corpo.avaliacoes);
      setTotal(corpo.total);
    } catch (erroCarregamento) {
      setErro(
        erroCarregamento.message || 'Ocorreu um erro ao carregar as avaliações.'
      );
    } finally {
      setCarregando(false);
    }
  }, [identificacao, navigate, pagina, status]);

  useEffect(() => {
    async function iniciarCarga() {
      await carregarAvaliacoes();
    }

    void iniciarCarga();
  }, [carregarAvaliacoes]);

  async function alterarStatus(id, novoStatus) {
    setSalvandoId(id);
    setErro('');
    setAviso('');

    try {
      const {
        data: { session },
        error: erroSessao,
      } = await supabase.auth.getSession();

      if (erroSessao || !session) {
        await supabase.auth.signOut();
        navigate('/LoginAdmin', { replace: true });
        return;
      }

      const resposta = await fetch(apiUrl(`/admin/avaliacoes/${id}`), {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${session.access_token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ status: novoStatus }),
      });
      const corpo = await resposta.json().catch(() => ({}));

      if (resposta.status === 401 || resposta.status === 403) {
        await supabase.auth.signOut();
        navigate('/LoginAdmin', { replace: true });
        return;
      }
      if (!resposta.ok) {
        throw new Error(corpo.erro || 'Não foi possível atualizar a avaliação.');
      }

      setAviso(`Avaliação ${novoStatus === 'aprovada' ? 'aprovada' : novoStatus === 'rejeitada' ? 'ocultada' : 'reaberta'}.`);
      await carregarAvaliacoes();
    } catch (erroAtualizacao) {
      setErro(
        erroAtualizacao.message || 'Ocorreu um erro ao atualizar a avaliação.'
      );
    } finally {
      setSalvandoId(null);
    }
  }

  const ultimaPagina = Math.max(1, Math.ceil(total / ITENS_POR_PAGINA));

  return (
    <AdminLayout>
      <main className="avaliacoes-admin-page">
        <header className="avaliacoes-admin-header">
          <span className="avaliacoes-admin-eyebrow">Painel administrativo</span>
          <h1>Avaliações</h1>
          <p>Revise e modere as avaliações enviadas pelos clientes.</p>
        </header>

        {erro && <p className="avaliacoes-admin-mensagem erro" role="alert">{erro}</p>}
        {aviso && <p className="avaliacoes-admin-mensagem sucesso" role="status">{aviso}</p>}

        <section className="avaliacoes-admin-filtros" aria-label="Filtros de avaliações">
          <label>
            Status
            <select
              value={status}
              onChange={(evento) => {
                setStatus(evento.target.value);
                setPagina(1);
              }}
            >
              <option value="">Todos os status</option>
              <option value="pendente">Pendentes</option>
              <option value="aprovada">Aprovadas</option>
              <option value="rejeitada">Rejeitadas/ocultas</option>
            </select>
          </label>

          <label>
            Identificação
            <select
              value={identificacao}
              onChange={(evento) => {
                setIdentificacao(evento.target.value);
                setPagina(1);
              }}
            >
              <option value="">Todas</option>
              <option value="anonima">Anônimas</option>
              <option value="identificada">Com nome de usuário</option>
            </select>
          </label>

          <p role="status" aria-live="polite">
            {total} {total === 1 ? 'avaliação encontrada' : 'avaliações encontradas'}
          </p>
        </section>

        {carregando && <p className="avaliacoes-admin-estado" role="status">Carregando avaliações...</p>}
        {!carregando && !erro && avaliacoes.length === 0 && (
          <p className="avaliacoes-admin-estado">Nenhuma avaliação corresponde aos filtros.</p>
        )}

        {!carregando && !erro && avaliacoes.length > 0 && (
          <section className="avaliacoes-admin-lista" aria-label="Lista de avaliações">
            {avaliacoes.map((avaliacao) => (
              <AvaliacaoCard
                key={avaliacao.id}
                avaliacao={avaliacao}
                aoAlterarStatus={alterarStatus}
                salvando={salvandoId === avaliacao.id}
              />
            ))}
          </section>
        )}

        {ultimaPagina > 1 && (
          <nav className="avaliacoes-admin-paginacao" aria-label="Paginação das avaliações">
            <button
              type="button"
              onClick={() => setPagina((atual) => atual - 1)}
              disabled={pagina <= 1 || carregando}
            >
              Anterior
            </button>
            <span>Página {pagina} de {ultimaPagina}</span>
            <button
              type="button"
              onClick={() => setPagina((atual) => atual + 1)}
              disabled={pagina >= ultimaPagina || carregando}
            >
              Próxima
            </button>
          </nav>
        )}
      </main>
    </AdminLayout>
  );
}

export default AvaliacoesAdmin;
