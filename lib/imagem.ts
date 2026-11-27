'use client';

// Reduz a foto (máx. 1600 px) e converte para JPEG antes de enviar.
export async function comprimirImagem(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((ok, falha) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => falha(new Error('Não consegui abrir essa imagem. Tente uma foto ou print em JPG ou PNG.'));
      i.src = url;
    });
    const esc = Math.min(1, 1600 / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(img.width * esc));
    c.height = Math.max(1, Math.round(img.height * esc));
    const ctx = c.getContext('2d');
    if (!ctx) throw new Error('Não consegui processar a imagem.');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(img, 0, 0, c.width, c.height);
    let q = 0.85;
    let data = c.toDataURL('image/jpeg', q);
    while (data.length > 3000000 && q > 0.4) {
      q -= 0.15;
      data = c.toDataURL('image/jpeg', q);
    }
    return data;
  } finally {
    URL.revokeObjectURL(url);
  }
}
