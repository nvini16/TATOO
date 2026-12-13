import { useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabase';
import trabalho1 from '../assets/trabalhos/otimizadas/trabalho-1.webp';
import trabalho2 from '../assets/trabalhos/otimizadas/trabalho-2.webp';
import trabalho3 from '../assets/trabalhos/otimizadas/trabalho-3.webp';
import trabalho4 from '../assets/trabalhos/otimizadas/trabalho-4.webp';
import trabalho5 from '../assets/trabalhos/otimizadas/trabalho-5.webp';
import trabalho6 from '../assets/trabalhos/otimizadas/trabalho-6.webp';
import trabalho7 from '../assets/trabalhos/otimizadas/trabalho-7.webp';
import trabalho8 from '../assets/trabalhos/otimizadas/trabalho-8.webp';
import trabalho9 from '../assets/trabalhos/otimizadas/trabalho-9.webp';
import trabalho10 from '../assets/trabalhos/otimizadas/trabalho-10.webp';
import trabalho11 from '../assets/trabalhos/otimizadas/trabalho-11.webp';
import trabalho12 from '../assets/trabalhos/otimizadas/trabalho-12.webp';
import trabalho13 from '../assets/trabalhos/otimizadas/trabalho-13.webp';
import trabalho14 from '../assets/trabalhos/otimizadas/trabalho-14.webp';
import ScrollReveal from './ScrollReveal';
import BonecoNeve from './temas/natal/BonecoNeve';

const TRABALHOS_INICIAIS = [
  { id: 1, imagem: trabalho1, categoria: 'Blackwork', titulo: 'Tatuagem autoral' },
  { id: 2, imagem: trabalho2, categoria: 'Fine Line', titulo: 'Tatuagem autoral' },
  { id: 3, imagem: trabalho3, categoria: 'Cybertribal', titulo: 'Tatuagem autoral' },
  { id: 4, imagem: trabalho4, categoria: 'Blackwork', titulo: 'Tatuagem autoral' },
  { id: 5, imagem: trabalho5, categoria: 'Blackwork', titulo: 'Tatuagem autoral' },
  { id: 6, imagem: trabalho6, categoria: 'Fine Line', titulo: 'Tatuagem autoral' },
  { id: 7, imagem: trabalho7, categoria: 'Blackwork', titulo: 'Tatuagem autoral' },
  { id: 8, imagem: trabalho8, categoria: 'Anime', titulo: 'Tatuagem autoral' },
  { id: 9, imagem: trabalho9, categoria: 'Fine Line', titulo: 'Tatuagem autoral' },
  { id: 10, imagem: trabalho10, categoria: 'Fine Line', titulo: 'Tatuagem autoral' },
  { id: 11, imagem: trabalho11, categoria: 'Fine Line', titulo: 'Tatuagem autoral' },
  { id: 12, imagem: trabalho12, categoria: 'Blackwork', titulo: 'Tatuagem autoral' },
  { id: 13, imagem: trabalho13, categoria: 'Anime', titulo: 'Tatuagem autoral' },
  { id: 14, imagem: trabalho14, categoria: 'Anime', titulo: 'Tatuagem autoral' },
];

const CATEGORIAS_BASE = ['Cybertribal', 'Fine Line', 'Blackwork', 'Anime'];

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
  const [filtro, setFiltro] = useState('Todos');
  const [trabalhos, setTrabalhos] = useState(TRABALHOS_INICIAIS);

  useEffect(() => {
    let ativo = true;

    async function buscarTrabalhosPublicos() {
      const { data, error } = await supabase
        .from('trabalhos_admin')
        .select('id, titulo, categoria, imagem_url, criado_em, atualizado_em, ordem')
        .order('ordem', { ascending: true })
        .order('criado_em', { ascending: false });

      if (!ativo || error || !Array.isArray(data) || data.length === 0) {
        return;
      }

      setTrabalhos(
        data.map((item) => ({
          id: item.id,
          imagem: item.imagem_url,
          categoria: item.categoria,
          titulo: item.titulo,
          atualizadoEm: item.atualizado_em || item.criado_em,
        }))
      );
    }

    void buscarTrabalhosPublicos();

    return () => {
      ativo = false;
    };
  }, []);

  const categorias = useMemo(() => {
    const presentes = trabalhos.map((item) => item.categoria).filter(Boolean);
    const ordenadas = [
      ...CATEGORIAS_BASE.filter((cat) => presentes.includes(cat)),
      ...presentes.filter((cat) => !CATEGORIAS_BASE.includes(cat)),
    ];
    return ['Todos', ...new Set(ordenadas)];
  }, [trabalhos]);

  const trabalhosFiltrados =
    filtro === 'Todos'
      ? trabalhos
      : trabalhos.filter((trabalho) => trabalho.categoria === filtro);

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
            <p className="trabalhos-label">
              Galeria de trabalhos
            </p>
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
              className={filtro === categoria ? 'filtro-ativo' : ''}
              aria-pressed={filtro === categoria}
              onClick={() => setFiltro(categoria)}
            >
              {categoria}
            </button>
          </ScrollReveal>
        ))}
      </div>

      <div className="trabalhos-grid">
        {trabalhosFiltrados.map((trabalho) => (
          <ScrollReveal key={trabalho.id}>
            <article className="trabalho-card">
              <div className="trabalhos-imagem">
                <img
                  src={trabalho.imagem}
                  alt={`${trabalho.titulo} — ${trabalho.categoria} (${trabalho.id})`}
                  loading="lazy"
                />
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
    </section>
  );
}

export default Trabalhos;