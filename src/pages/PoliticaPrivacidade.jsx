import { Link } from 'react-router-dom';
import { ShieldCheck, ArrowLeft } from 'lucide-react';
import Header from '../components/Header';
import Footer from '../components/Footer';
import '../styles/politicaPrivacidade.css';

const SECOES_POLITICA = [
  {
    numero: '01',
    titulo: 'Quais dados coletamos',
    introducao:
      'Dependendo de como você utiliza o site, a área do cliente e os serviços do estúdio, podemos tratar:',
    itens: [
      {
        destaque: 'Dados de cadastro e conta:',
        texto:
          'nome, número de WhatsApp e credenciais de autenticação (e-mail/senha ou provedor autenticado via Supabase Auth), além do vínculo de perfil na área do cliente.',
      },
      {
        destaque: 'Dados de agendamento:',
        texto:
          'projeto ou arte desejada, estilo, descrição da ideia, data, horário, status do atendimento, informações de pagamento/sinal e histórico operacional de alterações de status.',
      },
      {
        destaque: 'Imagens de referência:',
        texto:
          'arquivos de imagem enviados por você nas solicitações de agendamento e exibidos na sua coleção de referências.',
      },
      {
        destaque: 'Interações com a assistente virtual (IA):',
        texto:
          'mensagens enviadas no chat para tirar dúvidas sobre seus agendamentos e sinais, consultar orientações gerais sobre estilos e cuidados ou organizar ideias de tatuagem.',
      },
    ],
  },
  {
    numero: '02',
    titulo: 'Como utilizamos os seus dados',
    introducao: 'Tratamos os seus dados pessoais estritamente para:',
    itens: [
      {
        destaque: 'Gerenciar agendamentos e sinais:',
        texto:
          'registrar solicitações de sessão, informar datas, horários e status do atendimento e do sinal, além de manter o histórico do agendamento.',
      },
      {
        destaque: 'Disponibilizar a área do cliente:',
        texto:
          'permitir que você visualize seus dados cadastrais, atualize informações permitidas (como nome e WhatsApp), acompanhe sua agenda e consulte suas referências enviadas.',
      },
      {
        destaque: 'Oferecer suporte pela assistente virtual:',
        texto:
          'responder às suas perguntas com base nas informações vinculadas à sua conta (quando autenticado) ou fornecer orientações gerais sobre estilos, cuidados e estruturação de ideias (em modo público).',
      },
      {
        destaque: 'Segurança e prevenção a abusos:',
        texto:
          'autenticar sessões, proteger rotas restritas, prevenir fraudes e preservar a integridade do sistema.',
      },
    ],
  },
  {
    numero: '03',
    titulo: 'Uso de Inteligência Artificial e minimização de dados',
    itens: [
      {
        destaque: 'Isolamento por conta:',
        texto:
          'quando você está autenticado, a assistente consulta apenas os dados vinculados à sua própria conta, sem acessar informações de outros clientes nem métricas administrativas internas.',
      },
      {
        destaque: 'Envio mínimo necessário:',
        texto:
          'ao processar uma pergunta no serviço de IA, enviamos apenas o contexto estritamente necessário para responder à sua solicitação, evitando expor identificadores internos desnecessários.',
      },
      {
        destaque: 'Caráter orientativo:',
        texto:
          'a assistente virtual não executa alterações diretas no banco de dados (como confirmar sinal, cancelar ou remarcar sessões sem o fluxo próprio) e não substitui avaliação médica ou profissional de saúde.',
      },
    ],
  },
  {
    numero: '04',
    titulo: 'Armazenamento, segurança e compartilhamento',
    itens: [
      {
        destaque: 'Infraestrutura e proteção:',
        texto:
          'os dados da plataforma e as imagens de referência são gerenciados com infraestrutura em nuvem (Supabase para autenticação, banco de dados e armazenamento) e processamento de IA no servidor, utilizando links temporários/assinados para acesso às referências.',
      },
      {
        destaque: 'Não comercialização:',
        texto: 'não vendemos nem comercializamos os seus dados pessoais.',
      },
      {
        destaque: 'Compartilhamento essencial:',
        texto:
          'o compartilhamento ocorre apenas com provedores de infraestrutura indispensáveis ao funcionamento do serviço (autenticação, banco de dados, armazenamento e geração de respostas de IA) ou por obrigação legal.',
      },
    ],
  },
  {
    numero: '05',
    titulo: 'Retenção e direitos do titular (LGPD)',
    introducao:
      'Mantemos os dados pelo tempo necessário para cumprir as finalidades descritas nesta Política, atender obrigações legais ou regulatórias e resguardar direitos do estúdio. Nos termos da Lei nº 13.709/2018 (LGPD), você pode solicitar:',
    itens: [
      {
        destaque: 'Acesso e confirmação:',
        texto: 'confirmação da existência de tratamento e acesso aos seus dados pessoais.',
      },
      {
        destaque: 'Correção:',
        texto:
          'atualização de dados incompletos, inexatos ou desatualizados (parte deles editável diretamente no seu perfil).',
      },
      {
        destaque: 'Eliminação ou bloqueio:',
        texto:
          'anonimização, bloqueio ou exclusão de dados desnecessários, excessivos ou tratados em desconformidade com a lei, ressalvadas as hipóteses legais de retenção.',
      },
      {
        destaque: 'Informações e revogação:',
        texto:
          'esclarecimentos sobre compartilhamento e revogação de consentimento, quando aplicável.',
      },
    ],
  },
];

