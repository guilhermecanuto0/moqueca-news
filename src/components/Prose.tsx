export function Prose({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="max-w-3xl mx-auto px-4 py-10">
      <h1 className="headline text-4xl font-extrabold pb-3 mb-8 border-b-4 border-sea">{title}</h1>
      <div className="space-y-5 text-[17px] leading-relaxed [&_h2]:headline [&_h2]:text-2xl [&_h2]:font-bold [&_h2]:pt-4 [&_a]:text-brand-text [&_a]:underline [&_ul]:list-disc [&_ul]:pl-6 [&_li]:mb-1.5">
        {children}
      </div>
    </div>
  );
}
