import { useEffect, useState } from "react";
import { db } from "../../../db/database";
import type { Participante } from "../../participantes/types/participante";
import type {
  Programacao as ProgramacaoType,
  Designacao,
  TipoDesignacao,
  Sala,
  Atividade,
} from "../types/programacao";
import { lerProgramacaoEstruturada } from "../services/lerProgramacao";
import type { ResultadoOCR } from "../services/lerProgramacao";
import {
  interpretarProgramacao,
  type DesignacaoInterpretada,
} from "../services/interpretarProgramacao";
import "./Programacao.css";

const salas: { valor: Sala; titulo: string }[] = [
  { valor: "sala-b", titulo: "Sala B" },
  { valor: "salao-principal", titulo: "Salão principal" },
];

function normalizarNome(nome: string) {
  return nome
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function encontrarParticipante(
  nome: string,
  participantes: Participante[],
): Participante | undefined {
  const procurado = normalizarNome(nome);

  if (!procurado) return undefined;

  return participantes.find((p) => normalizarNome(p.nome) === procurado);
}

export default function Programacao() {
  const [participantes, setParticipantes] = useState<Participante[]>([]);
  const [programacoes, setProgramacoes] = useState<ProgramacaoType[]>([]);
  const [atividades, setAtividades] = useState<Atividade[]>([]);

  const [data, setData] = useState("");
  const [designacoes, setDesignacoes] = useState<Designacao[]>([]);

  const [arquivo, setArquivo] = useState<File | null>(null);
  const [textoExtraido, setTextoExtraido] = useState("");
  const [resultadoOCR, setResultadoOCR] = useState<ResultadoOCR | null>(null);
  const [lendoArquivo, setLendoArquivo] = useState(false);

  const [importadas, setImportadas] = useState<DesignacaoInterpretada[]>([]);
  const [gerenciarAtividades, setGerenciarAtividades] = useState(false);
  const [atividadeEditando, setAtividadeEditando] = useState<string | null>(
    null,
  );
  const [tituloAtividade, setTituloAtividade] = useState("");
  const [atividadeTemAjudante, setAtividadeTemAjudante] = useState(true);

  async function carregar() {
    const [pessoas, reunioes] = await Promise.all([
      db.participantes.filter((p) => p.ativo).toArray(),
      db.programacoes.orderBy("data").reverse().toArray(),
    ]);

    let listaAtividades = await db.atividades.toArray();

    if (listaAtividades.length === 0) {
      const iniciais: Atividade[] = [
        { id: "leitura", titulo: "Leitura da Bíblia", ajudante: false },
        { id: "iniciando", titulo: "Iniciando conversas", ajudante: true },
        { id: "cultivando", titulo: "Cultivando o interesse", ajudante: true },
        { id: "discipulos", titulo: "Fazendo discípulos", ajudante: true },
      ];

      await db.atividades.bulkAdd(iniciais);
      listaAtividades = iniciais;
    }

    setParticipantes(pessoas);
    setProgramacoes(reunioes);
    setAtividades(listaAtividades);
  }

  useEffect(() => {
    carregar();
  }, []);

  async function importarArquivo() {
    if (!arquivo) {
      alert("Selecione uma imagem ou PDF.");
      return;
    }

    try {
      setLendoArquivo(true);
      setTextoExtraido("");
      setResultadoOCR(null);
      setImportadas([]);

      const resultado = await lerProgramacaoEstruturada(arquivo);

      setResultadoOCR(resultado);
      setTextoExtraido(resultado.texto);

      const encontradas = interpretarProgramacao(resultado, atividades);

      const associadas = encontradas.map((item) => {
        const titular = encontrarParticipante(item.titularNome, participantes);

        const ajudante = encontrarParticipante(
          item.ajudanteNome,
          participantes,
        );

        return {
          ...item,
          participanteId: titular?.id || "",
          ajudanteId: ajudante?.id || "",
          titularEncontrado: !!titular,
          ajudanteEncontrado: !!ajudante,
        };
      });

      setImportadas(associadas);

      if (encontradas.length === 0) {
        alert(
          "Nenhuma designação foi identificada. Confira se as atividades estão cadastradas e tente novamente.",
        );
      }
    } catch (erro) {
      console.error(erro);
      alert("Erro ao ler o arquivo.");
    } finally {
      setLendoArquivo(false);
    }
  }

  function atualizarImportada(
    id: string,
    campo: "participanteId" | "ajudanteId",
    valor: string,
  ) {
    setImportadas((atuais) =>
      atuais.map((item) =>
        item.id === id
          ? {
              ...item,
              [campo]: valor,
            }
          : item,
      ),
    );
  }

  function removerImportada(id: string) {
    setImportadas((atuais) => atuais.filter((item) => item.id !== id));
  }

  async function salvarImportadas() {
    if (!data) {
      alert("Informe a data da reunião.");
      return;
    }

    const validas = importadas.filter((item) => item.participanteId);

    if (validas.length === 0) {
      alert("Selecione pelo menos um titular.");
      return;
    }

    const novasDesignacoes: Designacao[] = validas.map((item) => ({
      id: crypto.randomUUID(),
      tipo: item.atividade,
      sala: item.sala,
      participanteId: item.participanteId!,
      ajudanteId: item.ajudanteId || undefined,
      tituloAtividade: item.tituloAtividade,
      nomeExtraido: item.titularNome,
      participanteEncontrado: true,
    }));

    await db.programacoes.add({
      id: crypto.randomUUID(),
      data,
      designacoes: novasDesignacoes,
      criadoEm: new Date(),
    });

    setImportadas([]);
    setData("");
    await carregar();

    alert("Programação importada e salva com sucesso!");
  }

  function atualizarDesignacao(
    tipo: TipoDesignacao,
    sala: Sala,
    campo: "participanteId" | "ajudanteId",
    valor: string,
  ) {
    setDesignacoes((atuais) => {
      const existente = atuais.find((d) => d.tipo === tipo && d.sala === sala);

      const outras = atuais.filter(
        (d) => !(d.tipo === tipo && d.sala === sala),
      );

      const nova: Designacao = existente
        ? { ...existente }
        : {
            id: crypto.randomUUID(),
            tipo,
            sala,
            participanteId: "",
          };

      if (campo === "participanteId") {
        nova.participanteId = valor;

        if (nova.ajudanteId === valor) {
          nova.ajudanteId = undefined;
        }
      } else {
        nova.ajudanteId = valor || undefined;
      }

      return [...outras, nova];
    });
  }

  async function salvar(e: React.FormEvent) {
    e.preventDefault();

    if (!data) return;

    const validas = designacoes
      .filter((d) => d.participanteId)
      .map((d) => ({
        ...d,
        tituloAtividade:
          atividades.find((a) => a.id === d.tipo)?.titulo || d.tipo,
      }));

    if (validas.length === 0) {
      alert("Selecione pelo menos um participante.");
      return;
    }

    await db.programacoes.add({
      id: crypto.randomUUID(),
      data,
      designacoes: validas,
      criadoEm: new Date(),
    });

    setData("");
    setDesignacoes([]);
    await carregar();

    alert("Programação salva com sucesso!");
  }

  async function excluir(id: string) {
    if (!window.confirm("Excluir esta programação?")) return;

    await db.programacoes.delete(id);
    await carregar();
  }

  function nomeParticipante(id?: string) {
    return participantes.find((p) => p.id === id)?.nome || "Não definido";
  }

  function limparFormularioAtividade() {
    setAtividadeEditando(null);
    setTituloAtividade("");
    setAtividadeTemAjudante(true);
  }

  function editarAtividade(atividade: Atividade) {
    setAtividadeEditando(atividade.id);
    setTituloAtividade(atividade.titulo);
    setAtividadeTemAjudante(atividade.ajudante);
  }

  async function salvarAtividade(e: React.FormEvent) {
    e.preventDefault();

    const titulo = tituloAtividade.trim();

    if (!titulo) {
      alert("Informe o nome da atividade.");
      return;
    }

    const duplicada = atividades.some(
      (a) =>
        a.titulo.toLowerCase() === titulo.toLowerCase() &&
        a.id !== atividadeEditando,
    );

    if (duplicada) {
      alert("Já existe uma atividade com esse nome.");
      return;
    }

    if (atividadeEditando) {
      await db.atividades.update(atividadeEditando, {
        titulo,
        ajudante: atividadeTemAjudante,
      });
    } else {
      await db.atividades.add({
        id: crypto.randomUUID(),
        titulo,
        ajudante: atividadeTemAjudante,
      });
    }

    limparFormularioAtividade();
    await carregar();
  }

  async function excluirAtividade(id: string) {
    const usada = programacoes.some((p) =>
      p.designacoes.some((d) => d.tipo === id),
    );

    const mensagem = usada
      ? "Essa atividade aparece em programações salvas. Os registros antigos serão preservados. Continuar?"
      : "Excluir esta atividade?";

    if (!window.confirm(mensagem)) return;

    await db.atividades.delete(id);

    if (atividadeEditando === id) {
      limparFormularioAtividade();
    }

    await carregar();
  }

  return (
    <main className="programacao-page">
      <header>
        <span className="page-label">ORGANIZAÇÃO SEMANAL</span>
        <h1>Programação</h1>
        <p>Cadastre ou importe as designações da reunião.</p>
      </header>

      <section className="programacao-card">
        <h2>Importar programação</h2>
        <p>Selecione uma imagem ou arquivo PDF da programação semanal.</p>

        <input
          type="file"
          accept="image/*,.pdf,application/pdf"
          onChange={(e) => {
            setArquivo(e.target.files?.[0] || null);
            setTextoExtraido("");
            setResultadoOCR(null);
            setImportadas([]);
          }}
        />

        <button
          type="button"
          onClick={importarArquivo}
          disabled={!arquivo || lendoArquivo}
        >
          {lendoArquivo ? "Lendo arquivo..." : "Ler programação"}
        </button>

        {textoExtraido && (
          <div>
            <h3>Texto identificado</h3>
            <textarea
              value={textoExtraido}
              readOnly
              rows={12}
              style={{ width: "100%" }}
            />
          </div>
        )}

        {resultadoOCR && (
          <p>
            Arquivo analisado: {resultadoOCR.paginas.length} página(s),{" "}
            {resultadoOCR.paginas.reduce(
              (total, pagina) => total + pagina.palavras.length,
              0,
            )}{" "}
            palavras identificadas com posição.
          </p>
        )}

        {importadas.length > 0 && (
          <div className="revisao-importacao">
            <h2>Revisar designações identificadas</h2>
            <p>Confira os nomes e corrija os participantes antes de salvar.</p>

            <label htmlFor="data-importada">Data da reunião</label>
            <input
              id="data-importada"
              type="date"
              value={data}
              onChange={(e) => setData(e.target.value)}
            />

            {salas.map((sala) => {
              const itensSala = importadas.filter(
                (item) => item.sala === sala.valor,
              );

              if (itensSala.length === 0) return null;

              return (
                <section key={sala.valor}>
                  <h3>{sala.titulo}</h3>

                  {itensSala.map((item) => {
                    const atividade = atividades.find(
                      (a) => a.id === item.atividade,
                    );

                    return (
                      <div className="designacao-form" key={item.id}>
                        <strong>{item.tituloAtividade}</strong>

                        <small>
                          Nome extraído: {item.titularNome}
                          {item.ajudanteNome ? ` / ${item.ajudanteNome}` : ""}
                        </small>

                        <label>Titular</label>
                        <select
                          value={item.participanteId || ""}
                          onChange={(e) =>
                            atualizarImportada(
                              item.id,
                              "participanteId",
                              e.target.value,
                            )
                          }
                        >
                          <option value="">Selecione o titular</option>
                          {participantes.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.nome}
                            </option>
                          ))}
                        </select>

                        {atividade?.ajudante && (
                          <>
                            <label>Ajudante</label>
                            <select
                              value={item.ajudanteId || ""}
                              onChange={(e) =>
                                atualizarImportada(
                                  item.id,
                                  "ajudanteId",
                                  e.target.value,
                                )
                              }
                            >
                              <option value="">Selecione o ajudante</option>
                              {participantes.map((p) => (
                                <option
                                  key={p.id}
                                  value={p.id}
                                  disabled={p.id === item.participanteId}
                                >
                                  {p.nome}
                                </option>
                              ))}
                            </select>
                          </>
                        )}

                        <button
                          type="button"
                          onClick={() => removerImportada(item.id)}
                        >
                          Remover designação
                        </button>
                      </div>
                    );
                  })}
                </section>
              );
            })}

            <button
              className="save-programacao"
              type="button"
              onClick={salvarImportadas}
            >
              Salvar programação importada
            </button>
          </div>
        )}
      </section>

      <section className="programacao-card">
        <div>
          <h2>Atividades</h2>
          <p>Gerencie os tipos de partes da programação.</p>
          <button
            type="button"
            onClick={() => setGerenciarAtividades((atual) => !atual)}
          >
            {gerenciarAtividades
              ? "Fechar gerenciamento"
              : "Gerenciar atividades"}
          </button>
        </div>

        {gerenciarAtividades && (
          <div className="gerenciar-atividades">
            <h3>{atividadeEditando ? "Editar atividade" : "Nova atividade"}</h3>

            <form onSubmit={salvarAtividade}>
              <label htmlFor="titulo-atividade">Nome da atividade</label>
              <input
                id="titulo-atividade"
                type="text"
                value={tituloAtividade}
                onChange={(e) => setTituloAtividade(e.target.value)}
                placeholder="Ex.: Explicando suas crenças"
                required
              />

              <label>
                <input
                  type="checkbox"
                  checked={atividadeTemAjudante}
                  onChange={(e) => setAtividadeTemAjudante(e.target.checked)}
                />
                Esta atividade possui ajudante
              </label>

              <button type="submit">
                {atividadeEditando
                  ? "Salvar alterações"
                  : "Adicionar atividade"}
              </button>

              {atividadeEditando && (
                <button type="button" onClick={limparFormularioAtividade}>
                  Cancelar edição
                </button>
              )}
            </form>

            <h3>Atividades cadastradas</h3>

            {atividades.map((atividade) => (
              <div className="designacao-form" key={atividade.id}>
                <strong>{atividade.titulo}</strong>
                <small>
                  {atividade.ajudante ? "Com ajudante" : "Sem ajudante"}
                </small>

                <button
                  type="button"
                  onClick={() => editarAtividade(atividade)}
                >
                  Editar
                </button>

                <button
                  type="button"
                  onClick={() => excluirAtividade(atividade.id)}
                >
                  Excluir
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="programacao-card">
        <h2>Nova programação manual</h2>

        <form onSubmit={salvar}>
          <label htmlFor="data">Data da reunião</label>
          <input
            id="data"
            type="date"
            value={data}
            onChange={(e) => setData(e.target.value)}
            required
          />

          {salas.map((sala) => (
            <section key={sala.valor}>
              <h2>{sala.titulo}</h2>

              {atividades.map((item) => {
                const atual = designacoes.find(
                  (d) => d.tipo === item.id && d.sala === sala.valor,
                );

                return (
                  <div
                    className="designacao-form"
                    key={`${sala.valor}-${item.id}`}
                  >
                    <h3>{item.titulo}</h3>

                    <label>Participante</label>
                    <select
                      value={atual?.participanteId || ""}
                      onChange={(e) =>
                        atualizarDesignacao(
                          item.id,
                          sala.valor,
                          "participanteId",
                          e.target.value,
                        )
                      }
                    >
                      <option value="">Selecione uma pessoa</option>
                      {participantes.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.nome}
                        </option>
                      ))}
                    </select>

                    {item.ajudante && (
                      <>
                        <label>Ajudante</label>
                        <select
                          value={atual?.ajudanteId || ""}
                          onChange={(e) =>
                            atualizarDesignacao(
                              item.id,
                              sala.valor,
                              "ajudanteId",
                              e.target.value,
                            )
                          }
                        >
                          <option value="">Selecione um ajudante</option>
                          {participantes.map((p) => (
                            <option
                              key={p.id}
                              value={p.id}
                              disabled={p.id === atual?.participanteId}
                            >
                              {p.nome}
                            </option>
                          ))}
                        </select>
                      </>
                    )}
                  </div>
                );
              })}
            </section>
          ))}

          <button className="save-programacao" type="submit">
            Salvar programação manual
          </button>
        </form>
      </section>

      <section className="programacoes-salvas">
        <h2>Programações cadastradas</h2>

        {programacoes.length === 0 ? (
          <p className="empty-programacao">Nenhuma programação cadastrada.</p>
        ) : (
          programacoes.map((programacao) => (
            <article className="programacao-item" key={programacao.id}>
              <div className="programacao-data">
                {new Date(`${programacao.data}T12:00:00`).toLocaleDateString(
                  "pt-BR",
                )}
              </div>

              {programacao.designacoes.map((d) => (
                <div className="designacao-resumo" key={d.id}>
                  <strong>
                    {salas.find((s) => s.valor === d.sala)?.titulo ||
                      "Sala não identificada"}{" "}
                    —{" "}
                    {d.tituloAtividade ||
                      atividades.find((a) => a.id === d.tipo)?.titulo ||
                      d.tipo}
                  </strong>
                  <span>{nomeParticipante(d.participanteId)}</span>

                  {d.ajudanteId && (
                    <small>Ajudante: {nomeParticipante(d.ajudanteId)}</small>
                  )}
                </div>
              ))}

              <button
                className="remove-programacao"
                type="button"
                onClick={() => excluir(programacao.id)}
              >
                Excluir programação
              </button>
            </article>
          ))
        )}
      </section>
    </main>
  );
}
