// Cliente do Gemini com chave reserva. No plano grátis a cota diária é por chave (por conta Google):
// se a chave principal estourar a cota (429) ou for recusada (401/403, chave errada ou revogada),
// a mesma chamada vai pela GEMINI_API_KEY_RESERVA e depois pela GEMINI_API_KEY_RESERVA2, cada uma de outra conta.
import "./env.mjs";
import { GoogleGenAI } from "@google/genai";

const esgotou = (e) =>
  /429|RESOURCE_EXHAUSTED|quota|401|403|API_KEY_INVALID|API key not valid|PERMISSION_DENIED/i.test(String(e?.message ?? e));
let avisou = false;

export function novaIA(apiKey = process.env.GEMINI_API_KEY) {
  const chaves = [...new Set([apiKey, process.env.GEMINI_API_KEY_RESERVA, process.env.GEMINI_API_KEY_RESERVA2].map((k) => k?.trim()).filter(Boolean))];
  const clientes = chaves.map((k) => new GoogleGenAI({ apiKey: k, apiVersion: "v1beta" }));
  return {
    models: {
      async generateContent(params) {
        let erro;
        for (const [i, c] of clientes.entries()) {
          try {
            const r = await c.models.generateContent(params);
            if (i > 0 && !avisou) {
              avisou = true;
              console.log("  (chave principal do Gemini sem cota ou recusada: usando a chave reserva)");
            }
            return r;
          } catch (e) {
            erro = e;
            if (!esgotou(e)) throw e;
          }
        }
        throw erro;
      },
    },
  };
}
