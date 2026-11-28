'use client';

const LADO_MAX = 1600;
const ALVO_PADRAO = 600_000;

function carregar(src: string): Promise<HTMLImageElement> {
  return new Promise((ok, falha) => {
    const img = new Image();
    const prazo = window.setTimeout(() => {
      img.src = '';
      falha(new Error('A imagem demorou demais para carregar. Tente outra foto.'));
    }, 15000);
    img.onload = () => {
      window.clearTimeout(prazo);
      ok(img);
    };
    img.onerror = () => {
      window.clearTimeout(prazo);
      falha(new Error('Não consegui abrir essa imagem. Tente uma foto ou print em JPG ou PNG.'));
    };
    img.src = src;
  });
}

function desenhar(img: HTMLImageElement, maxLado: number): HTMLCanvasElement {
  const esc = Math.min(1, maxLado / Math.max(img.width, img.height));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(img.width * esc));
  c.height = Math.max(1, Math.round(img.height * esc));
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('Não consegui processar a imagem.');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(img, 0, 0, c.width, c.height);
  return c;
}

// Reduz a foto e converte para JPEG antes de enviar. O alvo padrão (~600 KB
// em base64) deixa 4 imagens abaixo do limite de corpo da Vercel (~4,5 MB).
export async function comprimirImagem(file: File, alvo = ALVO_PADRAO): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await carregar(url);
    let maxLado = LADO_MAX;
    let data = '';
    for (let tentativa = 0; tentativa < 4; tentativa++) {
      const c = desenhar(img, maxLado);
      let q = 0.85;
      data = c.toDataURL('image/jpeg', q);
      while (data.length > alvo && q > 0.35) {
        q -= 0.1;
        data = c.toDataURL('image/jpeg', q);
      }
      if (data.length <= alvo) return data;
      if (maxLado <= 480) break;
      maxLado = Math.max(480, Math.round(maxLado * 0.8));
    }
    throw new Error('Essa imagem ficou grande demais. Tente uma foto menor ou um print.');
  } finally {
    URL.revokeObjectURL(url);
  }
}

// Miniatura persistida no histórico (menor que a imagem enviada à IA).
export async function reduzirImagem(
  dataUrl: string,
  { maxLado = 800, qualidade = 0.7 }: { maxLado?: number; qualidade?: number } = {},
): Promise<string> {
  const img = await carregar(dataUrl);
  return desenhar(img, maxLado).toDataURL('image/jpeg', qualidade);
}
