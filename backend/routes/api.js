const express = require('express');
const supabase = require('../lib/supabase');
const upload = require('../middleware/upload');
const criarAgendamento = require('../services/criarAgendamento');
const requireAdmin = require('../middleware/requireAdmin');
const normalizarWhatsapp = require('../utils/normalizarWhatsapp');
const requireCliente = require('../middleware/requireCliente');
const rotasAvaliacoes = require('./avaliacoes');

const { iaAdministrativa } = require('../services/iaAdministrativa');

const router = express.Router();
router.use(rotasAvaliacoes);

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const STATUS_ATIVOS = [
    'aguardando_sinal',
    'sinal_pago',
    'aguardando_confirmacao',
    'confirmado',
];

const STATUS_PERMITIDOS = [
    'aguardando_sinal',
    'sinal_pago',
    'aguardando_confirmacao',
    'confirmado',
    'concluido',
    'cancelado',
    'faltou',
];

const HORARIOS_PERMITIDOS = [
    '09:00',
    '10:00',
    '11:00',
    '14:00',
    '15:00',
    '16:00',
    '17:00',
];

const { responderIaCliente } = require('../services/iaCliente');

function textoValido(valor, tamanhoMaximo) {
    return (
        typeof valor === 'string' &&
        valor.trim().length > 0 &&
        valor.trim().length <= tamanhoMaximo
    );
}

function dataValida(data) {
    if (typeof data !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(data)) {
        return false;
    }

    const [ano, mes, dia] = data.split('-').map(Number);
    const dataConvertida = new Date(Date.UTC(ano, mes - 1, dia));

    return (
        dataConvertida.getUTCFullYear() === ano &&
        dataConvertida.getUTCMonth() === mes - 1 &&
        dataConvertida.getUTCDate() === dia
    );
}

function horarioValido(horario) {
    return typeof horario === 'string' && HORARIOS_PERMITIDOS.includes(horario);
}

function dataHoraAtualSP() {
    const partes = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'America/Sao_Paulo',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
    }).formatToParts(new Date());

    const valores = {};
    for (const parte of partes) {
        valores[parte.type] = parte.value;
    }

    return {
        data: `${valores.year}-${valores.month}-${valores.day}`,
        horario: `${valores.hour}:${valores.minute}`,
    };
}

function agendamentoNoFuturo(data, horario) {
    const atual = dataHoraAtualSP();

    if (data < atual.data) {
        return false;
    }

    if (data === atual.data && horario <= atual.horario) {
        return false;
    }

    return true;
}

router.get('/cliente/perfil', requireCliente, (req, res) => {
    return res.status(200).json({
        cliente: req.cliente,
    });
});

router.patch('/cliente/perfil', requireCliente, async (req, res) => {
    const corpo = req.body || {};
    const temNome = Object.prototype.hasOwnProperty.call(corpo, 'nome');
    const temWhatsapp = Object.prototype.hasOwnProperty.call(corpo, 'whatsapp');

    if (!temNome && !temWhatsapp) {
        return res.status(400).json({
            erro: 'Informe o nome ou o WhatsApp para atualizar.',
        });
    }

    const atualizacao = {};

    if (temNome) {
        if (!textoValido(corpo.nome, 50)) {
            return res.status(400).json({
                erro: 'O nome é obrigatório e deve ter até 50 caracteres.',
            });
        }
        atualizacao.nome = corpo.nome.trim();
    }

    if (temWhatsapp) {
        if (corpo.whatsapp === null || corpo.whatsapp === '') {
            atualizacao.whatsapp = null;
        } else if (typeof corpo.whatsapp === 'string') {
            try {
                atualizacao.whatsapp = normalizarWhatsapp(corpo.whatsapp);
            } catch (error) {
                return res.status(400).json({
                    erro: error.message,
                });
            }
        } else {
            return res.status(400).json({
                erro: 'O WhatsApp informado é inválido.',
            });
        }
    }

    try {
        const { data, error } = await supabase
            .from('clientes')
            .update(atualizacao)
            .eq('id', req.cliente.id)
            .select()
            .single();

        if (error) {
            console.error('Erro ao atualizar perfil do cliente:', error);

            if (error.code === '23505') {
                return res.status(409).json({
                    erro: 'Este WhatsApp já está em uso por outra conta.',
                });
            }

            return res.status(500).json({
                erro: 'Não foi possível atualizar seu perfil.',
            });
        }

        return res.status(200).json({
            mensagem: 'Perfil atualizado com sucesso.',
            cliente: data,
        });
    } catch (error) {
        console.error('Erro inesperado ao atualizar perfil do cliente:', error);

        return res.status(500).json({
            erro: 'Ocorreu um erro ao atualizar seu perfil.',
        });
    }
});

