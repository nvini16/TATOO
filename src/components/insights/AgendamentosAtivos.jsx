import IndicadorCard from './IndicadorCard';

const STATUS_ATIVOS = new Set([
    'aguardando_sinal',
    'sinal_pago',
    'aguardando_confirmacao',
    'confirmado',
]);

function AgendamentosAtivos({ agendamentos = [], carregando = false, erro = '' }) {
    let valor = '_';
    let descricao = 'Nenhum dado carregado';

    if (carregando) {
        valor = 'Carregando...';
        descricao = 'Consultando agendamentos...';
    } else if (erro) {
        valor = '_';
        descricao = erro;
    } else if (Array.isArray(agendamentos)) {
        valor = agendamentos.filter((agendamento) =>
            STATUS_ATIVOS.has(agendamento?.status)
        ).length;
        descricao = 'Agendamentos em andamento';
    }

    return (
        <IndicadorCard
            titulo="Agendamentos ativos"
            valor={valor}
            descricao={descricao}
        />
    );
}

export default AgendamentosAtivos;