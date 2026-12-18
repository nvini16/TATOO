import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Sparkles,
  CalendarClock,
  Palette,
  Lightbulb,
  Send,
  ArrowUpRight,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import AvisoPrivacidadeCurto from '../AvisoPrivacidadeCurto';
import BonecoNeve from '../temas/natal/BonecoNeve';

const API_URL = import.meta.env.VITE_API_URL || '';

const MODOS_ASSISTENTE = [
  {
    id: 'livre',
    rotulo: 'Geral',
    Icone: Sparkles,
    sugestoes: [
      'Como estão meus próximos agendamentos e sinais?',
      'Quais cuidados básicos antes e depois da sessão?',
      'Quero estruturar uma ideia nova de tatuagem',
    ],
  },
  {
    id: 'agendamentos',
    rotulo: 'Agendamentos & Sinal',
    Icone: CalendarClock,
    sugestoes: [
      'Qual o status atual do meu agendamento e do sinal?',
      'Quais são as datas e horários das minhas sessões?',
      'O que significa cada status do meu atendimento?',
    ],
  },
  {
    id: 'estilos_cuidados',
    rotulo: 'Estilos & Cuidados',
    Icone: Palette,
    sugestoes: [
      'Como funcionam projetos autorais e blackwork no estúdio?',
      'Quais cuidados principais no pós-tatuagem?',
      'Como me preparar no dia da sessão?',
    ],
  },
  {
    id: 'ideia_tattoo',
    rotulo: 'Ideia de Tattoo',
    Icone: Lightbulb,
    sugestoes: [
      'Me ajude a descrever uma ideia para agendar',
      'Como escolher o melhor local e tamanho para o desenho?',
      'Que detalhes ajudam na hora de enviar referências?',
    ],
  },
];

async function obterTokenSessao() {
  const {
    data: { session },
    error,
  } = await supabase.auth.getSession();

  if (error) return null;
  if (session?.access_token) return session.access_token;

  const { data: refreshed } = await supabase.auth.refreshSession();
  return refreshed?.session?.access_token || null;
}

function responderModoPublicoSemSessao(pergunta, modo) {
  const texto = pergunta.toLowerCase();

  if (
    modo === 'agendamentos' ||
    texto.includes('sinal') ||
    texto.includes('agendamento') ||
    texto.includes('minha sessão') ||
    texto.includes('meu horário')
  ) {
    return (
      'Para consultar seus agendamentos pessoais, horários e status de sinal, ' +
      'entre na sua conta pelo **Meu estúdio** (`MarsaliUser`). ' +
      'Se ainda não agendou, você pode solicitar um horário diretamente na página de **Agendamento**.'
    );
  }

  if (
    modo === 'ideia_tattoo' ||
    texto.includes('ideia') ||
    texto.includes('desenho') ||
    texto.includes('local') ||
    texto.includes('tamanho')
  ) {
    return (
      'Para montar uma descrição bem clara da sua ideia antes de agendar, vale reunir:\n' +
      '• **Tema / conceito:** o que representa para você e elementos principais\n' +
      '• **Estilo:** blackwork, projeto autoral, traços finos ou composição específica\n' +
      '• **Local e tamanho aproximado:** região do corpo e medida em cm\n' +
      '• **Referências:** imagens que mostrem direção estética (sem precisar copiar literalmente)'
    );
  }

  return (
    'O estúdio **Marsali Tattoo** trabalha com projetos autorais, blackwork e atendimento personalizado. ' +
    'Para cuidados específicos com a pele ou cicatrização, siga sempre as orientações da tatuadora após a sessão e procure orientação médica em caso de sinais incomuns.\n\n' +
    'Se quiser consultar seus próprios horários e sinais, faça login na sua conta ou abra a página de **Agendamento** para solicitar uma sessão.'
  );
}