router.get('/cliente/agendamentos', requireCliente, async (req, res) => {
    try {
        const { data, error } = await supabase
            .from('agendamentos')
            .select(`
                id,
                arte,
                estilo,
                descricao,
                data,
                horario,
                status,
                pagamento_sinal,
                valor_sinal,
                criado_em
            `)
            .eq('cliente_id', req.cliente.id)
            .order('data', { ascending: true })
            .order('horario', { ascending: true });

        if (error) {
            console.error('Erro ao consultar agenda do cliente:', error);

            return res.status(500).json({
                erro: 'Não foi possível carregar seus agendamentos.',
            });
        }

        return res.status(200).json({
            agendamentos: data || [],
        });
    } catch (error) {
        console.error('Erro inesperado ao consultar agenda:', error);

        return res.status(500).json({
            erro: 'Ocorreu um erro ao carregar sua agenda.',
        });
    }
});

router.get('/cliente/referencias', requireCliente, async (req, res) => {
    try {
        const { data: agendamentos, error: erroAgendamentos } = await supabase
            .from('agendamentos')
            .select('id, arte, estilo, data, horario, status')
            .eq('cliente_id', req.cliente.id);

        if (erroAgendamentos) {
            throw erroAgendamentos;
        }

        if (!agendamentos || agendamentos.length === 0) {
            return res.status(200).json({
                referencias: [],
            });
        }

        const idsAgendamentos = agendamentos.map((agendamento) => agendamento.id);

        const { data: imagens, error: erroImagens } = await supabase
            .from('agendamento_imagens')
            .select('id, agendamento_id, caminho, criado_em')
            .in('agendamento_id', idsAgendamentos)
            .order('criado_em', { ascending: false });

        if (erroImagens) {
            throw erroImagens;
        }

        if (!imagens || imagens.length === 0) {
            return res.status(200).json({
                referencias: [],
            });
        }

        const referencias = await Promise.all(
            imagens.map(async (imagem) => {
                const { data, error } = await supabase.storage
                    .from('agendamento-imagens')
                    .createSignedUrl(imagem.caminho, 3600);

                if (error) {
                    throw error;
                }

                const agendamento = agendamentos.find(
                    (item) => item.id === imagem.agendamento_id
                );

                return {
                    id: imagem.id,
                    agendamento_id: imagem.agendamento_id,
                    criado_em: imagem.criado_em,
                    url: data.signedUrl,
                    arte: agendamento?.arte ?? null,
                    estilo: agendamento?.estilo ?? null,
                    data: agendamento?.data ?? null,
                    horario: agendamento?.horario ?? null,
                    status: agendamento?.status ?? null,
                };
            })
        );

        return res.status(200).json({
            referencias,
        });
    } catch (error) {
        console.error('Erro ao consultar referências do cliente:', error);

        return res.status(500).json({
            erro: 'Não foi possível carregar suas referências.',
        });
    }
});

router.get('/admin/verify', requireAdmin, (req, res) => {
    return res.status(200).json({
        autorizado: true,
    });
});

router.get('/admin/clientes', requireAdmin, async (req, res) => {
    try {
        const { data, error } = await supabase
            .from('clientes')
            .select('*');

        if (error) {
            console.error('Erro ao consultar clientes:', error);

            return res.status(500).json({
                erro: 'Não foi possível consultar os clientes.',
            });
        }

        return res.status(200).json(data || []);
    } catch (error) {
        console.error('Erro inesperado ao consultar clientes:', error);

        return res.status(500).json({
            erro: 'Ocorreu um erro ao consultar os clientes.',
        });
    }
});

router.get('/admin/clientes/:id', requireAdmin, async (req, res) => {
    const { id } = req.params;

    if (!UUID_REGEX.test(id)) {
        return res.status(400).json({
            erro: 'Identificador do cliente inválido.',
        });
    }

    try {
        const { data: cliente, error: erroCliente } = await supabase
            .from('clientes')
            .select('*')
            .eq('id', id)
            .maybeSingle();

        if (erroCliente) {
            throw erroCliente;
        }

        if (!cliente) {
            return res.status(404).json({
                erro: 'Cliente não encontrado.',
            });
        }

        const { data: agendamentos, error: erroAgendamentos } = await supabase
            .from('agendamentos')
            .select('*')
            .eq('cliente_id', id)
            .order('data', { ascending: true })
            .order('horario', { ascending: true });

        if (erroAgendamentos) {
            throw erroAgendamentos;
        }

        return res.status(200).json({
            cliente,
            agendamentos: agendamentos || [],
        });
    } catch (error) {
        console.error('Erro ao consultar perfil administrativo do cliente:', error);

        return res.status(500).json({
            erro: 'Não foi possível carregar o perfil do cliente.',
        });
    }
});

