import { useEffect, useState } from "react";
import { db } from "../../../db/database";
import type { Programacao, Designacao } from "../types/programacao";
import type { Participante } from "../../participantes/types/participante";
import "./Mensagens.css";

const nomesDesignacoes: Record<string, string> = {
  leitura: "Leitura da Bíblia",
  iniciando: "Iniciando conversas",
  cultivando: "Cultivando o interesse",
  discipulos: "Fazendo discípulos",
};

function gerarMensagem(
  nome: string,
  atividade: string,
  sala: Designacao["sala"],
  data: string,
) {
  const dataFormatada = data.split("-").reverse().join("/");
  const nomeSala = sala === "sala-b" ? "Sala B" : "Salão principal";

  return `Olá, ${nome}! Tudo bem? Você está designado(a) para ${atividade}, na ${nomeSala}, na reunião do dia ${dataFormatada}.`;
}

function gerarLinkWhatsApp(telefone: string, mensagem: string) {
  let numero = telefone.replace(/\D/g, "");

  if (!numero.startsWith("55")) {
    numero = `55${numero}`;
  }

  return `https://wa.me/${numero}?text=${encodeURIComponent(mensagem)}`;
}

export default function Mensagens() {
  const [programacoes, setProgramacoes] = useState<Programacao[]>([]);
  const [participantes, setParticipantes] = useState<Participante[]>([]);
  const [programacaoId, setProgramacaoId] = useState("");

  useEffect(() => {
    async function carregarDados() {
      const [listaProgramacoes, listaParticipantes] = await Promise.all([
        db.programacoes.orderBy("data").reverse().toArray(),
        db.participantes.toArray(),
      ]);

      setProgramacoes(listaProgramacoes);
      setParticipantes(listaParticipantes);

      if (listaProgramacoes.length > 0) {
        setProgramacaoId(listaProgramacoes[0].id);
      }
    }

    carregarDados();
  }, []);

  const programacaoSelecionada = programacoes.find(
    (programacao) => programacao.id === programacaoId,
  );

  const mensagens = programacaoSelecionada
    ? programacaoSelecionada.designacoes.flatMap((designacao) => {
        // Somente o titular recebe a mensagem.
        const participante = participantes.find(
          (item) => item.id === designacao.participanteId,
        );

        if (!participante) return [];

        const atividade =
          designacao.tituloAtividade ||
          nomesDesignacoes[designacao.tipo] ||
          designacao.tipo;

        const mensagem = gerarMensagem(
          participante.nome,
          atividade,
          designacao.sala,
          programacaoSelecionada.data,
        );

        return [
          {
            id: designacao.id,
            nome: participante.nome,
            telefone: participante.telefone,
            designacao: atividade,
            sala: designacao.sala === "sala-b" ? "Sala B" : "Salão principal",
            mensagem,
            link: gerarLinkWhatsApp(participante.telefone, mensagem),
          },
        ];
      })
    : [];

  return (
    <section className="mensagens">
      <h2>Mensagens</h2>
      <p>Selecione uma programação para gerar as mensagens das designações.</p>

      {programacoes.length === 0 ? (
        <p>Nenhuma programação cadastrada.</p>
      ) : (
        <>
          <select
            value={programacaoId}
            onChange={(event) => setProgramacaoId(event.target.value)}
          >
            {programacoes.map((programacao) => (
              <option key={programacao.id} value={programacao.id}>
                {programacao.data.split("-").reverse().join("/")}
              </option>
            ))}
          </select>

          <div className="lista-mensagens">
            {mensagens.map((item) => (
              <article className="mensagem-card" key={item.id}>
                <div>
                  <strong>{item.nome}</strong>
                  <p>{item.designacao}</p>
                  <small>{item.sala}</small>
                </div>

                <p className="texto-mensagem">{item.mensagem}</p>

                <a
                  href={item.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="botao-whatsapp"
                >
                  Abrir WhatsApp
                </a>
              </article>
            ))}

            {mensagens.length === 0 && (
              <p>Não há titulares vinculados a esta programação.</p>
            )}
          </div>
        </>
      )}
    </section>
  );
}
