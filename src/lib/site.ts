/** Dados institucionais — edite aqui (ou pelas variáveis de ambiente na Vercel) */
export const SITE = {
  name: "moqueca.news",
  contactEmail: process.env.NEXT_PUBLIC_CONTACT_EMAIL || "contato@moqueca.news",
  /** Nome do editor-responsável exibido no Expediente */
  editor: process.env.NEXT_PUBLIC_EDITOR_NAME || "",
  city: "Vitória (ES)",
  /** Redes sociais: preencha os links para os ícones aparecerem no rodapé */
  social: {
    instagram: process.env.NEXT_PUBLIC_INSTAGRAM_URL || "",
    whatsapp: process.env.NEXT_PUBLIC_WHATSAPP_CHANNEL_URL || "",
    tiktok: process.env.NEXT_PUBLIC_TIKTOK_URL || "",
    youtube: process.env.NEXT_PUBLIC_YOUTUBE_URL || "",
    x: process.env.NEXT_PUBLIC_X_URL || "",
    facebook: process.env.NEXT_PUBLIC_FACEBOOK_URL || "",
  },
};