router.post('/clientes', requireAdmin, async (req, res) => {
    const { nome, whatsapp } = req.body || {};

    if (
        typeof nome !== 'string' || !nome.trim() ||
        typeof whatsapp !== 'string' || !whatsapp.trim()
    ) {
        return res.status(400).json({
            erro: 'Nome e WhatsApp são obrigatórios.',
        });
    }

    const nomeLimpo = nome.trim();

    let whatsappLimpo;
    try {
        whatsappLimpo = normalizarWhatsapp(whatsapp);
    } catch (error) {
        return res.status(400).json({
            erro: error.message,
        });
    }

    try {
        const { data, error } = await supabase
            .from('clientes')
            .insert({
                nome: nomeLimpo,
                whatsapp: whatsappLimpo,
            })
            .select()
            .single();

        if (error) {
            console.error('Erro ao cadastrar cliente:', error);

            if (error.code === '23505') {
                return res.status(409).json({
                    erro: 'Este cliente já está cadastrado.',
                });
            }

            return res.status(500).json({
                erro: 'Não foi possível cadastrar o cliente.',
            });
        }

        return res.status(201).json(data);
    } catch (error) {
        console.error('Erro inesperado ao cadastrar cliente:', error);

        return res.status(500).json({
            erro: 'Ocorreu um erro ao cadastrar o cliente.',
        });
    }
});

router.delete('/clientes/:id', requireAdmin, async (req, res) => {
    const { id } = req.params;

    if (!UUID_REGEX.test(id)) {
        return res.status(400).json({
            erro: 'Identificador do cliente inválido.',
        });
    }

    try {
        const { data: cliente, error: erroBusca } = await supabase
            .from('clientes')
            .select('id')
            .eq('id', id)
            .maybeSingle();

        if (erroBusca) {
            console.error('Erro ao buscar cliente para exclusão:', erroBusca);
            return res.status(500).json({
                erro: 'Não foi possível verificar o cliente.',
            });
        }

        if (!cliente) {
            return res.status(404).json({
                erro: 'Cliente não encontrado.',
            });
        }

        const { error: erroDelete } = await supabase
            .from('clientes')
            .delete()
            .eq('id', id);

        if (erroDelete) {
            console.error('Erro ao excluir cliente:', erroDelete);

            if (erroDelete.code === '23503') {
                return res.status(409).json({
                    erro: 'Não é possível excluir este cliente porque existem agendamentos vinculados a ele.',
                });
            }

            return res.status(500).json({
                erro: 'Não foi possível excluir o cliente.',
            });
        }

        return res.status(200).json({
            mensagem: 'Cliente excluído com sucesso.',
            id,
        });
    } catch (error) {
        console.error('Erro inesperado ao excluir cliente:', error);
        return res.status(500).json({
            erro: 'Ocorreu um erro inesperado ao excluir o cliente.',
        });
    }
});

const BUCKET_TRABALHOS = 'portfolio-trabalhos';

router.get('/trabalhos', async (req, res) => {
    try {
        const { data, error } = await supabase
            .from('trabalhos_admin')
            .select('*')
            .order('ordem', { ascending: true })
            .order('criado_em', { ascending: false });

        if (error) {
            console.error('Erro ao consultar trabalhos do portfólio:', error);
            return res.status(500).json({
                erro: 'Não foi possível carregar os trabalhos do portfólio.',
            });
        }

        return res.status(200).json({
            trabalhos: data || [],
        });
    } catch (error) {
        console.error('Erro inesperado ao consultar trabalhos:', error);
        return res.status(500).json({
            erro: 'Ocorreu um erro ao carregar os trabalhos do portfólio.',
        });
    }
});

router.post(
    '/trabalhos',
    requireAdmin,
    upload.single('imagem'),
    upload.validarConteudo,
    async (req, res) => {
        const { titulo, categoria, ordem } = req.body || {};

        if (!textoValido(titulo, 120)) {
            return res.status(400).json({
                erro: 'A legenda/título é obrigatória e deve ter até 120 caracteres.',
            });
        }

        if (!textoValido(categoria, 60)) {
            return res.status(400).json({
                erro: 'A categoria é obrigatória e deve ter até 60 caracteres.',
            });
        }

        if (!req.file) {
            return res.status(400).json({
                erro: 'Selecione uma imagem para o trabalho.',
            });
        }

        const ordemNumero =
            ordem !== undefined && ordem !== null && ordem !== '' && Number.isFinite(Number(ordem))
                ? Math.trunc(Number(ordem))
                : 0;

        const extensao = (req.file.originalname?.split('.').pop() || 'webp').toLowerCase();
        const storagePath = `trabalhos/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${extensao}`;

        try {
            const { error: erroUpload } = await supabase.storage
                .from(BUCKET_TRABALHOS)
                .upload(storagePath, req.file.buffer, {
                    contentType: req.file.mimetype || 'application/octet-stream',
                    cacheControl: '3600',
                    upsert: false,
                });

            if (erroUpload) {
                console.error('Erro ao enviar imagem do trabalho ao Storage:', erroUpload);
                return res.status(500).json({
                    erro: 'Não foi possível enviar a imagem do trabalho.',
                });
            }

            const { data: urlData } = supabase.storage
                .from(BUCKET_TRABALHOS)
                .getPublicUrl(storagePath);

            const { data: criado, error: erroInsert } = await supabase
                .from('trabalhos_admin')
                .insert({
                    titulo: titulo.trim(),
                    categoria: categoria.trim(),
                    imagem_url: urlData.publicUrl,
                    storage_path: storagePath,
                    ordem: ordemNumero,
                })
                .select()
                .single();

            if (erroInsert) {
                console.error('Erro ao inserir trabalho em trabalhos_admin:', erroInsert);
                await supabase.storage.from(BUCKET_TRABALHOS).remove([storagePath]);
                return res.status(500).json({
                    erro: 'Não foi possível salvar o trabalho no portfólio.',
                });
            }

            return res.status(201).json({
                mensagem: 'Trabalho adicionado com sucesso.',
                trabalho: criado,
            });
        } catch (error) {
            console.error('Erro inesperado ao criar trabalho:', error);
            return res.status(500).json({
                erro: 'Ocorreu um erro inesperado ao adicionar o trabalho.',
            });
        }
    }
);

