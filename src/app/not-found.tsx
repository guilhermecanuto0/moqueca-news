import Link from "next/link";

export default function NotFound() {
  return (
    <div className="max-w-xl mx-auto px-4 py-24 text-center">
      <p className="headline text-6xl font-extrabold text-brand">404</p>
      <h1 className="headline text-2xl font-bold mt-4">Essa moqueca desandou</h1>
      <p className="text-muted mt-2">A página que você procura não existe ou foi removida.</p>
      <Link href="/" className="inline-block mt-6 font-semibold text-brand-text hover:underline">
        Voltar para a página inicial
      </Link>
    </div>
  );
}
