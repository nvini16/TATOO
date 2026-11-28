import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const pastaEntrada = path.resolve('src/assets/cuidadosImgBruto');
const pastaSaida = path.resolve('src/assets/cuidadoss');
const formatosPermitidos = new Set(['.jpg', '.jpeg', '.png', '.webp']);

async function otimizarCuidados() {
  let arquivos;

  try {
    arquivos = await fs.readdir(pastaEntrada);
  } catch (erro) {
    if (erro?.code === 'ENOENT') {
      console.error(`Pasta de entrada não encontrada: ${pastaEntrada}`);
      return;
    }
    throw erro;
  }

  await fs.mkdir(pastaSaida, { recursive: true });

  const nomesUsados = new Set();
  let quantidade = 0;

  for (const arquivo of arquivos) {
    const extensao = path.extname(arquivo).toLowerCase();
    if (!formatosPermitidos.has(extensao)) {
      continue;
    }

    const entrada = path.join(pastaEntrada, arquivo);
    const stat = await fs.stat(entrada);
    if (!stat.isFile()) {
      continue;
    }

    const nomeBase = path.parse(arquivo).name;
    let nomeFinal = nomeBase;
    let sufixo = 2;

    while (nomesUsados.has(nomeFinal.toLowerCase())) {
      nomeFinal = `${nomeBase}-${sufixo}`;
      sufixo += 1;
    }
    nomesUsados.add(nomeFinal.toLowerCase());

    const saida = path.join(pastaSaida, `${nomeFinal}.webp`);

    await sharp(entrada)
      .rotate()
      .resize({
        width: 1200,
        withoutEnlargement: true,
      })
      .webp({
        quality: 85,
      })
      .toFile(saida);

    quantidade += 1;
    console.log(`Otimizado: ${arquivo} → ${nomeFinal}.webp`);
  }

  console.log(`Concluído: ${quantidade} imagem(ns) otimizada(s) em ${pastaSaida}.`);
}

await otimizarCuidados();