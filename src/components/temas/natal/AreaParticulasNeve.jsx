import { useEffect, useRef, useState } from 'react';
import { useTemaComemorativo } from '../../../context/TemaComemorativoContext';

const FLOCOS_NEVE = [
  { id: 1, left: '3%', size: 5, duration: '8.5s', delay: '-1.2s', drift: '18px', opacity: 0.56 },
  { id: 2, left: '6.5%', size: 3, duration: '11.5s', delay: '-6.4s', drift: '-14px', opacity: 0.42 },
  { id: 3, left: '10%', size: 6, duration: '9.5s', delay: '-3.8s', drift: '22px', opacity: 0.54 },
  { id: 4, left: '14%', size: 4, duration: '12.5s', delay: '-8.9s', drift: '-18px', opacity: 0.38 },
  { id: 5, left: '18%', size: 5, duration: '9s', delay: '-5.1s', drift: '14px', opacity: 0.5 },
  { id: 6, left: '22.5%', size: 3, duration: '11s', delay: '-2.3s', drift: '-20px', opacity: 0.44 },
  { id: 7, left: '27%', size: 6, duration: '10s', delay: '-7.7s', drift: '16px', opacity: 0.54 },
  { id: 8, left: '31.5%', size: 4, duration: '13s', delay: '-4.6s', drift: '-16px', opacity: 0.4 },
  { id: 9, left: '36%', size: 5, duration: '8.8s', delay: '-9.4s', drift: '20px', opacity: 0.5 },
  { id: 10, left: '40.5%', size: 3, duration: '11.2s', delay: '-1.9s', drift: '-12px', opacity: 0.38 },
  { id: 11, left: '45%', size: 6, duration: '9.8s', delay: '-6.8s', drift: '15px', opacity: 0.52 },
  { id: 12, left: '49.5%', size: 4, duration: '12s', delay: '-3.2s', drift: '-17px', opacity: 0.42 },
  { id: 13, left: '54%', size: 5, duration: '8.6s', delay: '-8.1s', drift: '19px', opacity: 0.5 },
  { id: 14, left: '58.5%', size: 3, duration: '11.8s', delay: '-5.7s', drift: '-13px', opacity: 0.4 },
  { id: 15, left: '63%', size: 6, duration: '9.4s', delay: '-2.8s', drift: '16px', opacity: 0.52 },
  { id: 16, left: '67.5%', size: 4, duration: '12.4s', delay: '-7.2s', drift: '-15px', opacity: 0.38 },
  { id: 17, left: '72%', size: 5, duration: '9.2s', delay: '-4.1s', drift: '18px', opacity: 0.5 },
  { id: 18, left: '76.5%', size: 3, duration: '11.4s', delay: '-9.8s', drift: '-14px', opacity: 0.42 },
  { id: 19, left: '81%', size: 6, duration: '10.2s', delay: '-1.6s', drift: '21px', opacity: 0.54 },
  { id: 20, left: '85.5%', size: 4, duration: '12.8s', delay: '-6.1s', drift: '-19px', opacity: 0.4 },
  { id: 21, left: '90%', size: 5, duration: '8.9s', delay: '-3.5s', drift: '15px', opacity: 0.48 },
  { id: 22, left: '94.5%', size: 3, duration: '11.6s', delay: '-8.5s', drift: '-12px', opacity: 0.4 },
  { id: 23, left: '97.5%', size: 4, duration: '9.7s', delay: '-5.4s', drift: '13px', opacity: 0.46 },
  { id: 24, left: '12%', size: 3, duration: '10.5s', delay: '-10.2s', drift: '-11px', opacity: 0.36 },
  { id: 25, left: '29%', size: 4, duration: '9.6s', delay: '-2.9s', drift: '17px', opacity: 0.44 },
  { id: 26, left: '51.5%', size: 3, duration: '11.1s', delay: '-7.4s', drift: '-16px', opacity: 0.38 },
  { id: 27, left: '74%', size: 4, duration: '9.3s', delay: '-4.8s', drift: '14px', opacity: 0.45 },
  { id: 28, left: '87%', size: 3, duration: '10.8s', delay: '-6.9s', drift: '-13px', opacity: 0.38 },
];

function AreaParticulasNeve({ children }) {
  const { temaId } = useTemaComemorativo();
  const wrapperRef = useRef(null);
  const [alturaQueda, setAlturaQueda] = useState(2400);
  const [reduzMovimento, setReduzMovimento] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const aoAlterar = (evento) => setReduzMovimento(evento.matches);

    if (typeof mediaQuery.addEventListener === 'function') {
      mediaQuery.addEventListener('change', aoAlterar);
      return () => mediaQuery.removeEventListener('change', aoAlterar);
    }

    mediaQuery.addListener(aoAlterar);
    return () => mediaQuery.removeListener(aoAlterar);
  }, []);

  const mostrarNeve = temaId === 'natal' && !reduzMovimento;

  useEffect(() => {
    if (!mostrarNeve || typeof window === 'undefined') return undefined;
    const elemento = wrapperRef.current;
    if (!elemento) return undefined;

    const atualizarAltura = () => {
      const altura = elemento.scrollHeight || elemento.offsetHeight;
      if (altura > 0) {
        setAlturaQueda(altura + 24);
      }
    };

    atualizarAltura();

    if (typeof ResizeObserver === 'function') {
      const observer = new ResizeObserver(atualizarAltura);
      observer.observe(elemento);
      return () => observer.disconnect();
    }

    window.addEventListener('resize', atualizarAltura);
    return () => window.removeEventListener('resize', atualizarAltura);
  }, [mostrarNeve]);

  return (
    <div ref={wrapperRef} className="area-natal-wrapper">
      {children}

      {mostrarNeve ? (
        <div
          className="camada-neve-natal"
          aria-hidden="true"
          style={{ '--distancia-queda': `${alturaQueda}px` }}
        >
          {FLOCOS_NEVE.map((floco) => (
            <span
              key={floco.id}
              className="floco-neve-natal"
              style={{
                '--floco-left': floco.left,
                '--floco-size': `${floco.size}px`,
                '--floco-duration': floco.duration,
                '--floco-delay': floco.delay,
                '--floco-drift': floco.drift,
                '--floco-opacity': floco.opacity,
              }}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}

export default AreaParticulasNeve;