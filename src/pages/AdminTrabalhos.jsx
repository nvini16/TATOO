import { useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';
import AdminLayout from '../components/AdminLayout';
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
import '../styles/adminTrabalhos.css';
import IaAnalisePainel from "../components/ia/IaAnalisePainel";

const rawApiBase = (import.meta.env.VITE_API_URL || '/api')
  .trim()
  .replace(/\/+$/, '');

const API_BASE_URL = rawApiBase.endsWith('/api')
  ? rawApiBase
  : `${rawApiBase}/api`;

const CATEGORIAS_PADRAO = ['Cybertribal', 'Fine Line', 'Blackwork', 'Anime'];
const LARGURA_MAXIMA = 1400;
const TAMANHO_MAXIMO = 5 * 1024 * 1024;

const TRABALHOS_INICIAIS_VITRINE = [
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

function formatarDataHora(isoString) {
    if (!isoString) return '';
    const data = new Date(isoString);
    if (Number.isNaN(data.getTime())) return '';

    const dataFormatada = data.toLocaleDateString('pt-BR');
    const horaFormatada = data.toLocaleTimeString('pt-BR', {
        hour: '2-digit',
        minute: '2-digit',
    });

    return `${dataFormatada} às ${horaFormatada}`;
}

async function otimizarImagemPortfolio(arquivo) {
    if (!arquivo.type.startsWith('image/')) {
        throw new Error('Selecione um arquivo de imagem válido.');
    }

    if (arquivo.type === 'image/gif' || arquivo.type === 'image/svg+xml') {
        if (arquivo.size <= TAMANHO_MAXIMO) return arquivo;
        throw new Error('A imagem deve ter no máximo 5 MB.');
    }

    const urlTemporaria = URL.createObjectURL(arquivo);

    try {
        const imagem = await new Promise((resolve, reject) => {
            const img = new Image();
            img.onload = () => resolve(img);
            img.onerror = () => reject(new Error('Não foi possível ler a imagem.'));
            img.src = urlTemporaria;
        });

        const proporcao = Math.min(1, LARGURA_MAXIMA / imagem.naturalWidth);
        const largura = Math.max(1, Math.round(imagem.naturalWidth * proporcao));
        const altura = Math.max(1, Math.round(imagem.naturalHeight * proporcao));

        const canvas = document.createElement('canvas');
        canvas.width = largura;
        canvas.height = altura;

        const ctx = canvas.getContext('2d');
        if (!ctx) return arquivo;
        ctx.drawImage(imagem, 0, 0, largura, altura);

        const blob = await new Promise((resolve) => {
            canvas.toBlob((b) => resolve(b), 'image/webp', 0.86);
        });

        if (!blob || blob.type !== 'image/webp' || blob.size >= arquivo.size) {
            if (arquivo.size <= TAMANHO_MAXIMO) return arquivo;
            throw new Error('A imagem excede o limite de 5 MB.');
        }

        const nomeBase = arquivo.name.replace(/\.[^.]+$/, '') || 'trabalho';
        return new File([blob], `${nomeBase}.webp`, {
            type: 'image/webp',
            lastModified: Date.now(),
        });
    } finally {
        URL.revokeObjectURL(urlTemporaria);
    }
}

async function assetParaArquivo(urlAsset, nomeArquivo) {
    const resposta = await fetch(urlAsset);
    if (!resposta.ok) {
        throw new Error(`Não foi possível carregar o arquivo inicial ${nomeArquivo}.`);
    }
    const blob = await resposta.blob();
    const tipo = blob.type || 'image/webp';
    return new File([blob], nomeArquivo, {
        type: tipo,
        lastModified: Date.now(),
    });
}

async function obterHeadersAuth(incluirJson = false) {
    const { data, error } = await supabase.auth.getSession();
    if (error) {
        throw new Error('Não foi possível verificar sua sessão administrativa.');
    }

    const token = data?.session?.access_token;
    if (!token) {
        throw new Error('Sessão administrativa expirada. Faça login novamente.');
    }

    const headers = {
        Authorization: `Bearer ${token}`,
    };

    if (incluirJson) {
        headers['Content-Type'] = 'application/json';
    }

    return headers;
};

async function requisitarApi(caminho, options = {}) {
    const resposta = await fetch(`${API_BASE_URL}${caminho}`, options);
    const corpo = await resposta.json().catch(() => ({}));

    if (!resposta.ok) {
        throw new Error(corpo?.erro || 'Erro na comunicação com o servidor.');
    }

    return corpo;
}

function AdminTrabalhos() {
    const [trabalhos, setTrabalhos] = useState([]);
    const [carregando, setCarregando] = useState(true);
    const [salvando, setSalvando] = useState(false);
    const [erro, setErro] = useState('');
    const [aviso, setAviso] = useState('');

    // Filtros
    const [filtroCategoria, setFiltroCategoria] = useState('Todos');
    const [busca, setBusca] = useState('');

    // Formulário de criação
    const [novoTitulo, setNovoTitulo] = useState('');
    const [novaCategoria, setNovaCategoria] = useState('Blackwork');
    const [categoriaPersonalizada, setCategoriaPersonalizada] = useState('');
    const [novoArquivo, setNovoArquivo] = useState(null);
    const [novoPreview, setNovoPreview] = useState('');
    const inputNovoArquivoRef = useRef(null);

    // Edição de card existente
    const [editandoId, setEditandoId] = useState(null);
    const [editTitulo, setEditTitulo] = useState('');
    const [editCategoria, setEditCategoria] = useState('');
    const [editArquivo, setEditArquivo] = useState(null);
    const [editPreview, setEditPreview] = useState('');

    async function carregarTrabalhos() {
        setCarregando(true);
        setErro('');

        try {
            const dados = await requisitarApi('/trabalhos');
            const lista = Array.isArray(dados?.trabalhos)
                ? dados.trabalhos
                : Array.isArray(dados)
                    ? dados
                    : [];
            setTrabalhos(lista);
        } catch (err) {
            console.error('Erro ao carregar trabalhos via API:', err);
            setErro(
                err?.message
                    ? `Não foi possível carregar os trabalhos do portfólio (${err.message}).`
                    : 'Não foi possível carregar os trabalhos do portfólio.'
            );
        } finally {
            setCarregando(false);
        }
    };

    useEffect(() => {
        async function iniciarCarga() {
            await carregarTrabalhos();
        }
        void iniciarCarga();
    }, []);

    useEffect(() => {
        return () => {
            if (novoPreview) URL.revokeObjectURL(novoPreview);
        };
    }, [novoPreview]);

    useEffect(() => {
        return () => {
            if (editPreview) URL.revokeObjectURL(editPreview);
        };
    }, [editPreview]);

    const categoriasDisponiveis = useMemo(() => {
        const dinamicas = trabalhos.map((item) => item.categoria).filter(Boolean);
        return [...new Set([...CATEGORIAS_PADRAO, ...dinamicas])];
    }, [trabalhos]);

    const trabalhosFiltrados = useMemo(() => {
        return trabalhos.filter((item) => {
            const bateCategoria =
                filtroCategoria === 'Todos' || item.categoria === filtroCategoria;
            const termo = busca.trim().toLowerCase();
            const bateBusca =
                !termo ||
                item.titulo?.toLowerCase().includes(termo) ||
                item.categoria?.toLowerCase().includes(termo);
            return bateCategoria && bateBusca;
        });
    }, [trabalhos, filtroCategoria, busca]);

    function handleSelecionarNovoArquivo(event) {
        const arquivo = event.target.files?.[0];
        if (!arquivo) return;
        if (novoPreview) URL.revokeObjectURL(novoPreview);
        setNovoArquivo(arquivo);
        setNovoPreview(URL.createObjectURL(arquivo));
    }

    async function handleImportarTrabalhosIniciais() {
        if (salvando) return;

        const confirmou = window.confirm(
            `Deseja importar os ${TRABALHOS_INICIAIS_VITRINE.length} trabalhos iniciais da página para o banco administrativo?`
        );
        if (!confirmou) return;

        setSalvando(true);
        setErro('');
        setAviso('');

        try {
            const headers = await obterHeadersAuth(false);
            const importados = [];

            for (let indice = 0; indice < TRABALHOS_INICIAIS_VITRINE.length; indice += 1) {
                const itemInicial = TRABALHOS_INICIAIS_VITRINE[indice];
                const arquivoOriginal = await assetParaArquivo(
                    itemInicial.imagem,
                    `trabalho-${itemInicial.id}.webp`
                );
                const arquivoOtimizado = await otimizarImagemPortfolio(arquivoOriginal);

                const formData = new FormData();
                formData.append('titulo', itemInicial.titulo);
                formData.append('categoria', itemInicial.categoria);
                formData.append('ordem', String(indice + 1));
                formData.append('imagem', arquivoOtimizado);

                const resposta = await requisitarApi('/trabalhos', {
                    method: 'POST',
                    headers,
                    body: formData,
                });

                const criado = resposta?.trabalho || resposta;
                if (criado?.id) {
                    importados.push(criado);
                }
            }

            if (importados.length > 0) {
                setTrabalhos(importados);
            } else {
                await carregarTrabalhos();
            }

            setAviso(
                `${importados.length || TRABALHOS_INICIAIS_VITRINE.length} trabalhos iniciais importados com sucesso.`
            );
        } catch (err) {
            console.error('Erro ao importar trabalhos iniciais:', err);
            setErro(err.message || 'Não foi possível importar os trabalhos iniciais.');
            await carregarTrabalhos();
        } finally {
            setSalvando(false);
        }
    };

    async function handleAdicionarTrabalho(event) {
        event.preventDefault();
        if (salvando) return;

        const tituloLimpo = novoTitulo.trim();
        const categoriaFinal =
            novaCategoria === '__nova__'
                ? categoriaPersonalizada.trim()
                : novaCategoria.trim();

        if (!novoArquivo) {
            setErro('Selecione uma foto para o novo card.');
            return;
        }
        if (!tituloLimpo) {
            setErro('Informe a legenda/título do trabalho.');
            return;
        }
        if (!categoriaFinal) {
            setErro('Informe a categoria do trabalho.');
            return;
        }

        setSalvando(true);
        setErro('');
        setAviso('');

        try {
            const headers = await obterHeadersAuth(false);
            const arquivoOtimizado = await otimizarImagemPortfolio(novoArquivo);

            const formData = new FormData();
            formData.append('titulo', tituloLimpo);
            formData.append('categoria', categoriaFinal);
            formData.append('ordem', '0');
            formData.append('imagem', arquivoOtimizado);

            const resposta = await requisitarApi('/trabalhos', {
                method: 'POST',
                headers,
                body: formData,
            });

            const trabalhoCriado = resposta?.trabalho || resposta;
            if (trabalhoCriado?.id) {
                setTrabalhos((atual) => [trabalhoCriado, ...atual]);
            } else {
                await carregarTrabalhos();
            }

            setNovoTitulo('');
            setCategoriaPersonalizada('');
            setNovoArquivo(null);
            if (novoPreview) URL.revokeObjectURL(novoPreview);
            setNovoPreview('');
            if (inputNovoArquivoRef.current) inputNovoArquivoRef.current.value = '';
            setAviso('Trabalho adicionado ao portfólio com sucesso.');
        } catch (err) {
            console.error('Erro ao adicionar trabalho:', err);
            setErro(err.message || 'Não foi possível adicionar o trabalho.');
        } finally {
            setSalvando(false);
        }
    }

    function iniciarEdicao(item) {
        setErro('');
        setAviso('');
        setEditandoId(item.id);
        setEditTitulo(item.titulo);
        setEditCategoria(item.categoria);
        setEditArquivo(null);
        if (editPreview) URL.revokeObjectURL(editPreview);
        setEditPreview('');
    }

    function cancelarEdicao() {
        if (salvando) return;
        setEditandoId(null);
        setEditArquivo(null);
        if (editPreview) URL.revokeObjectURL(editPreview);
        setEditPreview('');
    }

    function handleSelecionarArquivoEdicao(event) {
        const arquivo = event.target.files?.[0];
        if (!arquivo) return;
        if (editPreview) URL.revokeObjectURL(editPreview);
        setEditArquivo(arquivo);
        setEditPreview(URL.createObjectURL(arquivo));
    }

    async function handleSalvarEdicao(item) {
        if (salvando) return;

        const tituloLimpo = editTitulo.trim();
        const categoriaLimpa = editCategoria.trim();

        if (!tituloLimpo || !categoriaLimpa) {
            setErro('Legenda e categoria são obrigatórias.');
            return;
        }

        setSalvando(true);
        setErro('');
        setAviso('');

        try {
            const headers = await obterHeadersAuth(!editArquivo);
            let opcoesFetch = {
                method: 'PATCH',
                headers,
            };

            if (editArquivo) {
                const arquivoOtimizado = await otimizarImagemPortfolio(editArquivo);
                const formData = new FormData();
                formData.append('titulo', tituloLimpo);
                formData.append('categoria', categoriaLimpa);
                formData.append('imagem', arquivoOtimizado);
                opcoesFetch.body = formData;
            } else {
                opcoesFetch.body = JSON.stringify({
                    titulo: tituloLimpo,
                    categoria: categoriaLimpa,
                });
            }

            const resposta = await requisitarApi(`/trabalhos/${item.id}`, opcoesFetch);
            const trabalhoAtualizado = resposta?.trabalho || resposta;

            setTrabalhos((atual) =>
                atual.map((t) =>
                    t.id === item.id
                        ? {
                            ...t,
                            ...trabalhoAtualizado,
                            atualizado_em:
                                trabalhoAtualizado?.atualizado_em || new Date().toISOString(),
                        }
                        : t
                )
            );
            cancelarEdicao();
            setAviso('Card atualizado com sucesso.');
        } catch (err) {
            console.error('Erro ao salvar edição:', err);
            setErro(err.message || 'Não foi possível salvar as alterações.');
        } finally {
            setSalvando(false);
        }
    }

    async function handleExcluirCard(item) {
        if (salvando) return;
        const confirmou = window.confirm(
            `Deseja excluir o card "${item.titulo}" (${item.categoria})?`
        );
        if (!confirmou) return;

        setSalvando(true);
        setErro('');
        setAviso('');

        try {
            const headers = await obterHeadersAuth(false);
            await requisitarApi(`/trabalhos/${item.id}`, {
                method: 'DELETE',
                headers,
            });

            setTrabalhos((atual) => atual.filter((t) => t.id !== item.id));
            if (editandoId === item.id) cancelarEdicao();
            setAviso('Card excluído com sucesso.');
        } catch (err) {
            console.error('Erro ao excluir card:', err);
            setErro(err.message || 'Não foi possível excluir o card.');
        } finally {
            setSalvando(false);
        }
    };

    async function handleExcluirSessaoCategoria(categoria) {
        if (salvando || categoria === 'Todos') return;

        const itensCategoria = trabalhos.filter((t) => t.categoria === categoria);
        if (itensCategoria.length === 0) return;

        const confirmou = window.confirm(
            `Deseja excluir toda a sessão "${categoria}" (${itensCategoria.length} card(s))? Esta ação não pode ser desfeita.`
        );
        if (!confirmou) return;

        setSalvando(true);
        setErro('');
        setAviso('');

        try {
            const headers = await obterHeadersAuth(false);
            await requisitarApi(`/trabalhos/sessao/${encodeURIComponent(categoria)}`, {
                method: 'DELETE',
                headers,
            });

            setTrabalhos((atual) => atual.filter((t) => t.categoria !== categoria));
            setFiltroCategoria('Todos');
            setAviso(`Sessão "${categoria}" removida com sucesso.`);
        } catch (err) {
            console.error('Erro ao excluir sessão:', err);
            setErro(err.message || 'Não foi possível excluir a sessão.');
        } finally {
            setSalvando(false);
        }
    };

    return (
        <AdminLayout>
            <section className="admin-trabalhos-page">
                <header className="admin-trabalhos-header">
                    <div>
                        <span className="admin-trabalhos-eyebrow">PORTFÓLIO PÚBLICO</span>
                        <h1>Gerenciar Trabalhos</h1>
                        <p>
                            Adicione novos cards, altere fotos, edite legendas ou remova sessões exibidas na página inicial.
                        </p>
                    </div>
                </header>

                {erro && <p className="admin-trabalhos-alerta erro" role="alert">{erro}</p>}
                {aviso && <p className="admin-trabalhos-alerta sucesso" role="status">{aviso}</p>}

                {/* Formulário de novo trabalho */}
                <form className="admin-trabalhos-form" onSubmit={handleAdicionarTrabalho}>
                    <h2>Adicionar novo trabalho</h2>

                    <div className="admin-trabalhos-form-grid">
                        <label className="admin-trabalhos-upload">
                            {novoPreview ? (
                                <img src={novoPreview} alt="Pré-visualização" />
                            ) : (
                                <span>Clique para selecionar a foto</span>
                            )}
                            <input
                                ref={inputNovoArquivoRef}
                                type="file"
                                accept="image/*"
                                onChange={handleSelecionarNovoArquivo}
                                disabled={salvando}
                            />
                        </label>

                        <div className="admin-trabalhos-campos">
                            <label>
                                <span>Legenda / Título</span>
                                <input
                                    type="text"
                                    value={novoTitulo}
                                    onChange={(e) => setNovoTitulo(e.target.value)}
                                    placeholder="Ex.: Tatuagem autoral"
                                    disabled={salvando}
                                    required
                                />
                            </label>

                            <label>
                                <span>Categoria / Sessão</span>
                                <select
                                    value={novaCategoria}
                                    onChange={(e) => setNovaCategoria(e.target.value)}
                                    disabled={salvando}
                                >
                                    {categoriasDisponiveis.map((cat) => (
                                        <option key={cat} value={cat}>{cat}</option>
                                    ))}
                                    <option value="__nova__">+ Nova categoria...</option>
                                </select>
                            </label>

                            {novaCategoria === '__nova__' && (
                                <label>
                                    <span>Nome da nova categoria</span>
                                    <input
                                        type="text"
                                        value={categoriaPersonalizada}
                                        onChange={(e) => setCategoriaPersonalizada(e.target.value)}
                                        placeholder="Ex.: Realismo"
                                        disabled={salvando}
                                        required
                                    />
                                </label>
                            )}

                            <button
                                type="submit"
                                className="btn-admin-primario"
                                disabled={salvando}
                            >
                                {salvando ? 'Salvando...' : 'Adicionar ao portfólio'}
                            </button>
                        </div>
                    </div>
                </form>

                {/* Filtros e exclusão de sessão */}
                <section className="admin-trabalhos-barra">
                    <div className="admin-trabalhos-filtros">
                        {['Todos', ...categoriasDisponiveis].map((cat) => (
                            <button
                                key={cat}
                                type="button"
                                className={filtroCategoria === cat ? 'ativo' : ''}
                                onClick={() => setFiltroCategoria(cat)}
                            >
                                {cat}
                            </button>
                        ))}
                    </div>

                    <div className="admin-trabalhos-acoes-barra">
                        <input
                            type="search"
                            value={busca}
                            onChange={(e) => setBusca(e.target.value)}
                            placeholder="Buscar por legenda..."
                            aria-label="Buscar trabalhos"
                        />

                        {trabalhos.length === 0 && !carregando && (
                            <button
                                type="button"
                                className="btn-admin-secundario"
                                onClick={handleImportarTrabalhosIniciais}
                                disabled={salvando}
                            >
                                {salvando ? 'Importando...' : 'Importar trabalhos iniciais'}
                            </button>
                        )}

                        {filtroCategoria !== 'Todos' && trabalhosFiltrados.length > 0 && (
                            <button
                                type="button"
                                className="btn-admin-perigo"
                                onClick={() => handleExcluirSessaoCategoria(filtroCategoria)}
                                disabled={salvando}
                            >
                                Excluir sessão "{filtroCategoria}"
                            </button>
                        )}
                    </div>
                </section>

                {/* Listagem de cards */}
                {carregando ? (
                    <p role="status">Carregando trabalhos...</p>
                ) : trabalhosFiltrados.length === 0 ? (
                    <p className="admin-trabalhos-vazio">
                        Nenhum trabalho encontrado nesta seleção.
                    </p>
                ) : (
                    <div className="admin-trabalhos-grid">
                        {trabalhosFiltrados.map((item) => {
                            const emEdicao = editandoId === item.id;
                            const dataRef = item.atualizado_em || item.criado_em;

                            return (
                                <article className="admin-trabalho-card" key={item.id}>
                                    <div className="admin-trabalho-midia">
                                        <img
                                            src={emEdicao && editPreview ? editPreview : item.imagem_url}
                                            alt={item.titulo}
                                            loading="lazy"
                                        />

                                        {emEdicao && (
                                            <label className="admin-trocar-foto">
                                                Trocar foto
                                                <input
                                                    type="file"
                                                    accept="image/*"
                                                    onChange={handleSelecionarArquivoEdicao}
                                                    disabled={salvando}
                                                />
                                            </label>
                                        )}
                                    </div>

                                    <div className="admin-trabalho-corpo">
                                        {emEdicao ? (
                                            <div className="admin-trabalho-edicao">
                                                <input
                                                    type="text"
                                                    value={editCategoria}
                                                    onChange={(e) => setEditCategoria(e.target.value)}
                                                    placeholder="Categoria"
                                                    disabled={salvando}
                                                />
                                                <input
                                                    type="text"
                                                    value={editTitulo}
                                                    onChange={(e) => setEditTitulo(e.target.value)}
                                                    placeholder="Legenda"
                                                    disabled={salvando}
                                                />
                                                <div className="admin-trabalho-botoes">
                                                    <button
                                                        type="button"
                                                        className="btn-admin-primario"
                                                        onClick={() => handleSalvarEdicao(item)}
                                                        disabled={salvando}
                                                    >
                                                        {salvando ? 'Salvando...' : 'Salvar'}
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="btn-admin-secundario"
                                                        onClick={cancelarEdicao}
                                                        disabled={salvando}
                                                    >
                                                        Cancelar
                                                    </button>
                                                </div>
                                            </div>
                                        ) : (
                                            <>
                                                <span className="admin-trabalho-categoria">
                                                    {item.categoria}
                                                </span>
                                                <h3>{item.titulo}</h3>

                                                <div className="admin-trabalho-botoes">
                                                    <button
                                                        type="button"
                                                        className="btn-admin-secundario"
                                                        onClick={() => iniciarEdicao(item)}
                                                        disabled={salvando}
                                                    >
                                                        Editar
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="btn-admin-perigo"
                                                        onClick={() => handleExcluirCard(item)}
                                                        disabled={salvando}
                                                    >
                                                        Excluir
                                                    </button>
                                                </div>
                                            </>
                                        )}

                                        {dataRef && (
                                            <time
                                                className="admin-trabalho-data"
                                                dateTime={dataRef}
                                            >
                                                Modificado em {formatarDataHora(dataRef)}
                                            </time>
                                        )}
                                    </div>
                                </article>
                            );
                        })}
                    </div>
                )}
            </section>

            <IaAnalisePainel titulo="MT.IA" />
        </AdminLayout>
    );
}

export default AdminTrabalhos;