router.patch(
    '/trabalhos/:id',
    requireAdmin,
    upload.single('imagem'),
    upload.validarConteudo,
    async (req, res) => {
        const { id } = req.params;
        const { titulo, categoria } = req.body || {};

        if (!UUID_REGEX.test(id)) {
            return res.status(400).json({
                erro: 'ID do trabalho inválido.',
            });
        }

        if (!textoValido(titulo, 120)) {
            return res.status(400).json({
                erro: 'A legenda/título é obrigatória e deve ter até 120 caracteres.',
            });
        }

        if (!textoValido(categoria, 60)) {
            return res.status(400).json({
                erro: 'A categoria é obrigatória e deve ter até 60 caracteres.',
            });
        }

        try {
            const { data: atual, error: erroBusca } = await supabase
                .from('trabalhos_admin')
                .select('*')
                .eq('id', id)
                .maybeSingle();

            if (erroBusca) {
                throw erroBusca;
            }

            if (!atual) {
                return res.status(404).json({
                    erro: 'Trabalho não encontrado.',
                });
            }

            let imagemUrl = atual.imagem_url;
            let novoStoragePath = atual.storage_path;
            const pathAntigo = atual.storage_path;

            if (req.file) {
                const extensao = (req.file.originalname?.split('.').pop() || 'webp').toLowerCase();
                novoStoragePath = `trabalhos/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${extensao}`;

                const { error: erroUpload } = await supabase.storage
                    .from(BUCKET_TRABALHOS)
                    .upload(novoStoragePath, req.file.buffer, {
                        contentType: req.file.mimetype || 'application/octet-stream',
                        cacheControl: '3600',
                        upsert: false,
                    });

                if (erroUpload) {
                    console.error('Erro ao enviar nova foto do trabalho:', erroUpload);
                    return res.status(500).json({
                        erro: 'Não foi possível enviar a nova foto.',
                    });
                }

                const { data: urlData } = supabase.storage
                    .from(BUCKET_TRABALHOS)
                    .getPublicUrl(novoStoragePath);

                imagemUrl = urlData.publicUrl;
            }

            const { data: atualizado, error: erroUpdate } = await supabase
                .from('trabalhos_admin')
                .update({
                    titulo: titulo.trim(),
                    categoria: categoria.trim(),
                    imagem_url: imagemUrl,
                    storage_path: novoStoragePath,
                    atualizado_em: new Date().toISOString(),
                })
                .eq('id', id)
                .select()
                .single();

            if (erroUpdate) {
                throw erroUpdate;
            }

            if (req.file && pathAntigo && pathAntigo !== novoStoragePath) {
                await supabase.storage.from(BUCKET_TRABALHOS).remove([pathAntigo]);
            }

            return res.status(200).json({
                mensagem: 'Trabalho atualizado com sucesso.',
                trabalho: atualizado,
            });
        } catch (error) {
            console.error('Erro ao editar trabalho:', error);
            return res.status(500).json({
                erro: 'Não foi possível atualizar o trabalho.',
            });
        }
    }
);