function PoliticaPrivacidade() {
  return (
    <>
      <Header />

      <main className="privacidade-page">
        <div className="privacidade-container">
          <div className="privacidade-voltar-wrap">
            <Link to="/" className="privacidade-voltar">
              <ArrowLeft size={16} aria-hidden="true" />
              <span>Voltar ao início</span>
            </Link>
          </div>

          <header className="privacidade-header">
            <span className="privacidade-eyebrow">
              <ShieldCheck size={16} aria-hidden="true" />
              <span>TRANSPARÊNCIA &amp; LGPD</span>
            </span>

            <h1>Política de Privacidade</h1>

            <p className="privacidade-intro">
              A <strong>Marsali Tattoo</strong> respeita a sua privacidade e trata os
              seus dados pessoais com transparência e segurança, em conformidade com a{' '}
              <strong>Lei Geral de Proteção de Dados (Lei nº 13.709/2018)</strong>.
            </p>

            <p className="privacidade-atualizacao">
              Última atualização: 12 de dezembro de 2026
            </p>
          </header>

          <div className="privacidade-conteudo">
            {SECOES_POLITICA.map((secao) => (
              <section
                key={secao.numero}
                className="privacidade-card"
                aria-labelledby={`privacidade-secao-${secao.numero}`}
              >
                <span className="privacidade-numero">{secao.numero}</span>
                <h2 id={`privacidade-secao-${secao.numero}`}>{secao.titulo}</h2>

                {secao.introducao && (
                  <p className="privacidade-texto">{secao.introducao}</p>
                )}

                <ul className="privacidade-lista">
                  {secao.itens.map((item) => (
                    <li key={item.destaque}>
                      <strong>{item.destaque}</strong> {item.texto}
                    </li>
                  ))}
                </ul>
              </section>
            ))}

            <section
              className="privacidade-card privacidade-contato"
              aria-labelledby="privacidade-secao-06"
            >
              <span className="privacidade-numero">06</span>
              <h2 id="privacidade-secao-06">Canal de atendimento e contato</h2>

              <p className="privacidade-texto">
                Para exercer seus direitos como titular de dados ou esclarecer dúvidas
                sobre esta Política de Privacidade, entre em contato diretamente com o
                estúdio pelo canal oficial de atendimento:
              </p>

              <div className="privacidade-acoes">
                <a
                  href="https://wa.me/5513997429761?text=Ol%C3%A1!%20Gostaria%20de%20tirar%20uma%20d%C3%BAvida%20sobre%20privacidade%20e%20meus%20dados%20na%20Marsali%20Tattoo."
                  target="_blank"
                  rel="noopener noreferrer"
                  className="privacidade-btn-primario"
                  aria-label="Falar com a Marsali Tattoo pelo WhatsApp em uma nova aba"
                >
                  Falar pelo WhatsApp
                </a>

                <Link to="/Agendamento" className="privacidade-btn-secundario">
                  Ir para agendamento
                </Link>
              </div>

              <p className="privacidade-nota">
                Esta Política pode ser atualizada periodicamente para refletir melhorias
                no site ou adequações legais.
              </p>
            </section>
          </div>
        </div>
      </main>

      <Footer />
    </>
  );
}

export default PoliticaPrivacidade;