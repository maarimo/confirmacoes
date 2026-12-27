import type { ResultadoOCR, PalavraOCR } from "./lerProgramacao";

import type { Atividade, Sala } from "../types/programacao";

export interface DesignacaoInterpretada {
  id: string;
  atividade: string;
  tituloAtividade: string;
  sala: Sala;
  titularNome: string;
  ajudanteNome: string;
  participanteId?: string;
  ajudanteId?: string;
  titularEncontrado: boolean;
  ajudanteEncontrado: boolean;
  linha: number;
}

interface LinhaOCR {
  y: number;
  palavras: PalavraOCR[];
}

function normalizar(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N} ]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function agruparLinhas(palavras: PalavraOCR[]): LinhaOCR[] {
  const ordenadas = [...palavras].sort((a, b) => {
    const diferenca = a.y - b.y;
    return Math.abs(diferenca) < 8 ? a.x - b.x : diferenca;
  });

  const linhas: LinhaOCR[] = [];

  for (const palavra of ordenadas) {
    const centroY = palavra.y + palavra.altura / 2;

    let linha = linhas.find((item) => Math.abs(item.y - centroY) <= 12);

    if (!linha) {
      linha = {
        y: centroY,
        palavras: [],
      };

      linhas.push(linha);
    }

    linha.palavras.push(palavra);

    linha.y =
      linha.palavras.reduce(
        (total, item) => total + item.y + item.altura / 2,
        0,
      ) / linha.palavras.length;
  }

  return linhas
    .map((linha) => ({
      ...linha,
      palavras: linha.palavras.sort((a, b) => a.x - b.x),
    }))
    .sort((a, b) => a.y - b.y);
}

function textoDaLinha(palavras: PalavraOCR[]): string {
  return palavras.map((palavra) => palavra.texto).join(" ");
}

function encontrarAtividade(
  texto: string,
  atividades: Atividade[],
): Atividade | undefined {
  const textoNormalizado = normalizar(texto);

  return atividades
    .filter((atividade) =>
      textoNormalizado.includes(normalizar(atividade.titulo)),
    )
    .sort(
      (a, b) => normalizar(b.titulo).length - normalizar(a.titulo).length,
    )[0];
}

function separarParticipantes(texto: string): {
  titular: string;
  ajudante: string;
} {
  const partes = texto
    .replace(/\s*\/\s*/g, "/")
    .split("/")
    .map((parte) => parte.trim())
    .filter(Boolean);

  return {
    titular: partes[0] || "",
    ajudante: partes[1] || "",
  };
}

export function interpretarProgramacao(
  resultado: ResultadoOCR,
  atividades: Atividade[],
): DesignacaoInterpretada[] {
  const designacoes: DesignacaoInterpretada[] = [];

  for (const pagina of resultado.paginas) {
    const linhas = agruparLinhas(pagina.palavras);

    for (const linha of linhas) {
      const palavras = linha.palavras;

      // Ignora linhas sem texto suficiente.
      if (palavras.length === 0) continue;

      // A atividade fica na coluna esquerda.
      const palavrasAtividade = palavras.filter(
        (palavra) => palavra.x < pagina.largura * 0.55,
      );

      const textoAtividade = textoDaLinha(palavrasAtividade);
      const atividade = encontrarAtividade(textoAtividade, atividades);

      if (!atividade) continue;

      // Sala B: coluna central.
      const palavrasSalaB = palavras.filter(
        (palavra) =>
          palavra.x >= pagina.largura * 0.55 &&
          palavra.x < pagina.largura * 0.82,
      );

      // Salão principal: coluna direita.
      const palavrasSalao = palavras.filter(
        (palavra) => palavra.x >= pagina.largura * 0.82,
      );

      const colunas: {
        sala: Sala;
        palavras: PalavraOCR[];
      }[] = [
        {
          sala: "sala-b",
          palavras: palavrasSalaB,
        },
        {
          sala: "salao-principal",
          palavras: palavrasSalao,
        },
      ];

      for (const coluna of colunas) {
        if (coluna.palavras.length === 0) continue;

        const nomes = separarParticipantes(textoDaLinha(coluna.palavras));

        if (!nomes.titular) continue;

        designacoes.push({
          id: crypto.randomUUID(),
          atividade: atividade.id,
          tituloAtividade: atividade.titulo,
          sala: coluna.sala,
          titularNome: nomes.titular,
          ajudanteNome: nomes.ajudante,
          titularEncontrado: false,
          ajudanteEncontrado: false,
          linha: Math.round(linha.y),
        });
      }
    }
  }

  return designacoes;
}