router.delete('/trabalhos/:id', requireAdmin, async (req, res) => {
    const { id } = req.params;

    if (!UUID_REGEX.test(id)) {
        return res.status(400).json({
            erro: 'ID do trabalho inválido.',
        });
    }

    try {
        const { data: trabalho, error: erroBusca } = await supabase
            .from('trabalhos_admin')
            .select('id, storage_path')
            .eq('id', id)
            .maybeSingle();

        if (erroBusca) {
            throw erroBusca;
        }

        if (!trabalho) {
            return res.status(404).json({
                erro: 'Trabalho não encontrado.',
            });
        }

        const { error: erroDelete } = await supabase
            .from('trabalhos_admin')
            .delete()
            .eq('id', id);

        if (erroDelete) {
            throw erroDelete;
        }

        if (trabalho.storage_path) {
            const { error: erroStorage } = await supabase.storage
                .from(BUCKET_TRABALHOS)
                .remove([trabalho.storage_path]);

            if (erroStorage) {
                console.error('Trabalho excluído, mas falhou ao remover imagem do Storage:', erroStorage);
            }
        }

        return res.status(200).json({
            mensagem: 'Trabalho excluído com sucesso.',
            id,
        });
    } catch (error) {
        console.error('Erro ao excluir trabalho:', error);
        return res.status(500).json({
            erro: 'Não foi possível excluir o trabalho.',
        });
    }
});

router.delete('/trabalhos/sessao/:categoria', requireAdmin, async (req, res) => {
    const categoriaLimpa = decodeURIComponent(req.params.categoria || '').trim();

    if (!textoValido(categoriaLimpa, 60) || categoriaLimpa === 'Todos') {
        return res.status(400).json({
            erro: 'Categoria inválida para exclusão.',
        });
    }

    try {
        const { data: itens, error: erroBusca } = await supabase
            .from('trabalhos_admin')
            .select('id, storage_path')
            .eq('categoria', categoriaLimpa);

        if (erroBusca) {
            throw erroBusca;
        }

        if (!itens || itens.length === 0) {
            return res.status(404).json({
                erro: 'Nenhum trabalho encontrado nessa categoria.',
            });
        }

        const { error: erroDelete } = await supabase
            .from('trabalhos_admin')
            .delete()
            .eq('categoria', categoriaLimpa);

        if (erroDelete) {
            throw erroDelete;
        }

        const caminhos = [
            ...new Set(
                itens
                    .map((item) => item.storage_path)
                    .filter((caminho) => typeof caminho === 'string' && caminho.trim())
            ),
        ];

        if (caminhos.length > 0) {
            const { error: erroStorage } = await supabase.storage
                .from(BUCKET_TRABALHOS)
                .remove(caminhos);

            if (erroStorage) {
                console.error('Sessão excluída, mas falhou ao remover arquivos do Storage:', erroStorage);
            }
        }

        return res.status(200).json({
            mensagem: `Sessão "${categoriaLimpa}" removida com sucesso.`,
            removidos: itens.length,
        });
    } catch (error) {
        console.error('Erro ao excluir sessão de trabalhos:', error);
        return res.status(500).json({
            erro: 'Não foi possível excluir a sessão.',
        });
    }
});

router.get('/agendamentos/datas-ocupadas', async (req, res) => {
    try {
        const { data, error } = await supabase
            .from('agendamentos')
            .select('data')
            .in('status', STATUS_ATIVOS);

        if (error) {
            console.error('Erro ao consultar datas ocupadas:', error);

            return res.status(500).json({
                erro: 'Não foi possível consultar a disponibilidade do calendário.',
            });
        }

        const datas = [...new Set(
            (data || [])
                .map((agendamento) => agendamento.data)
                .filter((item) => typeof item === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(item))
        )];

        return res.status(200).json({ datas });
    } catch (error) {
        console.error('Erro inesperado ao consultar datas ocupadas:', error);

        return res.status(500).json({
            erro: 'Ocorreu um erro ao consultar a disponibilidade do calendário.',
        });
    }
});

router.get('/agendamentos', requireAdmin, async (req, res) => {
    try {
        const { data, error } = await supabase
            .from('agendamentos')
            .select('*, clientes(id, nome, whatsapp)')
            .order('data', { ascending: true });

        if (error) {
            console.error('Erro ao consultar agendamentos:', error);

            return res.status(500).json({
                erro: 'Não foi possível consultar os agendamentos.',
            });
        }

        return res.status(200).json(data || []);
    } catch (error) {
        console.error('Erro inesperado ao consultar agendamentos:', error);

        return res.status(500).json({
            erro: 'Ocorreu um erro ao consultar os agendamentos.',
        });
    }
});

