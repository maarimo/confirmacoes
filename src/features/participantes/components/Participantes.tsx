import { useEffect, useState } from "react";
import { db } from "../../../db/database";
import type { Participante } from "../types/participante";
import "./Participantes.css";

export default function Participantes() {
  const [participantes, setParticipantes] = useState<Participante[]>([]);
  const [nome, setNome] = useState("");
  const [telefone, setTelefone] = useState("");
  const [editando, setEditando] = useState<string | null>(null);

  async function carregar() {
    const dados = await db.participantes.orderBy("nome").toArray();
    setParticipantes(dados);
  }

  useEffect(() => {
    carregar();
  }, []);

  async function salvar(e: React.FormEvent) {
    e.preventDefault();

    if (!nome.trim() || !telefone.trim()) return;

    const agora = new Date();

    if (editando) {
      const participante = await db.participantes.get(editando);

      if (participante) {
        await db.participantes.update(editando, {
          nome: nome.trim(),
          telefone: telefone.replace(/\D/g, ""),
          atualizadoEm: agora,
        });
      }
    } else {
      await db.participantes.add({
        id: crypto.randomUUID(),
        nome: nome.trim(),
        telefone: telefone.replace(/\D/g, ""),
        ativo: true,
        criadoEm: agora,
        atualizadoEm: agora,
      });
    }

    limparFormulario();
    carregar();
  }

  function editar(participante: Participante) {
    setNome(participante.nome);
    setTelefone(participante.telefone);
    setEditando(participante.id);
  }

  async function excluir(id: string) {
    if (!window.confirm("Deseja realmente excluir este participante?")) return;

    await db.participantes.delete(id);
    carregar();
  }

  function limparFormulario() {
    setNome("");
    setTelefone("");
    setEditando(null);
  }

  return (
    <main className="participantes-page">
      <header className="page-header">
        <div>
          <span className="page-label">GESTÃO DE CONTATOS</span>
          <h1>Participantes</h1>
          <p>Gerencie os contatos das designações.</p>
        </div>
        <span className="total-participantes">{participantes.length}</span>
      </header>

      <section className="form-card">
        <h2>{editando ? "Editar participante" : "Novo participante"}</h2>

        <form onSubmit={salvar}>
          <label htmlFor="nome">Nome completo</label>
          <input
            id="nome"
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            placeholder="Ex.: João Silva"
            required
          />

          <label htmlFor="telefone">WhatsApp</label>
          <input
            id="telefone"
            type="tel"
            value={telefone}
            onChange={(e) => setTelefone(e.target.value)}
            placeholder="Ex.: 71999999999"
            required
          />

          <button className="primary-button" type="submit">
            {editando ? "Salvar alterações" : "Cadastrar participante"}
          </button>

          {editando && (
            <button
              className="cancel-button"
              type="button"
              onClick={limparFormulario}
            >
              Cancelar edição
            </button>
          )}
        </form>
      </section>

      <section className="participants-list">
        <div className="list-heading">
          <h2>Contatos cadastrados</h2>
          <span>{participantes.length} participantes</span>
        </div>

        {participantes.length === 0 ? (
          <div className="empty-state">
            <p>Nenhum participante cadastrado.</p>
            <span>Adicione seu primeiro contato acima.</span>
          </div>
        ) : (
          participantes.map((participante) => (
            <article className="participant-item" key={participante.id}>
              <div className="participant-avatar">
                {participante.nome.charAt(0).toUpperCase()}
              </div>

              <div className="participant-info">
                <strong>{participante.nome}</strong>
                <span>{participante.telefone}</span>
              </div>

              <div className="participant-actions">
                <button
                  type="button"
                  onClick={() => editar(participante)}
                  aria-label={`Editar ${participante.nome}`}
                >
                  Editar
                </button>
                <button
                  type="button"
                  className="delete-button"
                  onClick={() => excluir(participante.id)}
                  aria-label={`Excluir ${participante.nome}`}
                >
                  Excluir
                </button>
              </div>
            </article>
          ))
        )}
      </section>
    </main>
  );
}
