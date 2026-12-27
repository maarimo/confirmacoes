import Dexie, { type EntityTable } from "dexie";
import type { Participante } from "../features/participantes/types/participante";
import type {
  Programacao,
  Atividade,
} from "../features/programacao/types/programacao";

class AppDatabase extends Dexie {
  participantes!: EntityTable<Participante, "id">;
  programacoes!: EntityTable<Programacao, "id">;
  atividades!: EntityTable<Atividade, "id">;

  constructor() {
    super("ConfirmacoesDB");

    this.version(1).stores({
      participantes: "id, nome, telefone, ativo",
    });

    this.version(2).stores({
      participantes: "id, nome, telefone, ativo",
      programacoes: "id, data",
    });

    this.version(3).stores({
      participantes: "id, nome, telefone, ativo",
      programacoes: "id, data",
      atividades: "id, titulo",
    });
  }
}

export const db = new AppDatabase();
