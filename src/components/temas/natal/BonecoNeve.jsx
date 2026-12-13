import { useTemaComemorativo } from '../../../context/TemaComemorativoContext';

function normalizarMedida(valor, fallback) {
  if (typeof valor === 'number' && !Number.isNaN(valor)) {
    return `${valor}px`;
  }
  if (typeof valor === 'string' && valor.trim() !== '') {
    const limpo = valor.trim().replace(/^"+|"+$/g, '');
    return /^\d+(\.\d+)?$/.test(limpo) ? `${limpo}px` : limpo;
  }
  return fallback;
}

function resolverJustifyContent(posicao) {
  switch (posicao) {
    case 'esquerda':
      return 'flex-start';
    case 'direita':
      return 'flex-end';
    case 'centro':
      return 'center';
    case 'espalhado':
    default:
      return 'space-around';
  }
}

function resolverEstiloItemIndividual(item, defaults) {
  const largura = normalizarMedida(item.width ?? defaults.width, '44px');
  const altura = normalizarMedida(
    item.height ?? item.weight ?? defaults.height,
    '52px'
  );
  const posicao = item.posicao ?? 'centro';
  const offsetX = normalizarMedida(item.offsetX, '0px');
  const offsetY = normalizarMedida(item.offsetY, '0px');
  const escalaX = item.flip ? -1 : 1;
  const rotacao = item.rotate ? `${item.rotate}deg` : '0deg';

  const estiloPosicao = {
    position: 'absolute',
    bottom: 0,
    width: largura,
    height: altura,
    pointerEvents: 'none',
  };

  if (posicao === 'esquerda') {
    estiloPosicao.left = 0;
    estiloPosicao.transform = `translate(${offsetX}, ${offsetY}) scaleX(${escalaX}) rotate(${rotacao})`;
  } else if (posicao === 'direita') {
    estiloPosicao.right = 0;
    estiloPosicao.transform = `translate(${offsetX}, ${offsetY}) scaleX(${escalaX}) rotate(${rotacao})`;
  } else if (typeof posicao === 'number' || /^\d+(\.\d+)?%$/.test(String(posicao))) {
    // Permite também passar porcentagem exata, ex: posicao="25%" ou posicao={75}
    const leftPercent = typeof posicao === 'number' ? `${posicao}%` : posicao;
    estiloPosicao.left = leftPercent;
    estiloPosicao.transform = `translate(calc(-50% + ${offsetX}), ${offsetY}) scaleX(${escalaX}) rotate(${rotacao})`;
  } else {
    // 'centro' (padrão individual)
    estiloPosicao.left = '50%';
    estiloPosicao.transform = `translate(calc(-50% + ${offsetX}), ${offsetY}) scaleX(${escalaX}) rotate(${rotacao})`;
  }

  return { largura, altura, estiloPosicao };
}

function BonecoNeveSvg({ largura, altura }) {
  return (
    <svg
      className="boneco-neve-svg"
      viewBox="0 0 64 76"
      style={{ width: largura, height: altura }}
      aria-hidden="true"
    >
      {/* Sombra suave de apoio */}
      <ellipse cx="32" cy="72" rx="18" ry="3.5" fill="rgba(0, 0, 0, 0.35)" />

      {/* Corpo inferior */}
      <circle cx="32" cy="57" r="14" fill="#f7fafc" stroke="#cbd5e1" strokeWidth="1.5" />

      {/* Botões discretos */}
      <circle cx="32" cy="53" r="1.8" fill="#1e293b" />
      <circle cx="32" cy="59" r="1.8" fill="#1e293b" />

      {/* Cabeça */}
      <circle cx="32" cy="34" r="10.5" fill="#ffffff" stroke="#cbd5e1" strokeWidth="1.5" />

      {/* Cachecol */}
      <path
        d="M 21 42.5 Q 32 46.5 43 42.5 L 43 47.5 Q 32 51.5 21 47.5 Z"
        fill="#b91c1c"
      />
      <path d="M 38 46 L 43 57 L 38.5 58.5 L 34.5 47 Z" fill="#991b1b" />

      {/* Olhos */}
      <circle cx="28.5" cy="32.5" r="1.6" fill="#0f172a" />
      <circle cx="35.5" cy="32.5" r="1.6" fill="#0f172a" />

      {/* Nariz de cenoura */}
      <polygon points="32,34.5 40,36.5 32,38.5" fill="#ea580c" />

      {/* Gorro / cartolinha simples */}
      <rect x="20" y="22.5" width="24" height="3.5" rx="1.75" fill="#1e293b" />
      <path d="M 24 23 L 26 11 L 38 11 L 40 23 Z" fill="#1e293b" />
      <rect x="25.5" y="19.5" width="13" height="3" fill="#dcbd24" />
    </svg>
  );
}

function BonecoNeve({
  children,
  bonecos = null,
  qnt = 1,
  width = 44,
  height,
  weight,
  posicao = 'espalhado',
  offsetX = 0,
  bloco = false,
  className = '',
}) {
  const { temaId } = useTemaComemorativo();
  const ativo = temaId === 'natal';

  const usaListaIndividual = Array.isArray(bonecos) && bonecos.length > 0;

  const quantidade = Math.max(1, Math.min(8, Number(qnt) || 1));
  const larguraPadrao = normalizarMedida(width, '44px');
  const alturaPadrao = normalizarMedida(height ?? weight, '52px');
  const justifyContent = resolverJustifyContent(posicao);
  const deslocamentoX = normalizarMedida(offsetX, '0px');

  return (
    <span
      className={`boneco-neve-wrapper ${bloco ? 'is-bloco' : ''} is-posicao-${posicao} ${ativo ? 'is-ativa' : ''} ${className}`.trim()}
    >
      {ativo && usaListaIndividual && (
        <span className="boneco-neve-topo is-individual" aria-hidden="true">
          {bonecos.map((item, indice) => {
            const { largura, altura, estiloPosicao } = resolverEstiloItemIndividual(item, {
              width: larguraPadrao,
              height: alturaPadrao,
            });

            return (
              <span
                key={item.id ?? indice}
                className="boneco-neve-item"
                style={estiloPosicao}
              >
                <BonecoNeveSvg largura={largura} altura={altura} />
              </span>
            );
          })}
        </span>
      )}

      {ativo && !usaListaIndividual && (
        <span
          className="boneco-neve-topo"
          style={{
            justifyContent,
            transform: `translateX(${deslocamentoX})`,
          }}
          aria-hidden="true"
        >
          {Array.from({ length: quantidade }, (_, indice) => (
            <BonecoNeveSvg
              key={indice}
              largura={larguraPadrao}
              altura={alturaPadrao}
            />
          ))}
        </span>
      )}

      {children}
    </span>
  );
}

export default BonecoNeve;