router.get('/clientes/:id/referencias', requireAdmin, async (req, res) => {
    const { id } = req.params;

    if (!UUID_REGEX.test(id)) {
        return res.status(400).json({
            erro: 'Identificador do cliente inválido.',
        });
    }

    try {
        const { data: agendamentos, error: erroAgendamentos } = await supabase
            .from('agendamentos')
            .select('id, arte, data, horario')
            .eq('cliente_id', id);

        if (erroAgendamentos) {
            throw erroAgendamentos;
        }

        if (!agendamentos || agendamentos.length === 0) {
            return res.status(200).json([]);
        }

        const idsAgendamentos = agendamentos.map((agendamento) => agendamento.id);

        const { data: imagens, error: erroImagens } = await supabase
            .from('agendamento_imagens')
            .select('id, agendamento_id, caminho, criado_em')
            .in('agendamento_id', idsAgendamentos);

        if (erroImagens) {
            throw erroImagens;
        }

        const imagensComUrl = await Promise.all(
            (imagens || []).map(async (imagem) => {
                const { data, error } = await supabase.storage
                    .from('agendamento-imagens')
                    .createSignedUrl(imagem.caminho, 3600);

                if (error) {
                    throw error;
                }

                const agendamento = agendamentos.find(
                    (item) => item.id === imagem.agendamento_id
                );

                return {
                    id: imagem.id,
                    agendamento_id: imagem.agendamento_id,
                    caminho: imagem.caminho,
                    criado_em: imagem.criado_em,
                    url: data.signedUrl,
                    arte: agendamento?.arte ?? null,
                };
            })
        );

        return res.status(200).json(imagensComUrl);
    } catch (error) {
        console.error('Erro ao consultar referências do cliente:', error);

        return res.status(500).json({
            erro: 'Não foi possível carregar as imagens de referência.',
        });
    }
});

router.delete('/agendamentos/:id', requireAdmin, async (req, res) => {
    const id = Number(req.params.id);

    if (!Number.isSafeInteger(id) || id <= 0) {
        return res.status(400).json({
            erro: 'ID do agendamento inválido.',
        });
    }

    try {
        const { data: agendamento, error: erroAgendamento } = await supabase
            .from('agendamentos')
            .select('id')
            .eq('id', id)
            .maybeSingle();

        if (erroAgendamento) {
            throw erroAgendamento;
        }

        if (!agendamento) {
            return res.status(404).json({
                erro: 'Agendamento não encontrado.',
            });
        }

        const { data: imagens, error: erroImagens } = await supabase
            .from('agendamento_imagens')
            .select('caminho')
            .eq('agendamento_id', id);

        if (erroImagens) {
            throw erroImagens;
        }

        const caminhos = [...new Set(
            (imagens || [])
                .map((imagem) => imagem.caminho)
                .filter((caminho) => typeof caminho === 'string' && caminho.trim())
        )];

        const { data: removido, error: erroExclusao } = await supabase.rpc(
            'excluir_agendamento_admin',
            { p_id: id }
        );

        if (erroExclusao) {
            throw erroExclusao;
        }

        if (!removido) {
            return res.status(404).json({
                erro: 'O agendamento não foi encontrado para exclusão.',
            });
        }

        let aviso = null;

        if (caminhos.length > 0) {
            const { error: erroStorage } = await supabase.storage
                .from('agendamento-imagens')
                .remove(caminhos);

            if (erroStorage) {
                console.error('Agendamento excluído, mas houve falha ao remover imagens do Storage:', erroStorage);
                aviso = 'O agendamento foi excluído, mas não foi possível remover todos os arquivos de imagem.';
            }
        }

        return res.status(200).json({
            mensagem: aviso
                ? 'Agendamento e dados relacionados excluídos.'
                : 'Agendamento, histórico e imagens vinculadas excluídos com sucesso.',
            aviso,
            id,
        });
    } catch (error) {
        console.error('Erro ao excluir agendamento:', error);

        return res.status(500).json({
            erro: 'Não foi possível excluir o agendamento.',
        });
    }
});

router.patch('/agendamentos/:id/pagamento-sinal', requireAdmin, async (req, res) => {
    const id = Number(req.params.id);
    const { pagamento_sinal } = req.body || {};

    if (!Number.isSafeInteger(id) || id <= 0) {
        return res.status(400).json({
            erro: 'ID do agendamento inválido.',
        });
    }

    if (typeof pagamento_sinal !== 'boolean') {
        return res.status(400).json({
            erro: 'O pagamento do sinal deve ser informado como Sim ou Não.',
        });
    }

    try {
        const { data: agendamento, error } = await supabase
            .from('agendamentos')
            .update({
                pagamento_sinal,
                status: pagamento_sinal ? 'sinal_pago' : 'aguardando_sinal',
            })
            .eq('id', id)
            .select('*, clientes(id, nome, whatsapp)')
            .maybeSingle();

        if (error) {
            console.error('Erro ao atualizar pagamento do sinal:', error);

            return res.status(500).json({
                erro: 'Não foi possível atualizar o pagamento do sinal.',
            });
        }

        if (!agendamento) {
            return res.status(404).json({
                erro: 'Agendamento não encontrado.',
            });
        }

        return res.status(200).json({
            mensagem: 'Pagamento do sinal atualizado com sucesso.',
            agendamento,
        });
    } catch (error) {
        console.error('Erro inesperado ao atualizar pagamento do sinal:', error);

        return res.status(500).json({
            erro: 'Ocorreu um erro inesperado ao atualizar o pagamento do sinal.',
        });
    }
});

