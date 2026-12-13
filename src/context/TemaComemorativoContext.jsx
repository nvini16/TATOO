import { createContext, useContext, useEffect, useMemo } from 'react';
import TemaNatal from '../components/temas/natal/TemaNatal';

import heroPadrao from '../assets/hero/hero.webp';
import estatuaNatal from '../assets/temas/natal/estatua-natal.webp';

// IMAGEM HERO POR TEMA 
const IMAGENS_HERO_POR_TEMA = [
  { id: 'padrao', imagem: heroPadrao },
  { id: 'natal', imagem: estatuaNatal },
];

export function resolverImagemHeroPorTema(temaId) {
  const encontrado = IMAGENS_HERO_POR_TEMA.find((item) => item.id === temaId);
  return encontrado ? encontrado.imagem : heroPadrao;
}

// IMAGEM AGENDAENTO POR TEMA 
import agendamentoPadrao from '../assets/agendamentos/agendamentos.webp';
// Exemplo caso crie uma imagem específica do Natal para Agendamentos:
import agendamentoNatal from '../assets/temas/natal/agendamento-natal.webp';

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

const TemaComemorativoContext = createContext({
  temaId: 'padrao',
  ComponenteTema: null,
  imagemHero: heroPadrao,
});

export function TemaComemorativoProvider({ children, dataReferencia = null }) {
  const valorContexto = useMemo(() => {
    const baseData = dataReferencia instanceof Date ? dataReferencia : new Date();
    const resolvido = resolverConfigTemaPorData(baseData);

    return {
      temaId: resolvido.id,
      ComponenteTema: resolvido.componente,
      imagemHero: resolverImagemHeroPorTema(resolvido.id),
    };
  }, [dataReferencia]);

  useEffect(() => {
    document.documentElement.setAttribute('data-tema-comemorativo', valorContexto.temaId);

    return () => {
      document.documentElement.removeAttribute('data-tema-comemorativo');
    };
  }, [valorContexto.temaId]);

  return (
    <TemaComemorativoContext.Provider value={valorContexto}>
      {children}
    </TemaComemorativoContext.Provider>
  );
}

export function useTemaComemorativo() {
  return useContext(TemaComemorativoContext);
}

export function ComponenteTemaAtivo() {
  const { ComponenteTema } = useTemaComemorativo();
  if (!ComponenteTema) return null;
  return <ComponenteTema />;
}