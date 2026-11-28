function IndicadorCard({ titulo = '', valor = '_', descricao = '' }) {
    return (
        <article className="insights-card">
            <h2>{titulo}</h2>

            <p className="insights-card-value" aria-live="polite">
                {valor}
            </p>

            <span className="insights-card-description">
                {descricao}
            </span>
        </article>
    );
}

export default IndicadorCard;