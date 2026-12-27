import { createWorker } from "tesseract.js";
import * as pdfjsLib from "pdfjs-dist";

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  "pdfjs-dist/build/pdf.worker.min.mjs",
  import.meta.url,
).toString();

export interface PalavraOCR {
  texto: string;
  confianca: number;
  x: number;
  y: number;
  largura: number;
  altura: number;
}

export interface PaginaOCR {
  largura: number;
  altura: number;
  palavras: PalavraOCR[];
}

export interface ResultadoOCR {
  texto: string;
  paginas: PaginaOCR[];
}

function extrairPalavras(resultado: any): PalavraOCR[] {
  const palavras: PalavraOCR[] = [];

  const blocos = resultado.data.blocks || [];

  for (const bloco of blocos) {
    for (const paragrafo of bloco.paragraphs || []) {
      for (const linha of paragrafo.lines || []) {
        for (const palavra of linha.words || []) {
          if (!palavra.text?.trim()) continue;

          palavras.push({
            texto: palavra.text.trim(),
            confianca: palavra.confidence,
            x: palavra.bbox.x0,
            y: palavra.bbox.y0,
            largura: palavra.bbox.x1 - palavra.bbox.x0,
            altura: palavra.bbox.y1 - palavra.bbox.y0,
          });
        }
      }
    }
  }

  return palavras;
}

export async function lerProgramacaoEstruturada(
  arquivo: File,
): Promise<ResultadoOCR> {
  const worker = await createWorker("por");

  try {
    const paginas: PaginaOCR[] = [];
    const textos: string[] = [];

    if (arquivo.type === "application/pdf") {
      const dados = await arquivo.arrayBuffer();
      const pdf = await pdfjsLib.getDocument({ data: dados }).promise;

      for (let numero = 1; numero <= pdf.numPages; numero++) {
        const pagina = await pdf.getPage(numero);
        const viewport = pagina.getViewport({ scale: 2 });

        const canvas = document.createElement("canvas");
        const contexto = canvas.getContext("2d");

        if (!contexto) {
          throw new Error("Não foi possível processar o PDF.");
        }

        canvas.width = viewport.width;
        canvas.height = viewport.height;

        await pagina.render({
          canvas,
          canvasContext: contexto,
          viewport,
        }).promise;

        const resultado = await worker.recognize(canvas, {}, { blocks: true });

        textos.push(resultado.data.text);

        paginas.push({
          largura: canvas.width,
          altura: canvas.height,
          palavras: extrairPalavras(resultado),
        });
      }
    } else if (arquivo.type.startsWith("image/")) {
      const imagem = await createImageBitmap(arquivo);

      try {
        const resultado = await worker.recognize(arquivo, {}, { blocks: true });

        textos.push(resultado.data.text);

        paginas.push({
          largura: imagem.width,
          altura: imagem.height,
          palavras: extrairPalavras(resultado),
        });
      } finally {
        imagem.close();
      }
    } else {
      throw new Error("Formato não suportado. Selecione uma imagem ou PDF.");
    }

    return {
      texto: textos.join("\n"),
      paginas,
    };
  } finally {
    await worker.terminate();
  }
}

export async function lerProgramacao(arquivo: File): Promise<string> {
  const resultado = await lerProgramacaoEstruturada(arquivo);
  return resultado.texto;
}
