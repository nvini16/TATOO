import { Link } from 'react-router-dom';
import IndexadorImagens from '../components/IndexadorImagens';
import { useEffect, useState } from 'react';
import CalendarioAgendamento from '../components/CalendarioAgendamento';
import Alert from '../components/Alert';
import ScrollReveal from '../components/ScrollReveal';
import Footer from '../components/Footer';
import { supabase } from '../lib/supabase';
import AvisoPrivacidadeCurto from '../components/AvisoPrivacidadeCurto';
import AreaParticulasNeve from '../components/temas/natal/AreaParticulasNeve';
import { useTemaComemorativo } from '../context/TemaComemorativoState';
import { resolverImagemAgendamentoPorTema } from '../context/TemaComemorativoConfig';
import BonecoNeve from '../components/temas/natal/BonecoNeve';


const API_URL = import.meta.env.VITE_API_URL || '';

const FRASES_PLACEHOLDER = [
    'Descreva sua ideia...', 
    'Ex.: Um dragão no antebraço em estilo blackwork...',
    'Informe o local do corpo e o tamanho aproximado (em cm)...',
    'Ex.: Uma frase delicada em fine line na costela...',
    'Conte se é primeira tattoo, reforma ou cobertura (cover-up)...'
];

function Agendamento() {
    const [imagens, setImagens] = useState([]);
    const [dataSelecionada, setDataSelecionada] = useState();
    const [alerta, setAlerta] = useState({
        mostrar: false,
        tipo: 'info',
        titulo: '',
        mensagem: ''
    });

    const [enviando, setEnviando] = useState(false);
    const [formKey, setFormKey] = useState(0);

    const [descricaoPreenchida, setDescricaoPreenchida] = useState(false);
    const [indiceFrase, setIndiceFrase] = useState(0);
    const [placeholderAnimado, setPlaceholderAnimado] = useState('');
    const [apagandoPlaceholder, setApagandoPlaceholder] = useState(false);

    useEffect(() => {
        if (descricaoPreenchida) return;

        const fraseAtual = FRASES_PLACEHOLDER[indiceFrase];
        let atraso = apagandoPlaceholder ? 15 : 30;

        if (!apagandoPlaceholder && placeholderAnimado === fraseAtual) {
            atraso = 2200;
        } else if (apagandoPlaceholder && placeholderAnimado === '') {
            atraso = 350;
        }

        const timer = setTimeout(() => {
            if (!apagandoPlaceholder) {
                if (placeholderAnimado.length < fraseAtual.length) {
                    setPlaceholderAnimado(
                        fraseAtual.slice(0, placeholderAnimado.length + 1)
                    );
                } else {
                    setApagandoPlaceholder(true);
                }
            } else {
                if (placeholderAnimado.length > 0) {
                    setPlaceholderAnimado(
                        fraseAtual.slice(0, placeholderAnimado.length - 1)
                    );
                } else {
                    setApagandoPlaceholder(false);
                    setIndiceFrase(
                        (atual) => (atual + 1) % FRASES_PLACEHOLDER.length
                    );
                }
            }
        }, atraso);

        return () => clearTimeout(timer);
    }, [descricaoPreenchida, indiceFrase, placeholderAnimado, apagandoPlaceholder]);

    const handleSubmit = async (event) => {
        event.preventDefault();

        if (enviando) return;

        const formData = new FormData(event.currentTarget);

        const nome = String(formData.get('nome') || '').trim();
        if (!nome) {
            setAlerta({
                mostrar: true,
                tipo: 'aviso',
                titulo: 'Nome não informado!',
                mensagem: 'Informe seu nome antes de continuar.'
            });
            return;
        }

        const whatsapp = String(formData.get('whatsapp') || '').trim();
        if (!whatsapp) {
            setAlerta({
                mostrar: true,
                tipo: 'aviso',
                titulo: 'WhatsApp não informado!',
                mensagem: 'Informe seu WhatsApp antes de continuar.'
            });
            return;
        }

        const descricao = String(formData.get('descricao') || '').trim();
        if (!descricao && imagens.length === 0) {
            setAlerta({
                mostrar: true,
                tipo: 'aviso',
                titulo: 'Referência não informada!',
                mensagem: 'Descreva sua tattoo ou envie uma imagem de referência.'
            });
            return;
        }
        // <<< FIM DO TRECHO

        const trabalho = formData.get('trabalho');
        if (!trabalho) {
            setAlerta({
                mostrar: true,
                tipo: 'aviso',
                titulo: 'Trabalho não selecionado!',
                mensagem: 'Escolha o tipo de trabalho da sua tattoo.'
            });
            return;
        }

        const estilo = formData.get('estilo');
        if (!estilo) {
            setAlerta({
                mostrar: true,
                tipo: 'aviso',
                titulo: 'Estilo não selecionado!',
                mensagem: 'Escolha o estilo da sua tattoo.'
            });
            return;
        }

        const data = dataSelecionada
            ? dataSelecionada.toLocaleDateString('en-CA')
            : '';

        if (!data) {
            setAlerta({
                mostrar: true,
                tipo: 'aviso',
                titulo: 'Data não selecionada!',
                mensagem: 'Escolha uma data para sua tattoo.'
            });
            return;
        }

        const agora = new Date();
        const hoje = [
            agora.getFullYear(),
            String(agora.getMonth() + 1).padStart(2, '0'),
            String(agora.getDate()).padStart(2, '0')
        ].join('-');

        if (data < hoje) {
            setAlerta({
                mostrar: true,
                tipo: 'aviso',
                titulo: 'Data não Inválida!',
                mensagem: 'Escolha uma data válida para sua tattoo.'
            });
            return;
        }

        const horario = formData.get('horario');
        if (!horario) {
            setAlerta({
                mostrar: true,
                tipo: 'aviso',
                titulo: 'Horário não selecionado!',
                mensagem: 'Escolha um horário para sua tattoo.'
            });
            return;
        }

        const dataAtual = [
            agora.getFullYear(),
            String(agora.getMonth() + 1).padStart(2, '0'),
            String(agora.getDate()).padStart(2, '0')
        ].join('-');

        const horaAtual = agora.toTimeString().slice(0, 5);
        if (data === dataAtual && horario <= horaAtual) {
            setAlerta({
                mostrar: true,
                tipo: 'aviso',
                titulo: 'Horário inválido!',
                mensagem: 'Escolha um horário posterior ao horário atual.'
            });
            return;
        }

        const formDataAgendamento = new FormData();

        formDataAgendamento.append('nome', nome);
        formDataAgendamento.append('whatsapp', whatsapp);
        formDataAgendamento.append('trabalho', trabalho);
        formDataAgendamento.append('estilo', estilo);
        formDataAgendamento.append('descricao', descricao);
        formDataAgendamento.append('data', data);
        formDataAgendamento.append('horario', horario);

        imagens.forEach((imagem) => {
            formDataAgendamento.append('imagens', imagem.arquivo);
        });

        setEnviando(true);

        try {
            const {
                data: { session }
            } = await supabase.auth.getSession();

            const resposta = await fetch(`${API_URL}/api/agendamentos`, {
                method: 'POST',
                headers: session
                    ? {
                        Authorization: `Bearer ${session.access_token}`
                    }
                    : {},
                body: formDataAgendamento,
            });

            const resultado = await resposta.json().catch(() => ({}));

            if (resposta.status === 201) {
                event.currentTarget.reset();
                document.getElementById('agendamento-form')?.reset();
                setDataSelecionada(undefined);
                setImagens([]);
                setFormKey((k) => k + 1);
                setDescricaoPreenchida(false);

                setAlerta({
                    mostrar: true,
                    tipo: 'sucesso',
                    titulo: 'Agendamento enviado.',
                    mensagem: 'Sua solicitação foi recebida com sucesso.'
                });
            } else if (resposta.status === 409) {
                setAlerta({
                    mostrar: true,
                    tipo: 'erro',
                    titulo: 'Data indisponível.',
                    mensagem: resultado.erro || 'Já existe um agendamento ativo para essa data. Escolha outro dia.'
                });
            } else {
                setAlerta({
                    mostrar: true,
                    tipo: 'erro',
                    titulo: 'Erro no agendamento',
                    mensagem: resultado.erro || 'Não foi possível realizar o agendamento. Tente novamente.'
                });
            }
        } catch (erro) {
            console.error('Erro ao enviar agendamento:', erro);

            setAlerta({
                mostrar: true,
                tipo: 'erro',
                titulo: 'Falha na conexão.',
                mensagem: 'Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.'
            });
        } finally {
            setEnviando(false);
        }
    };

    const { temaId } = useTemaComemorativo();
    const imagemFundoAgendamento = resolverImagemAgendamentoPorTema(temaId);

    return (
  <>
    <AreaParticulasNeve>
      <main className="agendamento-page"
        style={{ '--agendamento-bg-image': `url("${imagemFundoAgendamento}")` }}
      >
        {alerta.mostrar && (
          <Alert
            key={`${alerta.titulo}-${alerta.mensagem}`}
            tipo={alerta.tipo}
            titulo={alerta.titulo}
            mensagem={alerta.mensagem}
            fechar={() =>
              setAlerta((alertaAtual) => ({
                ...alertaAtual,
                mostrar: false
              }))
            }
          />
        )}


        <BonecoNeve
  bonecos={[
    {
      id: '2',
      width: '60px',
      height: '60px',
      posicao: 'esquerda',
    },
  ]}
>
  {/* <h2>FELIZ NATAL!</h2> */}
</BonecoNeve>

        <ScrollReveal>
          <BonecoNeve qnt="1" width="44px" height="44px" posicao="direita">
          <h1>Agende sua tattoo</h1>
          </BonecoNeve>
        </ScrollReveal>

        <div className="agendamento-contain">
          <div className="agendamento-center">
            <section>
              <ScrollReveal>
                <h2>Escolha o trabalho</h2>
              </ScrollReveal>

              <ScrollReveal>
                <select name="trabalho" form="agendamento-form">
                  <option value="">Selecione um trabalho</option>
                  <option value="tattoo-pequena">Tattoo pequena</option>
                  <option value="tattoo-media">Tattoo média</option>
                  <option value="tattoo-grande">Tattoo grande</option>
                </select>
              </ScrollReveal>

              <ScrollReveal>
                <select name="estilo" form="agendamento-form">
                  <option value="">Selecione um estilo</option>
                  <option value="minimalista">Minimalista</option>
                  <option value="fine-line">Fine Line</option>
                  <option value="lettering">Lettering</option>
                  <option value="old-school">Old School</option>
                  <option value="blackwork-simples">Blackwork Simples</option>
                  <option value="blackwork-detalhado">Blackwork Detalhado</option>
                  <option value="blackwork-pesado">Blackwork Pesado</option>
                  <option value="ornamental">Ornamental</option>
                  <option value="pontilhismo">Pontilhismo</option>
                  <option value="black-grey">Black & Grey</option>
                  <option value="realismo-pb">Realismo P&B</option>
                  <option value="colorida">Colorida</option>
                  <option value="autoral-exclusiva">Autoral Exclusiva</option>
                  <option value="cover-up">Cover-up</option>
                </select>
              </ScrollReveal>
            </section>

            <section>
              <ScrollReveal>
                <h2>Escolha a data e horário</h2>
              </ScrollReveal>

              <ScrollReveal>
                <select name="horario" form="agendamento-form">
                  <option value="">Selecione um horário</option>
                  <option value="09:00">09:00</option>
                  <option value="10:00">10:00</option>
                  <option value="11:00">11:00</option>
                  <option value="14:00">14:00</option>
                  <option value="15:00">15:00</option>
                  <option value="16:00">16:00</option>
                  <option value="17:00">17:00</option>
                </select>
              </ScrollReveal>

              <ScrollReveal>
                <CalendarioAgendamento
                  dataSelecionada={dataSelecionada}
                  onSelecionarData={setDataSelecionada}
                />
              </ScrollReveal>
            </section>

            <form id="agendamento-form" onSubmit={handleSubmit}>
              <BonecoNeve
                bloco
                bonecos={[
                  { id: '1', width: '36px', height: '36px', posicao: 'esquerda' },
                  { id: '2', width: '100px', height: '100px', posicao: 'direita' },
                ]}
              >
                <h2>Seus dados</h2>
              </BonecoNeve>

              <ScrollReveal>
                <input type="text" name="nome" placeholder="Seu nome" />
              </ScrollReveal>

              <ScrollReveal>
                <input type="tel" name="whatsapp" placeholder="Seu WhatsApp" />
              </ScrollReveal>

              <ScrollReveal>
                <textarea
                  name="descricao"
                  placeholder={placeholderAnimado}
                  onChange={(e) => setDescricaoPreenchida(e.target.value.length > 0)}
                ></textarea>
              </ScrollReveal>

              <ScrollReveal>
                <div className="agendamento-opcao">
                  <p>Ou nos mande uma imagem de referência.</p>
                </div>
              </ScrollReveal>

              <ScrollReveal>
                <IndexadorImagens key={formKey} onImagensChange={setImagens} />
              </ScrollReveal>

              <div className="agendamento-acoes">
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
                  ]}
                >
                <ScrollReveal>
                  <Link to="/" className="agendamento-link">
                    Voltar
                  </Link>
                </ScrollReveal>
                </BonecoNeve>

                <BonecoNeve
                bloco
                bonecos={[
                { id: '1', width: '66px', height: '66px', posicao: 'centro', rotate: 9 },
                  { id: '2', width: '36px', height: '36px', posicao: 'esquerda' },
                ]}
              >
                <ScrollReveal>
                  <button type="submit" disabled={enviando}>
                    {enviando ? 'Enviando...' : 'Agendar'}
                  </button>
                </ScrollReveal>
                </BonecoNeve>
              </div>
            </form>
          </div>
        </div>

        <AvisoPrivacidadeCurto texto="Os dados do agendamento e imagens de referência são tratados para organizar seu atendimento conforme a LGPD." />
      </main>
    </AreaParticulasNeve>

    <Footer />
  </>
);
}

export default Agendamento;