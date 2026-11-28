import { useEffect, useMemo, useState } from 'react';

const STATUS_AGENDAMENTOS = [
    {
        valor: 'aguardando_sinal',
        titulo: 'Aguardando sinal',
        cor: '#F2C94C',
        descricao:
            'O cliente realizou a solicitação do agendamento, mas ainda não efetuou o pagamento do sinal. O horário permanece aguardando essa etapa para avançar no processo de confirmação.',
    },
    {
        valor: 'sinal_pago',
        titulo: 'Sinal pago',
        cor: '#3498DB',
        descricao:
            'O cliente realizou o pagamento do sinal solicitado. O agendamento agora aguarda a confirmação manual do estúdio para que o horário seja oficialmente confirmado.',
    },
    {
        valor: 'concluido',
        titulo: 'Concluído',
        cor: '#27AE60',
        descricao:
            'O horário está oficialmente reservado para o cliente, garantindo sua vaga na agenda do estúdio.',
    },
    {
        valor: 'cancelado',
        titulo: 'Cancelado',
        cor: '#EB5757',
        descricao:
            'O agendamento foi cancelado e não está mais ativo na agenda do estúdio.',
    },
    {
        valor: 'faltou',
        titulo: 'Faltou',
        cor: '#828282',
        descricao:
            'O cliente não compareceu ao horário agendado, e o atendimento não foi realizado.',
    },
];

function DistribuicaoStatus({ agendamentos, carregando, erro }) {
    const [descricaoAberta, setDescricaoAberta] = useState(null);

    useEffect(() => {
        const fecharAoTocarFora = (event) => {
            if (!(event.target instanceof Element)) return;

            if (!event.target.closest('.distribuicao-status-interativo')) {
                setDescricaoAberta(null);
            }
        };

        const fecharAoPressionarEscape = (event) => {
            if (event.key === 'Escape') {
                setDescricaoAberta(null);
            }
        };

        document.addEventListener('pointerdown', fecharAoTocarFora);
        document.addEventListener('keydown', fecharAoPressionarEscape);

        return () => {
            document.removeEventListener('pointerdown', fecharAoTocarFora);
            document.removeEventListener('keydown', fecharAoPressionarEscape);
        };
    }, []);

    const { total, dados } = useMemo(() => {
        if (!Array.isArray(agendamentos)) {
            return { total: 0, dados: [] };
        }

        const contagemPorStatus = new Map();
        for (const agendamento of agendamentos) {
            const chave = agendamento?.status;
            if (!chave) continue;
            contagemPorStatus.set(chave, (contagemPorStatus.get(chave) || 0) + 1);
        }

        const totalAgendamentos = agendamentos.length;
        const itens = STATUS_AGENDAMENTOS.map((status) => {
            const quantidade = contagemPorStatus.get(status.valor) || 0;
            const percentual =
                totalAgendamentos > 0 ? (quantidade / totalAgendamentos) * 100 : 0;

            return {
                ...status,
                quantidade,
                percentual,
            };
        });

        return { total: totalAgendamentos, dados: itens };
    }, [agendamentos]);

    if (carregando) {
        return (
            <section className="distribuicao-status" aria-live="polite">
                <h2>Distribuição de status</h2>
                <p className="distribuicao-status-mensagem">
                    Carregando distribuição dos agendamentos...
                </p>
            </section>
        );
    }

    if (erro) {
        return (
            <section className="distribuicao-status" aria-live="polite">
                <h2>Distribuição de status</h2>
                <p className="distribuicao-status-mensagem" role="alert">
                    Não foi possível carregar o gráfico: {erro}
                </p>
            </section>
        );
    }

    if (!Array.isArray(agendamentos)) {
        return null;
    }

    return (
        <section
            className="distribuicao-status"
            aria-labelledby="distribuicao-status-titulo"
        >
            <header className="distribuicao-status-header">
                <div>
                    <h2 id="distribuicao-status-titulo">
                        Distribuição de status
                    </h2>
                    <p>Quantidade de agendamentos por status.</p>
                </div>

                <div className="distribuicao-status-total">
                    <span>Total</span>
                    <strong>{total}</strong>
                </div>
            </header>

            <ul className="distribuicao-status-lista">
                {dados.map((status) => {
                    const aberta = descricaoAberta === status.valor;
                    const percentualFormatado = Number(status.percentual.toFixed(1));

                    return (
                        <li
                            className="distribuicao-status-item"
                            key={status.valor}
                            onPointerEnter={(event) => {
                                if (event.pointerType === 'mouse') {
                                    setDescricaoAberta(status.valor);
                                }
                            }}
                            onPointerLeave={(event) => {
                                if (event.pointerType === 'mouse') {
                                    setDescricaoAberta(null);
                                }
                            }}
                        >
                            <button
                                type="button"
                                className="distribuicao-status-area-botao distribuicao-status-interativo"
                                aria-expanded={aberta}
                                aria-controls={`descricao-${status.valor}`}
                                onClick={() =>
                                    setDescricaoAberta((atual) =>
                                        atual === status.valor ? null : status.valor
                                    )
                                }
                            >
                                <span className="distribuicao-status-info">
                                    <span className="distribuicao-status-nome">
                                        <span
                                            className="distribuicao-status-legenda"
                                            style={{ backgroundColor: status.cor }}
                                            aria-hidden="true"
                                        />
                                        {status.titulo}
                                    </span>

                                    <span className="distribuicao-status-valor">
                                        <strong>{status.quantidade}</strong>
                                        <span>
                                            {status.percentual.toLocaleString('pt-BR', {
                                                maximumFractionDigits: 1,
                                            })}%
                                        </span>
                                    </span>
                                </span>

                                <span
                                    className="distribuicao-status-trilho"
                                    role="progressbar"
                                    aria-label={`Percentual de agendamentos: ${status.titulo}`}
                                    aria-valuemin="0"
                                    aria-valuemax="100"
                                    aria-valuenow={percentualFormatado}
                                >
                                    <span
                                        className="distribuicao-status-barra"
                                        style={{
                                            width: `${status.percentual}%`,
                                            backgroundColor: status.cor,
                                        }}
                                    />
                                </span>
                            </button>

                            {aberta && (
                                <div
                                    className="distribuicao-status-descricao distribuicao-status-interativo"
                                    id={`descricao-${status.valor}`}
                                    role="tooltip"
                                    style={{ borderColor: status.cor }}
                                >
                                    <strong style={{ color: status.cor }}>
                                        {status.titulo}
                                    </strong>
                                    <p>{status.descricao}</p>
                                </div>
                            )}
                        </li>
                    );
                })}
            </ul>
        </section>
    );
}

export default DistribuicaoStatus;