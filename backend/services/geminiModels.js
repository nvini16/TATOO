function obterListaModelos() {
    const principal = (process.env.GEMINI_MODEL || 'gemini-2.5-flash').trim();
    const extras = String(
        process.env.GEMINI_FALLBACK_MODELS || 'gemini-2.5-flash-lite'
    )
        .split(',')
        .map((modelo) => modelo.trim())
        .filter(Boolean);

    return Array.from(new Set([principal, ...extras]));
}

function extrairCodigoErroGemini(error) {
    const statusDireto = Number(error?.status || error?.statusCode || error?.error?.code);
    if (statusDireto) return statusDireto;

    const mensagem = String(error?.message || '');
    const matchJson = mensagem.match(/"code"\s*:\s*(\d{3})/);
    if (matchJson) return Number(matchJson[1]);

    if (/RESOURCE_EXHAUSTED|quota|rate.?limit/i.test(mensagem)) return 429;
    if (/UNAVAILABLE|overloaded|high demand/i.test(mensagem)) return 503;

    return 0;
}

function deveTentarProximoModelo(codigo) {
    return [404, 429, 500, 503].includes(codigo);
}

function dormir(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

module.exports = {
    obterListaModelos,
    extrairCodigoErroGemini,
    deveTentarProximoModelo,
    dormir,
};
