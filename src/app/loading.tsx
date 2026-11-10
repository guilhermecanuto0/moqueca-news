// esqueleto exibido enquanto a página carrega
export default function Loading() {
  return (
    <div className="max-w-6xl mx-auto px-4 py-8" aria-busy="true" aria-label="Carregando">
      <div className="grid gap-8 lg:grid-cols-[1fr_300px]">
        <div>
          <div className="skeleton aspect-[16/9] rounded-lg" />
          <div className="skeleton h-4 w-24 rounded mt-5" />
          <div className="skeleton h-9 w-11/12 rounded mt-3" />
          <div className="skeleton h-9 w-3/4 rounded mt-2" />
          <div className="skeleton h-4 w-2/3 rounded mt-4" />
        </div>
        <div className="space-y-5">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="flex gap-3">
              <div className="skeleton size-20 rounded-md shrink-0" />
              <div className="flex-1 space-y-2">
                <div className="skeleton h-3 w-16 rounded" />
                <div className="skeleton h-4 w-full rounded" />
                <div className="skeleton h-4 w-4/5 rounded" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
