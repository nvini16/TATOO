import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { supabasePublico } from '../lib/supabase';
import ScrollReveal from './ScrollReveal';
import BonecoNeve from './temas/natal/BonecoNeve';

const CATEGORIAS_BASE = ['Cybertribal', 'Fine Line', 'Blackwork', 'Anime'];
const TRABALHOS_POR_PAGINA = 12;
const TAMANHO_LOTE_CATEGORIAS = 1000;

function lerPagina(valor) {
  if (valor === null) return { pagina: 1, valida: true };
  if (!/^[1-9]\d*$/.test(valor)) return { pagina: 1, valida: false };

  const pagina = Number(valor);
  return {
    pagina: Number.isSafeInteger(pagina) ? pagina : 1,
    valida: Number.isSafeInteger(pagina),
  };
}

function construirBuscaPagina(parametrosAtuais, pagina, categoria) {
  const parametros = new URLSearchParams(parametrosAtuais);

  if (pagina > 1) {
    parametros.set('pagina', String(pagina));
  } else {
    parametros.delete('pagina');
  }

  if (categoria !== 'Todos') {
    parametros.set('categoria', categoria);
  } else {
    parametros.delete('categoria');
  }

  const busca = parametros.toString();
  return busca ? `?${busca}` : '';
}

function gerarPaginasVisiveis(paginaAtual, totalPaginas) {
  if (totalPaginas <= 7) {
    return Array.from({ length: totalPaginas }, (_, indice) => indice + 1);
  }

  const paginas = new Set([
    1,
    totalPaginas,
    paginaAtual - 1,
    paginaAtual,
    paginaAtual + 1,
  ]);
  const ordenadas = [...paginas]
    .filter((pagina) => pagina >= 1 && pagina <= totalPaginas)
    .sort((a, b) => a - b);
  const resultado = [];

  ordenadas.forEach((pagina, indice) => {
    if (indice > 0 && pagina - ordenadas[indice - 1] > 1) {
      resultado.push(`reticencias-${pagina}`);
    }
    resultado.push(pagina);
  });

  return resultado;
}

function formatarDataHoraCard(isoString) {
  if (!isoString) return '';
  const data = new Date(isoString);
  if (Number.isNaN(data.getTime())) return '';

  const dia = data.toLocaleDateString('pt-BR');
  const hora = data.toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  });

  return `${dia} às ${hora}`;
}

