import TemaNatal from '../components/temas/natal/TemaNatal';

import heroPadrao from '../assets/hero/hero.webp';
import estatuaNatal from '../assets/temas/natal/estatua-natal.webp';
import agendamentoPadrao from '../assets/agendamentos/agendamentos.webp';
import agendamentoNatal from '../assets/temas/natal/agendamento-natal.webp';
import TemaAnoNovo from '../components/temas/AnoNovo/TemaAnoNovo';

const IMAGENS_HERO_POR_TEMA = [
  { id: 'padrao', imagem: heroPadrao },
  { id: 'natal', imagem: estatuaNatal },
];

export function resolverImagemHeroPorTema(temaId) {
  const encontrado = IMAGENS_HERO_POR_TEMA.find((item) => item.id === temaId);
  return encontrado ? encontrado.imagem : heroPadrao;
}

const IMAGENS_AGENDAMENTO_POR_TEMA = [
  { id: 'padrao', imagem: agendamentoPadrao },
  { id: 'natal', imagem: agendamentoNatal },
];

export function resolverImagemAgendamentoPorTema(temaId) {
  const encontrado = IMAGENS_AGENDAMENTO_POR_TEMA.find((item) => item.id === temaId);
  return encontrado ? encontrado.imagem : agendamentoPadrao;
}

const CONFIG_TEMAS = {
  padrao: {
    id: 'padrao',
    componente: null,
  },
  natal: {
    id: 'natal',
    componente: TemaNatal,
  },
  anoNovo: {
    id: 'anoNovo',
    componente: TemaAnoNovo,
  },
};

export function resolverConfigTemaPorData(data = new Date()) {
  const mes = data.getMonth() + 1;
  const dia = data.getDate();

  // Natal: 15/12 a 26/12 (janela de teste atual: 10/12 a 26/12)
  if (mes === 12 && dia >= 15 && dia <= 26) {
    return CONFIG_TEMAS.natal;
  }

  // Ano Novo: 27/12 a 31/12 e 01/01 a 05/01
  if ((mes === 12 && dia >= 27) || (mes === 1 && dia <= 5)) {
    return CONFIG_TEMAS.anoNovo;
  }

  return CONFIG_TEMAS.padrao;
}
