// Modelos da IA em ordem de tentativa. No plano grátis cada modelo tem a própria cota diária (e alguns ficam
// sobrecarregados): se um falhar, vale o próximo. GEMINI_MODELS define os primeiros; a reserva entra sempre no fim.
// Mesma lista em src/lib/ai.ts.
import "./env.mjs";

const RESERVA = [
  "gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-3.6-flash",
  "gemini-3.5-flash", "gemini-3-flash-preview", "gemini-3.8-flash",
  // 2.5 por último: o Google desativou para contas novas (404 na chave principal desde 10/12)
  "gemini-2.5-flash-lite", "gemini-2.5-flash",
];
export const MODELOS = [...new Set([...(process.env.GEMINI_MODELS ?? "").split(",").map((m) => m.trim()).filter(Boolean), ...RESERVA])];