router.patch('/agendamentos/:id', requireAdmin, async (req, res) => {
    const id = Number(req.params.id);

    if (!Number.isSafeInteger(id) || id <= 0) {
        return res.status(400).json({
            erro: 'ID do agendamento inválido.',
        });
    }

    const {
        nome,
        whatsapp,
        arte,
        estilo,
        descricao,
        data,
        horario,
        status,
        pagamento_sinal,
        valor_sinal,
    } = req.body || {};

    const valorInvalido =
        valor_sinal !== null &&
        valor_sinal !== undefined &&
        (
            valor_sinal === '' ||
            !Number.isFinite(Number(valor_sinal)) ||
            Number(valor_sinal) < 0
        );

    if (
        typeof nome !== 'string' || !nome.trim() ||
        typeof arte !== 'string' || !arte.trim() ||
        typeof estilo !== 'string' || !estilo.trim() ||
        typeof data !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(data) ||
        !horarioValido(horario) ||
        !STATUS_PERMITIDOS.includes(status) ||
        typeof pagamento_sinal !== 'boolean' ||
        valorInvalido
    ) {
        return res.status(400).json({
            erro: 'Dados inválidos. Confira os campos e tente novamente.',
        });
    }

    let whatsappLimpo;
    try {
        whatsappLimpo = normalizarWhatsapp(whatsapp);
    } catch (error) {
        return res.status(400).json({
            erro: error.message,
        });
    }

    try {
        const { data: atualizado, error } = await supabase.rpc(
            'editar_agendamento_admin',
            {
                p_id: id,
                p_nome: nome.trim(),
                p_whatsapp: whatsappLimpo,
                p_arte: arte.trim(),
                p_estilo: estilo.trim(),
                p_descricao: descricao ?? null,
                p_data: data,
                p_horario: horario,
                p_status: status,
                p_pagamento_sinal: pagamento_sinal,
                p_valor_sinal:
                    valor_sinal === '' || valor_sinal == null
                        ? null
                        : Number(valor_sinal),
            }
        );

        if (error) {
            console.error('Erro ao editar agendamento:', error);

            if (error.code === '23505') {
                return res.status(409).json({
                    erro: 'Já existe outro agendamento ativo para essa data.',
                });
            }

            if (error.message?.includes('Agendamento não encontrado')) {
                return res.status(404).json({
                    erro: 'Agendamento não encontrado.',
                });
            }

            if (
                error.message?.includes('Dados inválidos') ||
                error.message?.includes('ID do agendamento inválido')
            ) {
                return res.status(400).json({
                    erro: 'Dados inválidos. Confira os campos e tente novamente.',
                });
            }

            return res.status(500).json({
                erro: 'Não foi possível atualizar o agendamento.',
            });
        }

        const { data: completo, error: erroConsulta } = await supabase
            .from('agendamentos')
            .select('*, clientes(id, nome, whatsapp)')
            .eq('id', id)
            .single();

        if (erroConsulta) {
            console.error(
                'Agendamento atualizado, mas não foi possível recarregar os dados:',
                erroConsulta
            );

            return res.status(200).json({
                mensagem: 'Agendamento atualizado, mas não foi possível recarregar todos os dados.',
                agendamento: atualizado,
            });
        }

        return res.status(200).json({
            mensagem: 'Agendamento atualizado com sucesso.',
            agendamento: completo,
        });
    } catch (error) {
        console.error('Erro inesperado ao editar agendamento:', error);

        return res.status(500).json({
            erro: 'Ocorreu um erro inesperado ao editar o agendamento.',
        });
    }
});

