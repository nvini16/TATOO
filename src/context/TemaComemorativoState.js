import { createContext, useContext } from 'react';
import heroPadrao from '../assets/hero/hero.webp';

export const TemaComemorativoContext = createContext({
  temaId: 'padrao',
  ComponenteTema: null,
  imagemHero: heroPadrao,
});

export function useTemaComemorativo() {
  return useContext(TemaComemorativoContext);
}
