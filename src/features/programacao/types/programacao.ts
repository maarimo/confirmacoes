export type TipoDesignacao = string;

export type Sala = "sala-b" | "salao-principal";

export interface Atividade {
  id: string;
  titulo: string;
  ajudante: boolean;
}

export interface Designacao {
  id: string;
  tipo: TipoDesignacao;
  sala: Sala;
  participanteId: string;
  ajudanteId?: string;
  tituloAtividade?: string;
  nomeExtraido?: string;
  participanteEncontrado?: boolean;
}

export interface Programacao {
  id: string;
  data: string;
  designacoes: Designacao[];
  criadoEm: Date;
}
