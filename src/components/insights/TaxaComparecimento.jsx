import IndicadorCard from './IndicadorCard';

function TaxaComparecimento({ agendamentos = [], carregando = false, erro = '' }) {
    let valor = '—';
    let descricao = 'Sem dados de atendimentos finalizados';

    if (carregando) {
        valor = 'Carregando...';
        descricao = 'Calculando taxa de comparecimento...';
    } else if (erro) {
        valor = '—';
        descricao = erro;
    } else if (Array.isArray(agendamentos)) {
        let concluidos = 0;
        let faltas = 0;

        for (const agendamento of agendamentos) {
            if (agendamento?.status === 'concluido') {
                concluidos += 1;
            } else if (agendamento?.status === 'faltou') {
                faltas += 1;
            }
        }

        const totalFinalizados = concluidos + faltas;

        if (totalFinalizados > 0) {
            valor = `${Math.round((concluidos / totalFinalizados) * 100)}%`;
            descricao = `${concluidos} comparecimentos em ${totalFinalizados} resultados`;
        }
    }

    return (
        <IndicadorCard
            titulo="Taxa de comparecimento"
            valor={valor}
            descricao={descricao}
        />
    );
}

export default TaxaComparecimento;