import { useEffect, useMemo } from 'react';
import {
  resolverConfigTemaPorData,
  resolverImagemHeroPorTema,
} from './TemaComemorativoConfig';
import { TemaComemorativoContext, useTemaComemorativo } from './TemaComemorativoState';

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

export function ComponenteTemaAtivo() {
  const { ComponenteTema } = useTemaComemorativo();
  if (!ComponenteTema) return null;
  return <ComponenteTema />;
}