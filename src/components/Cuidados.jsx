import { useState } from 'react';
import ScrollReveal from './ScrollReveal';
import cuidado3857 from '../assets/cuidados/3857.webp';
import cuidado3858 from '../assets/cuidados/3858.webp';
import cuidado3859 from '../assets/cuidados/3859.webp';
import cuidado3860 from '../assets/cuidados/3860.webp';
import cuidado3861 from '../assets/cuidados/3861.webp';
import cuidado3862 from '../assets/cuidados/3862.webp';
import cuidado3863 from '../assets/cuidados/3863.webp';
import cuidado3865 from '../assets/cuidados/3865.webp';
import cuidado3867 from '../assets/cuidados/3867.webp';
import cuidado3868 from '../assets/cuidados/3868.webp';
import BonecoNeve from './temas/natal/BonecoNeve';

const GRUPOS_CUIDADOS = [
    {
        id: 'antes',
        titulo: 'Antes da tatuagem',
        direcaoReveal: 'cuidado-reveal-esquerda',
        itens: [
            {
                id: 0,
                titulo: 'Durma bem na noite anterior.',
                descricao:
                    'Uma boa noite de sono ajuda seu corpo a estar preparado para o procedimento.',
                imagem: cuidado3860,
                alt: 'Pessoa descansando antes da tatuagem',
            },
            {
                id: 1,
                titulo: 'Alimente-se antes do procedimento.',
                descricao:
                    'Uma alimentação adequada ajuda a manter seu corpo preparado durante a sessão.',
                imagem: cuidado3857,
                alt: 'Alimentação antes do procedimento',
            },
            {
                id: 2,
                titulo: 'Beba bastante água.',
                descricao:
                    'Manter-se bem hidratado ajuda seu corpo a estar preparado durante a sessão.',
                imagem: cuidado3858,
                alt: 'Pessoa bebendo água',
            },
            {
                id: 3,
                titulo: 'Evite consumir álcool antes da sessão.',
                descricao:
                    'Evitar o consumo de álcool antes da sessão ajuda a preparar melhor o corpo para o procedimento.',
                imagem: cuidado3859,
                alt: 'Evitar álcool antes da sessão',
            },
            {
                id: 4,
                titulo: 'Não aplique cremes ou produtos irritantes na região.',
                descricao:
                    'Evite produtos que podem irritar ou sensibilizar a pele antes da tatuagem.',
                imagem: cuidado3861,
                alt: 'Cuidados com produtos aplicados na pele antes da tatuagem',
            },
        ],
    },
    {
        id: 'depois',
        titulo: 'Depois da tatuagem',
        direcaoReveal: 'cuidado-reveal-direita',
        itens: [
            {
                id: 5,
                titulo: 'Higienize a região conforme a orientação da tatuadora.',
                descricao:
                    'Mantenha a região limpa seguindo corretamente as orientações recebidas após o procedimento.',
                imagem: cuidado3862,
                alt: 'Higienização da tatuagem',
            },
            {
                id: 6,
                titulo: 'Evite coçar ou remover as casquinhas.',
                descricao:
                    'Durante a cicatrização, evite manipular a pele para não prejudicar o processo de recuperação da tatuagem.',
                imagem: cuidado3863,
                alt: 'Evitar coçar a tatuagem durante a cicatrização',
            },
            {
                id: 7,
                titulo: 'Não exponha a tatuagem ao sol durante a cicatrização.',
                descricao:
                    'Proteja a região da exposição solar enquanto a tatuagem estiver em processo de cicatrização.',
                imagem: cuidado3865,
                alt: 'Proteção da tatuagem contra o sol',
            },
            {
                id: 8,
                titulo: 'Evite piscina, mar e banhos muito prolongados.',
                descricao:
                    'Evite situações que deixem a tatuagem submersa ou exposta à água por períodos prolongados durante a cicatrização.',
                imagem: cuidado3867,
                alt: 'Evitar piscina e mar durante a cicatrização',
            },
            {
                id: 9,
                titulo: 'Mantenha a região hidratada conforme orientação profissional.',
                descricao:
                    'Utilize o produto recomendado pela profissional e siga corretamente as orientações de hidratação.',
                imagem: cuidado3868,
                alt: 'Hidratação da tatuagem conforme orientação profissional',
            },
        ],
    },
];

function Cuidados() {
    const [itemAberto, setItemAberto] = useState(null);

    const alternarItem = (id) => {
        setItemAberto((atual) => (atual === id ? null : id));
    };

    return (
        <section className="cuidados" id="cuidados">
            <ScrollReveal>
                <h2>Cuidados</h2>

                <div className="trabalhos-divider"></div>
            </ScrollReveal>

            <ScrollReveal>
                <p className="cuidados-introducao">
                    Saiba como preparar sua pele antes da tatuagem e cuidar dela durante a cicatrização.
                </p>
            </ScrollReveal>

            <div className="cuidados-conteudo">
                {GRUPOS_CUIDADOS.map((grupo) => (
                    <BonecoNeve
                                  bloco
                                  bonecos={[
                                    {
                                      id: 'principal',
                                      width: '46px',
                                      height: '50px',
                                      posicao: 'direita',
                                      offsetX: '-18px',
                                      offsetY: '1px',
                                      rotate: -5,
                                    },
                                    {
                                      id: 'companheiro',
                                      width: '34px',
                                      height: '38px',
                                      posicao: '20%',
                                      offsetY: '2px',
                                      flip: true,
                                      rotate: 10,
                                    },
                                  ]}
                                >
                    <article className="cuidados-card" key={grupo.id}>
                        <ScrollReveal>
                            <h3>{grupo.titulo}</h3>
                        </ScrollReveal>

                        <ul>
                            {grupo.itens.map((item) => {
                                const estaAberto = itemAberto === item.id;
                                const botaoId = `cuidado-botao-${item.id}`;
                                const painelId = `cuidado-painel-${item.id}`;

                                return (
                                    <li className="cuidado-item" key={item.id}>
                                        <ScrollReveal
                                            className={`cuidado-reveal ${grupo.direcaoReveal}`}
                                        >
                                            <button
                                                id={botaoId}
                                                type="button"
                                                aria-expanded={estaAberto}
                                                aria-controls={painelId}
                                                className={`cuidado-item-titulo ${estaAberto ? 'aberto' : ''}`}
                                                onClick={() => alternarItem(item.id)}
                                            >
                                                {item.titulo}
                                                <span aria-hidden="true">
                                                    {estaAberto ? '-' : '+'}
                                                </span>
                                            </button>
                                        </ScrollReveal>

                                        {estaAberto && (
                                            <div
                                                id={painelId}
                                                role="region"
                                                aria-labelledby={botaoId}
                                                className="cuidado-item-conteudo"
                                            >
                                                <p>{item.descricao}</p>

                                                <div className="cuidado-item-imagem">
                                                    <img
                                                        src={item.imagem}
                                                        alt={item.alt}
                                                        loading="lazy"
                                                    />
                                                </div>
                                            </div>
                                        )}
                                    </li>
                                );
                            })}
                        </ul>
                    </article>
                    </BonecoNeve>
                ))}
            </div>
        </section>
    );
}

export default Cuidados;