router.post('/agendamentos', upload.array('imagens', 5), upload.validarConteudo, async (req, res) => {
    const {
        nome,
        whatsapp,
        trabalho,
        estilo,
        descricao,
        data,
        horario,
    } = req.body || {};

    if (!textoValido(nome, 50)) {
        return res.status(400).json({
            erro: 'O nome é obrigatório e deve ter até 50 caracteres.',
        });
    }

    if (typeof whatsapp !== 'string' || !whatsapp.trim()) {
        return res.status(400).json({
            erro: 'O WhatsApp é obrigatório.',
        });
    }

    if (!textoValido(trabalho, 1000)) {
        return res.status(400).json({
            erro: 'O trabalho é obrigatório e deve ter até 1.000 caracteres.',
        });
    }

    if (!textoValido(estilo, 50)) {
        return res.status(400).json({
            erro: 'O estilo é obrigatório e deve ter até 50 caracteres.',
        });
    }

    if (
        descricao !== undefined &&
        descricao !== null &&
        typeof descricao !== 'string'
    ) {
        return res.status(400).json({
            erro: 'A descrição deve ser um texto válido.',
        });
    }

    if (typeof descricao === 'string' && descricao.trim().length > 1000) {
        return res.status(400).json({
            erro: 'A descrição deve ter até 1.000 caracteres.',
        });
    }

    const descricaoLimpa =
        typeof descricao === 'string' && descricao.trim()
            ? descricao.trim()
            : null;

    if (!dataValida(data)) {
        return res.status(400).json({
            erro: 'A data informada é inválida.',
        });
    }

    if (!horarioValido(horario)) {
        return res.status(400).json({
            erro: 'O horário informado não é permitido.',
        });
    }

    if (!agendamentoNoFuturo(data, horario)) {
        return res.status(400).json({
            erro: 'O agendamento deve ser realizado para uma data e horário futuros.',
        });
    }

    const nomeLimpo = nome.trim();

    let whatsappLimpo;
    try {
        whatsappLimpo = normalizarWhatsapp(whatsapp);
    } catch (error) {
        return res.status(400).json({
            erro: error.message,
        });
    }

    try {
        const { data: agendamentoExistente, error: erroDisponibilidade } = await supabase
            .from('agendamentos')
            .select('id')
            .eq('data', data)
            .in('status', STATUS_ATIVOS)
            .maybeSingle();

        if (erroDisponibilidade) {
            console.error('Erro ao verificar a disponibilidade da data:', erroDisponibilidade);

            return res.status(500).json({
                erro: 'Não foi possível verificar a disponibilidade da data.',
            });
        }

        if (agendamentoExistente) {
            return res.status(409).json({
                erro: 'Já existe um agendamento ativo para essa data.',
            });
        }

        let clienteId = null;

        const authorization = req.headers.authorization;

        if (authorization) {
            if (!authorization.startsWith('Bearer ')) {
                return res.status(401).json({
                    erro: 'Formato de autenticação inválido.',
                });
            }

            const token = authorization.slice(7).trim();

            const {
                data: { user },
                error: erroAuth,
            } = await supabase.auth.getUser(token);

            if (erroAuth || !user) {
                return res.status(401).json({
                    erro: 'Sessão inválida ou expirada.',
                });
            }

            const {
                data: cliente,
                error: erroCliente,
            } = await supabase
                .from('clientes')
                .select('id')
                .eq('auth_user_id', user.id)
                .maybeSingle();

            if (erroCliente) {
                console.error('Erro ao consultar perfil do cliente:', erroCliente);

                return res.status(500).json({
                    erro: 'Não foi possível identificar seu perfil.',
                });
            }

            if (!cliente) {
                return res.status(404).json({
                    erro: 'Perfil de cliente não encontrado.',
                });
            }

            const { error: erroAtualizacaoWhatsapp } = await supabase
                .from('clientes')
                .update({ whatsapp: whatsappLimpo })
                .eq('id', cliente.id);

            if (erroAtualizacaoWhatsapp) {
                console.error(
                    'Erro ao atualizar WhatsApp do perfil do cliente:',
                    erroAtualizacaoWhatsapp
                );

                return res.status(500).json({
                    erro: 'Não foi possível atualizar o WhatsApp do seu perfil.',
                });
            }

            clienteId = cliente.id;
        }

        const agendamento = await criarAgendamento({
            nome: nomeLimpo,
            whatsapp: whatsappLimpo,
            trabalho: trabalho.trim(),
            estilo: estilo.trim(),
            descricao: descricaoLimpa,
            data,
            horario,
            arquivos: req.files || [],
            clienteId,
        });

        return res.status(201).json({
            mensagem: 'Agendamento criado com sucesso.',
            agendamento,
        });
    } catch (error) {
        console.error(
            error.contexto || 'Erro inesperado ao criar agendamento:',
            error.originalError || error
        );

        return res.status(error.statusCode || 500).json({
            erro: error.statusCode
                ? error.message
                : 'Ocorreu um erro interno ao criar o agendamento.',
        });
    }
});

router.post('/ia/analise', requireAdmin, async (req, res) => {
    const { pergunta, clienteId = null, temImagemAnexada = false } = req.body || {};

    try {
        const resultado = await iaAdministrativa({
            pergunta,
            clienteId,
            temImagemAnexada: Boolean(temImagemAnexada),
        });
        return res.status(200).json(resultado);
    } catch (error) {
        console.error(
            error.contexto || 'Erro na rota POST /ia/analise:',
            error.originalError || error
        );

        return res.status(error.statusCode || 500).json({
            erro: error.statusCode
                ? error.message
                : 'Não foi possível processar a análise no momento.',
        });
    }
});

router.post('/cliente/ia', requireCliente, async (req, res, next) => {
    try {
        const { pergunta, modo } = req.body || {};

        const resultado = await responderIaCliente({
            pergunta,
            modo,
            cliente: req.cliente,
        });

        return res.status(200).json(resultado);
    } catch (error) {
        if (error?.contexto) {
            console.error(error.contexto, error.originalError || error.message);
        }

        if (error?.statusCode) {
            return res.status(error.statusCode).json({
                erro: error.message,
            });
        }

        return next(error);
    }
});

module.exports = router;