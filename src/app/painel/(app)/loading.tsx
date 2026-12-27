/** Aparece na hora em que você clica, enquanto a tela nova chega do servidor. */
export default function Carregando() {
  return (
    <div className="pn-esqueleto" role="status" aria-label="Carregando">
      <div className="mb-6">
        <div className="pn-osso h-8 w-56" />
        <div className="pn-osso mt-2 h-4 w-80 max-w-full" style={{ animationDelay: "80ms" }} />
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="pn-osso h-[74px]" style={{ animationDelay: `${120 + i * 60}ms` }} />
        ))}
      </div>
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className="rounded-2xl border border-borda p-5">
          <div className="pn-osso h-5 w-40" />
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="mt-4 flex items-center gap-3">
              <div className="pn-osso size-5 rounded-full" style={{ animationDelay: `${i * 70}ms` }} />
              <div className="pn-osso h-4 flex-1" style={{ animationDelay: `${i * 70}ms`, maxWidth: `${88 - i * 9}%` }} />
            </div>
          ))}
        </div>
        <div className="rounded-2xl border border-borda p-5">
          <div className="pn-osso h-5 w-32" />
          {[0, 1, 2].map((i) => (
            <div key={i} className="pn-osso mt-4 h-14" style={{ animationDelay: `${i * 90}ms` }} />
          ))}
        </div>
      </div>
      <span className="sr-only">Carregando…</span>
    </div>
  );
}
