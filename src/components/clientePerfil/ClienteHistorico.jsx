import { useMemo } from 'react';

const STATUS_LABELS = {
    aguardando_sinal: 'Aguardando sinal',
    sinal_pago: 'Sinal pago',
    aguardando_confirmacao: 'Aguardando confirmação',
    confirmado: 'Confirmado',
    concluido: 'Concluído',
    cancelado: 'Cancelado',
    faltou: 'Não compareceu',
};

function obterChaveOrdenacao(agendamento) {
    const dataBruta = String(agendamento?.data || '').trim();
    const dataParte = dataBruta.includes('T')
        ? dataBruta.split('T')[0]
        : dataBruta;
    const horaParte = String(agendamento?.horario || '00:00:00').slice(0, 8);

    return `${dataParte} ${horaParte}`;
}

function formatarData(data) {
    if (!data) return 'Não informada';

    const dataLimpa = String(data).trim().split('T')[0];
    const partes = dataLimpa.split('-');

    if (partes.length !== 3) return String(data);

    const [ano, mes, dia] = partes;
    if (!ano || !mes || !dia) return String(data);

    return `${dia}/${mes}/${ano}`;
}

function ClienteHistorico({ agendamentos = [] }) {
    const historicoOrdenado = useMemo(() => {
        if (!Array.isArray(agendamentos)) return [];

        return [...agendamentos].sort((a, b) =>
            obterChaveOrdenacao(b).localeCompare(obterChaveOrdenacao(a))
        );
    }, [agendamentos]);

    return (
        <section className="cliente-historico">
            <h2>Histórico de agendamentos</h2>

            {historicoOrdenado.length === 0 ? (
                <p>Este cliente ainda não possui agendamentos.</p>
            ) : (
                <div className="cliente-historico-lista">
                    {historicoOrdenado.map((agendamento, index) => (
                        <article
                            className="cliente-historico-item"
                            key={agendamento.id ?? `agendamento-${index}`}
                        >
                            <h3>Agendamento #{agendamento.id}</h3>

                            <p>
                                <strong>Data:</strong> {formatarData(agendamento.data)}
                            </p>

                            <p>
                                <strong>Horário:</strong>{' '}
                                {agendamento.horario?.slice(0, 5) || 'Não informado'}
                            </p>

                            <p>
                                <strong>Arte:</strong> {agendamento.arte || 'Não informada'}
                            </p>

                            <p>
                                <strong>Descrição:</strong>{' '}
                                {agendamento.descricao || 'Não informada'}
                            </p>

                            <p>
                                <strong>Estilo:</strong> {agendamento.estilo || 'Não informada'}
                            </p>

                            <p>
                                <strong>Status:</strong>{' '}
                                {STATUS_LABELS[agendamento.status] ||
                                    agendamento.status ||
                                    'Não informado'}
                            </p>
                        </article>
                    ))}
                </div>
            )}
        </section>
    );
}

export default ClienteHistorico;