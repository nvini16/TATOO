import Header from '../components/Header';
import Hero from '../components/Hero';
import Trabalhos from '../components/Trabalhos';
import Sobre from '../components/Sobre';
import Cuidados from '../components/Cuidados';
import Footer from '../components/Footer';
import IaClienteBotaoFlutuante from '../components/ia/IaClienteBotaoFlutuante';
import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import '../styles/iaCliente.css';

function Home() {
  const { hash } = useLocation();

  useEffect(() => {
    if (!hash) return;

    let id = '';
    try {
      id = decodeURIComponent(hash.slice(1));
    } catch {
      id = hash.slice(1);
    }

    if (!id) return;

    const reduzMovimento =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const frameId = window.requestAnimationFrame(() => {
      const section = document.getElementById(id);
      if (section) {
        section.scrollIntoView({
          behavior: reduzMovimento ? 'auto' : 'smooth',
          block: 'start',
        });
      }
    });

    return () => window.cancelAnimationFrame(frameId);
  }, [hash]);

  return (
    <>
      <Header />

      <main>
        <Hero />

        <Trabalhos />

        <Cuidados />

        <Sobre />
      </main>

      <Footer />

      <IaClienteBotaoFlutuante />
    </>
  );
}

export default Home;