function Trabalhos() {
  const [searchParams, setSearchParams] = useSearchParams();
  const paginaParam = searchParams.get('pagina');
  const categoriaParam = searchParams.get('categoria');
  const { pagina: paginaSolicitada, valida: paginaValida } = lerPagina(paginaParam);
  const categoriaSolicitada = categoriaParam || 'Todos';
  const [trabalhos, setTrabalhos] = useState([]);
  const [categoriasDisponiveis, setCategoriasDisponiveis] = useState(null);
  const [totalTrabalhos, setTotalTrabalhos] = useState(0);
  const [estadoCarregamento, setEstadoCarregamento] = useState('carregando');
  const [imagensComErro, setImagensComErro] = useState(() => new Set());
  const [tentativa, setTentativa] = useState(0);
  const parametrosAnteriores = useRef({
    categoria: categoriaSolicitada,
    pagina: paginaSolicitada,
  });

  useEffect(() => {
    let ativo = true;

    async function buscarCategorias() {
      if (categoriasDisponiveis !== null) return;
      try {
        const dadosCategorias = [];
        let inicio = 0;

        while (true) {
          const { data, error } = await supabasePublico
            .from('trabalhos_admin')
            .select('id, categoria')
            .not('categoria', 'is', null)
            .order('categoria', { ascending: true })
            .order('id', { ascending: true })
            .range(inicio, inicio + TAMANHO_LOTE_CATEGORIAS - 1);

          if (!ativo) return;
          if (error || !Array.isArray(data)) {
            setEstadoCarregamento('erro');
            return;
          }

          dadosCategorias.push(...data);
          if (data.length < TAMANHO_LOTE_CATEGORIAS) break;
          inicio += data.length;
        }

        const categoriasPresentes = [
          ...new Set(dadosCategorias.map((item) => item.categoria).filter(Boolean)),
        ];
        const categoriasOrdenadas = [
          ...CATEGORIAS_BASE.filter((categoria) =>
            categoriasPresentes.includes(categoria)
          ),
          ...categoriasPresentes.filter(
            (categoria) => !CATEGORIAS_BASE.includes(categoria)
          ),
        ];
        setCategoriasDisponiveis(categoriasOrdenadas);
      } catch {
        if (ativo) setEstadoCarregamento('erro');
      }
    }

    void buscarCategorias();

    return () => {
      ativo = false;
    };
  }, [categoriasDisponiveis, tentativa]);

  useEffect(() => {
    if (categoriasDisponiveis === null) return undefined;
    let ativo = true;

    async function buscarTrabalhosPublicos() {
      setEstadoCarregamento('carregando');

      try {
        if (
          !paginaValida ||
          paginaParam === '1' ||
          paginaParam === '' ||
          categoriaParam === ''
        ) {
          setSearchParams((atuais) => {
            const parametros = new URLSearchParams(atuais);
            parametros.delete('pagina');
            if (categoriaParam === '') parametros.delete('categoria');
            return parametros;
          }, { replace: true });
          return;
        }

        if (
          categoriaSolicitada !== 'Todos' &&
          !categoriasDisponiveis.includes(categoriaSolicitada)
        ) {
          setSearchParams((atuais) => {
            const parametros = new URLSearchParams(atuais);
            parametros.delete('categoria');
            parametros.delete('pagina');
            return parametros;
          }, { replace: true });
          return;
        }

        let consulta = supabasePublico
          .from('trabalhos_admin')
          .select(
            'id, titulo, categoria, imagem_url, criado_em, atualizado_em, ordem',
            { count: 'exact' }
          )
          .order('ordem', { ascending: true })
          .order('criado_em', { ascending: false })
          .order('id', { ascending: true });

        if (categoriaSolicitada !== 'Todos') {
          consulta = consulta.eq('categoria', categoriaSolicitada);
        }

        const inicio = (paginaSolicitada - 1) * TRABALHOS_POR_PAGINA;
        const { data, error, count } = await consulta.range(
          inicio,
          inicio + TRABALHOS_POR_PAGINA - 1
        );

        if (!ativo) return;
        if (error || !Array.isArray(data) || !Number.isInteger(count)) {
          setEstadoCarregamento('erro');
          return;
        }

        const total = count;
        const ultimaPagina = Math.max(
          1,
          Math.ceil(total / TRABALHOS_POR_PAGINA)
        );

        if (paginaSolicitada > ultimaPagina) {
          setSearchParams((atuais) => {
            const parametros = new URLSearchParams(atuais);
            if (ultimaPagina > 1) {
              parametros.set('pagina', String(ultimaPagina));
            } else {
              parametros.delete('pagina');
            }
            return parametros;
          }, { replace: true });
          return;
        }

        setTrabalhos(data.map((item) => ({
          id: item.id,
          imagem: item.imagem_url,
          categoria: item.categoria,
          titulo: item.titulo,
          atualizadoEm: item.atualizado_em || item.criado_em,
        })));
        setTotalTrabalhos(total);
        setEstadoCarregamento(total === 0 ? 'vazio' : 'sucesso');
      } catch {
        if (ativo) setEstadoCarregamento('erro');
      }
    }

    void buscarTrabalhosPublicos();

    return () => {
      ativo = false;
    };
  }, [
    categoriaParam,
    categoriaSolicitada,
    paginaParam,
    paginaSolicitada,
    paginaValida,
    categoriasDisponiveis,
    setSearchParams,
    tentativa,
  ]);

  useEffect(() => {
    if (estadoCarregamento !== 'sucesso' && estadoCarregamento !== 'vazio') {
      return;
    }

    const anterior = parametrosAnteriores.current;
    if (
      anterior.categoria !== categoriaSolicitada ||
      anterior.pagina !== paginaSolicitada
    ) {
      const movimentoReduzido = window.matchMedia(
        '(prefers-reduced-motion: reduce)'
      ).matches;
      document
        .getElementById('trabalhos-resultados')
        ?.scrollIntoView({ behavior: movimentoReduzido ? 'auto' : 'smooth' });
      parametrosAnteriores.current = {
        categoria: categoriaSolicitada,
        pagina: paginaSolicitada,
      };
    }
  }, [categoriaSolicitada, estadoCarregamento, paginaSolicitada]);

  const categorias = useMemo(
    () => ['Todos', ...(categoriasDisponiveis ?? [])],
    [categoriasDisponiveis]
  );
  const totalPaginas = Math.ceil(totalTrabalhos / TRABALHOS_POR_PAGINA);
  const paginasVisiveis = gerarPaginasVisiveis(
    paginaSolicitada,
    totalPaginas
  );
  const primeiroResultado =
    totalTrabalhos === 0
      ? 0
      : (paginaSolicitada - 1) * TRABALHOS_POR_PAGINA + 1;
  const ultimoResultado = Math.min(
    paginaSolicitada * TRABALHOS_POR_PAGINA,
    totalTrabalhos
  );

  function marcarImagemComErro(id) {
    setImagensComErro((idsAtuais) => {
      if (idsAtuais.has(id)) return idsAtuais;
      const idsAtualizados = new Set(idsAtuais);
      idsAtualizados.add(id);
      return idsAtualizados;
    });
  }

  function gerarTextoAlternativo(trabalho) {
    if (
      trabalho.titulo &&
      trabalho.titulo !== 'Tatuagem autoral' &&
      trabalho.categoria
    ) {
      return `${trabalho.titulo} na categoria ${trabalho.categoria}`;
    }
    if (trabalho.categoria) {
      return `Tatuagem na categoria ${trabalho.categoria}`;
    }
    return 'Tatuagem autoral';
  }

  function selecionarCategoria(categoria) {
    setSearchParams((atuais) => {
      const parametros = new URLSearchParams(atuais);
      parametros.delete('pagina');
      if (categoria === 'Todos') {
        parametros.delete('categoria');
      } else {
        parametros.set('categoria', categoria);
      }
      return parametros;
    });
  }

  return (
    <section className="trabalhos" id="trabalhos">
      <div className="trabalhos-container">
        <div className="trabalhos-header">
          <ScrollReveal>
            <BonecoNeve
              bloco
              bonecos={[
                {
                  id: 'principal',
                  width: '46px',
                  height: '50px',
                  posicao: 'centro',
                  offsetX: '-1px',
                  offsetY: '1px',
                  rotate: -5,
                },
              ]}
            >
              <p className="trabalhos-label">Galeria de trabalhos</p>
            </BonecoNeve>
          </ScrollReveal>

          <ScrollReveal>
            <h2>
              Portfólio <span className="font-logo">MT</span>
            </h2>
            <div className="trabalhos-divider"></div>
          </ScrollReveal>
        </div>
      </div>

      <div className="trabalhos-filtros">
        {categorias.map((categoria) => (
          <ScrollReveal key={categoria} className="filtro-reveal">
            <button
              type="button"
              className={categoriaSolicitada === categoria ? 'filtro-ativo' : ''}
              aria-pressed={categoriaSolicitada === categoria}
              onClick={() => selecionarCategoria(categoria)}
            >
              {categoria}
            </button>
          </ScrollReveal>
        ))}
      </div>

      <div className="trabalhos-resultados" id="trabalhos-resultados">
        {estadoCarregamento === 'carregando' && (
          <p className="trabalhos-estado" role="status">
            Carregando trabalhos...
          </p>
        )}

        {estadoCarregamento === 'erro' && (
          <div className="trabalhos-estado trabalhos-estado-aviso" role="alert">
            <p>
              Não foi possível carregar a galeria. Verifique a conexão e tente
              novamente.
            </p>
            <button
              type="button"
              className="trabalhos-tentar-novamente"
              onClick={() => {
                setEstadoCarregamento('carregando');
                setTentativa((atual) => atual + 1);
              }}
            >
              Tentar novamente
            </button>
          </div>
        )}

        {estadoCarregamento === 'vazio' && (
          <p className="trabalhos-estado" role="status">
            {categoriaSolicitada === 'Todos'
              ? 'Nenhum trabalho cadastrado no momento.'
              : 'Nenhum trabalho cadastrado nesta categoria.'}
          </p>
        )}

        {estadoCarregamento === 'sucesso' && (
          <>
            <p className="trabalhos-contagem" role="status" aria-live="polite">
              Mostrando {primeiroResultado}–{ultimoResultado} de {totalTrabalhos}{' '}
              {totalTrabalhos === 1 ? 'trabalho' : 'trabalhos'}
            </p>

            <div className="trabalhos-grid">
              {trabalhos.map((trabalho) => (
                <ScrollReveal key={trabalho.id}>
                  <article className="trabalho-card">
                    <div className="trabalhos-imagem">
                      {imagensComErro.has(trabalho.id) ? (
                        <div
                          className="trabalho-imagem-indisponivel"
                          role="img"
                          aria-label="Imagem do trabalho indisponível"
                        >
                          Imagem indisponível
                        </div>
                      ) : (
                        <img
                          src={trabalho.imagem}
                          alt={gerarTextoAlternativo(trabalho)}
                          loading="lazy"
                          onError={() => marcarImagemComErro(trabalho.id)}
                        />
                      )}
                    </div>

                    <div className="trabalhos-info">
                      <span>{trabalho.categoria}</span>
                      <h3>{trabalho.titulo}</h3>

                      {trabalho.atualizadoEm && (
                        <time
                          className="trabalhos-atualizado"
                          dateTime={trabalho.atualizadoEm}
                        >
                          Atualizado em {formatarDataHoraCard(trabalho.atualizadoEm)}
                        </time>
                      )}
                    </div>
                  </article>
                </ScrollReveal>
              ))}
            </div>
          </>
        )}

        {estadoCarregamento === 'sucesso' && totalPaginas > 1 && (
          <nav className="trabalhos-paginacao" aria-label="Paginação da galeria">
            <Link
              className="trabalhos-paginacao-controle"
              to={{
                search: construirBuscaPagina(
                  searchParams,
                  paginaSolicitada - 1,
                  categoriaSolicitada
                ),
              }}
              aria-label="Ir para a página anterior"
              aria-disabled={paginaSolicitada === 1}
              tabIndex={paginaSolicitada === 1 ? -1 : undefined}
              onClick={(evento) => {
                if (paginaSolicitada === 1) evento.preventDefault();
              }}
            >
              Anterior
            </Link>

            <div className="trabalhos-paginacao-paginas">
              {paginasVisiveis.map((pagina) =>
                typeof pagina === 'string' ? (
                  <span
                    className="trabalhos-paginacao-reticencias"
                    key={pagina}
                    aria-hidden="true"
                  >
                    …
                  </span>
                ) : (
                  <Link
                    key={pagina}
                    className={`trabalhos-paginacao-pagina${pagina === paginaSolicitada ? ' pagina-ativa' : ''}`}
                    to={{
                      search: construirBuscaPagina(
                        searchParams,
                        pagina,
                        categoriaSolicitada
                      ),
                    }}
                    aria-label={`Página ${pagina}`}
                    aria-current={pagina === paginaSolicitada ? 'page' : undefined}
                  >
                    {pagina}
                  </Link>
                )
              )}
            </div>

            <Link
              className="trabalhos-paginacao-controle"
              to={{
                search: construirBuscaPagina(
                  searchParams,
                  paginaSolicitada + 1,
                  categoriaSolicitada
                ),
              }}
              aria-label="Ir para a próxima página"
              aria-disabled={paginaSolicitada === totalPaginas}
              tabIndex={paginaSolicitada === totalPaginas ? -1 : undefined}
              onClick={(evento) => {
                if (paginaSolicitada === totalPaginas) evento.preventDefault();
              }}
            >
              Próxima
            </Link>
          </nav>
        )}
      </div>
    </section>
  );
}

export default Trabalhos;
