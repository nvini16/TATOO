import { useEffect, useState } from 'react';

const FRASES_ESTUDIO = ['Meu estúdio', 'Seu estúdio'];

function TituloEstudioAnimado({ id }) {
    const [indiceFrase, setIndiceFrase] = useState(0);
    const [textoVisivel, setTextoVisivel] = useState(FRASES_ESTUDIO[0]);
    const [apagando, setApagando] = useState(false);

    useEffect(() => {
        const reduzMovimento =
            typeof window !== 'undefined' &&
            window.matchMedia('(prefers-reduced-motion: reduce)').matches;

        if (reduzMovimento) {
            return;
        }

        const fraseAtual = FRASES_ESTUDIO[indiceFrase];
        let atraso = apagando ? 55 : 95;

        if (!apagando && textoVisivel === fraseAtual) {
            atraso = 1600;
        } else if (apagando && textoVisivel === '') {
            atraso = 350;
        }

        const timer = window.setTimeout(() => {
            if (!apagando && textoVisivel === fraseAtual) {
                setApagando(true);
            } else if (apagando && textoVisivel === '') {
                setApagando(false);
                setIndiceFrase(atual => (atual + 1) % FRASES_ESTUDIO.length);
            } else if (apagando) {
                setTextoVisivel(fraseAtual.slice(0, textoVisivel.length - 1));
            } else {
                setTextoVisivel(fraseAtual.slice(0, textoVisivel.length + 1));
            }
        }, atraso);

        return () => window.clearTimeout(timer);
    }, [indiceFrase, textoVisivel, apagando]);

    return (
        <h1 id={id} aria-label="Meu estúdio">
            <span aria-hidden="true">{textoVisivel}</span>
            <span className="mu-typewriter-cursor" aria-hidden="true">|</span>
        </h1>
    );
}

export default TituloEstudioAnimado;