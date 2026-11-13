/** Dados institucionais — edite aqui (ou pelas variáveis de ambiente na Vercel) */
export const SITE = {
  name: "moqueca.news",
  contactEmail: process.env.NEXT_PUBLIC_CONTACT_EMAIL || "contato@moqueca.news",
  /** Nome do editor-responsável exibido no Expediente */
  editor: process.env.NEXT_PUBLIC_EDITOR_NAME || "",
  city: "Vitória (ES)",
  /** Razão social e CNPJ (opcionais): aparecem no expediente e no rodapé quando preenchidos */
  legalName: process.env.NEXT_PUBLIC_LEGAL_NAME || "",
  cnpj: process.env.NEXT_PUBLIC_CNPJ || "",
  /** Ano de fundação, exibido no expediente */
  founded: "2026",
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

/** Links das redes preenchidas (para o "sameAs" do Google) */
export const socialLinks = () => Object.values(SITE.social).filter(Boolean);