function IaClienteAssistente({
  modoLayout = 'completo',
  nomeCliente = '',
  onAbrirAbaCompleta = null,
}) {
  const [modoAtivo, setModoAtivo] = useState('livre');
  const [pergunta, setPergunta] = useState('');
  const [mensagens, setMensagens] = useState(() => [
    {
      id: 'boas-vindas',
      autor: 'assistente',
      texto: nomeCliente
        ? `Olá, ${nomeCliente}! Posso tirar dúvidas sobre seus agendamentos e sinais, falar sobre estilos e cuidados ou ajudar a descrever uma ideia de tatuagem.`
        : 'Olá! Posso ajudar com orientações sobre estilos e cuidados, estruturação de ideias de tatuagem ou dúvidas sobre agendamentos.',
    },
  ]);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState('');
  const [semSessao, setSemSessao] = useState(false);

  const listaRef = useRef(null);
  const contadorIdUsuario = useRef(0);

  const configuracaoModo =
    MODOS_ASSISTENTE.find((item) => item.id === modoAtivo) || MODOS_ASSISTENTE[0];

  useEffect(() => {
    if (listaRef.current) {
      listaRef.current.scrollTop = listaRef.current.scrollHeight;
    }
  }, [mensagens, enviando]);

  async function enviarMensagem(textoCustomizado = null) {
    const conteudo = (
      typeof textoCustomizado === 'string' ? textoCustomizado : pergunta
    ).trim();

    if (!conteudo || enviando) return;

    setErro('');
    setEnviando(true);

    const msgUsuario = {
      id: `u-${++contadorIdUsuario.current}`,
      autor: 'cliente',
      texto: conteudo,
    };

    setMensagens((atual) => [...atual, msgUsuario]);
    if (typeof textoCustomizado !== 'string') {
      setPergunta('');
    }

    try {
      const token = await obterTokenSessao();

      if (!token && modoLayout === 'widget') {
        setSemSessao(true);
        const respostaPublica = responderModoPublicoSemSessao(conteudo, modoAtivo);
        setMensagens((atual) => [
          ...atual,
          {
            id: `a-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            autor: 'assistente',
            texto: respostaPublica,
          },
        ]);
        return;
      }

      if (!token) {
        throw new Error('Sua sessão expirou. Entre novamente para usar a assistente.');
      }

      setSemSessao(false);

      const resposta = await fetch(`${API_URL}/api/cliente/ia`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          pergunta: conteudo,
          modo: modoAtivo,
        }),
      });

      const dados = await resposta.json().catch(() => ({}));

      if (!resposta.ok) {
        throw new Error(
          dados.erro || 'Não foi possível obter resposta da assistente no momento.'
        );
      }

      setMensagens((atual) => [
        ...atual,
        {
          id: `a-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          autor: 'assistente',
          texto: dados.resposta || 'Não recebi uma resposta agora.',
        },
      ]);
    } catch (err) {
      setErro(err.message || 'Erro ao falar com a assistente.');
    } finally {
      setEnviando(false);
    }
  }

  function handleSubmit(evento) {
    evento.preventDefault();
    void enviarMensagem();
  }

  return (
    <BonecoNeve
              bloco
              bonecos={[
                {
                  id: 'principal',
                  width: '46px',
                  height: '50px',
                  posicao: 'direita',
                  offsetX: '-18px',
                  offsetY: '1px',
                  rotate: -5,
                },
                {
                  id: 'companheiro',
                  width: '34px',
                  height: '38px',
                  posicao: '20%',
                  offsetY: '2px',
                  flip: true,
                  rotate: 4,
                },
                {
                  id: 'companheiro2',
                  width: '30px',
                  height: '34px',
                  posicao: 'esquerda',
                  offsetX: '-10px',
                  offsetY: '2px',
                  flip: true,
                  rotate: 10,
                }
              ]}
            >
    <div className={`ia-cliente-painel is-${modoLayout}`}>
      <div className="ia-cliente-topo">
        <div>
          <span className="ia-cliente-badge">ASSISTENTE MARSALI</span>
          <h3>
            {modoLayout === 'completo'
              ? 'Sua assistente no estúdio'
              : 'Chat rápido do estúdio'}
          </h3>
        </div>

        {modoLayout === 'widget' && typeof onAbrirAbaCompleta === 'function' && (
          <button
            type="button"
            className="ia-cliente-expandir-btn"
            onClick={onAbrirAbaCompleta}
            title="Abrir assistente completa no seu painel"
          >
            <span>Completa</span>
            <ArrowUpRight size={15} aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="ia-cliente-modos" role="tablist" aria-label="Temas da assistente">
        {MODOS_ASSISTENTE.map(({ id, rotulo, Icone }) => {
          const ativo = modoAtivo === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={ativo}
              className={`ia-cliente-modo-chip ${ativo ? 'is-ativo' : ''}`}
              onClick={() => setModoAtivo(id)}
            >
              <Icone size={14} aria-hidden="true" />
              <span>{rotulo}</span>
            </button>
          );
        })}
      </div>

      <div className="ia-cliente-sugestoes" aria-label="Perguntas sugeridas">
        {configuracaoModo.sugestoes.map((sugestao) => (
          <button
            key={sugestao}
            type="button"
            className="ia-cliente-sugestao-btn"
            onClick={() => void enviarMensagem(sugestao)}
            disabled={enviando}
          >
            {sugestao}
          </button>
        ))}
      </div>

      <div
        ref={listaRef}
        className="ia-cliente-mensagens"
        role="log"
        aria-live="polite"
      >
        {mensagens.map((msg) => (
          <div
            key={msg.id}
            className={`ia-cliente-msg is-${msg.autor}`}
          >
            <p>{msg.texto}</p>
          </div>
        ))}

        {enviando && (
          <div className="ia-cliente-msg is-assistente is-digitando" role="status">
            <p>Pensando na resposta...</p>
          </div>
        )}
      </div>

      {semSessao && modoLayout === 'widget' && (
        <div className="ia-cliente-aviso-sessao">
          <span>Quer consultar seus agendamentos e sinais?</span>
          <div className="ia-cliente-aviso-links">
            <Link to="/LoginCliente">Entrar na conta</Link>
            <Link to="/Agendamento">Agendar horário</Link>
          </div>
        </div>
      )}

      {erro && (
        <p className="ia-cliente-erro" role="alert">
          {erro}
        </p>
      )}

      <form className="ia-cliente-form" onSubmit={handleSubmit}>
        <input
          type="text"
          value={pergunta}
          onChange={(e) => setPergunta(e.target.value)}
          placeholder="Pergunte sobre agendamentos, sinais, estilos ou sua ideia..."
          maxLength={1000}
          disabled={enviando}
          aria-label="Mensagem para a assistente"
        />
        <button
          type="submit"
          disabled={enviando || !pergunta.trim()}
          aria-label="Enviar mensagem"
        >
          <Send size={16} aria-hidden="true" />
        </button>
      </form>

      <AvisoPrivacidadeCurto texto="Assistente com IA: respostas orientativas, sem alterar agendamentos ou sinais. Consulte a" />
    </div>
    </BonecoNeve>
  );
}

export default IaClienteAssistente;