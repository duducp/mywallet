// Cliente mínimo da DeepSeek (API compatível com OpenAI), usado pela rota
// /api/chat (Next) e pela Edge Function `analises` (Deno). Sem imports para
// servir aos dois runtimes; cada lado lê as próprias variáveis de ambiente.
// 'deepseek-flash' lê texto e imagem. Os nomes antigos (deepseek-chat /
// deepseek-reasoner) foram desativados em 24/07/2026.

export type ConfigDeepSeek = {
  chave: string;
  baseUrl?: string | null;
  modelo?: string | null;
};

export function chamarDeepSeek(config: ConfigDeepSeek, corpo: Record<string, unknown>): Promise<Response> {
  const base = config.baseUrl || 'https://api.deepseek.com';
  return fetch(`${base}/chat/completions`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', Authorization: `Bearer ${config.chave}` },
    body: JSON.stringify({
      model: config.modelo || 'deepseek-flash',
      thinking: { type: 'disabled' },
      ...corpo,
    }),
  });
}
