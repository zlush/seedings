"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { borrarCapturas, cambiarCampana } from "./actions";
import { horaPublicacion, SIN_CAMPANA } from "@/lib/captura";
import type { CapturaGuardada } from "@/lib/captura.server";

export function Galeria({
  capturas,
  filtro,
  campana,
  campanas,
}: {
  capturas: CapturaGuardada[];
  filtro: string;
  campana: string;
  campanas: string[];
}) {
  const router = useRouter();
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [ig, setIg] = useState(filtro);
  const [camp, setCamp] = useState(campana);
  const [nuevaCamp, setNuevaCamp] = useState("");

  function asignar() {
    const ids = [...sel];
    if (!ids.length) return;
    startTransition(async () => {
      const r = await cambiarCampana(ids, nuevaCamp);
      setMsg(
        r.error ??
          `${r.actualizadas} historia(s) ${nuevaCamp.trim() && nuevaCamp.trim() !== SIN_CAMPANA ? `asignadas a "${nuevaCamp.trim()}"` : "quedaron sin campaña"}.`,
      );
      setSel(new Set());
      setNuevaCamp("");
      router.refresh();
    });
  }

  function filtrar(nuevoIg: string, nuevaCamp: string) {
    const p = new URLSearchParams();
    if (nuevoIg.trim()) p.set("ig", nuevoIg.trim());
    if (nuevaCamp) p.set("campana", nuevaCamp);
    router.push(p.size ? `/admin/capturas?${p}` : "/admin/capturas");
  }
  const [msg, setMsg] = useState<string | null>(null);
  const [pendiente, startTransition] = useTransition();

  function alternar(id: string) {
    setSel((prev) => {
      const s = new Set(prev);
      if (s.has(id)) s.delete(id);
      else s.add(id);
      return s;
    });
  }

  function borrar() {
    const ids = [...sel];
    if (!ids.length) return;
    if (!confirm(`¿Borrar ${ids.length} historia(s)? Se elimina el archivo y no se puede deshacer.`))
      return;

    startTransition(async () => {
      const r = await borrarCapturas(ids);
      setMsg(r.error ?? `Borradas ${r.borradas}.`);
      setSel(new Set());
      router.refresh();
    });
  }

  const porUsuario = new Map<string, CapturaGuardada[]>();
  for (const c of capturas) {
    const arr = porUsuario.get(c.username) ?? [];
    arr.push(c);
    porUsuario.set(c.username, arr);
  }

  return (
    <>
      <form
        className="mt-6 flex flex-wrap gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          filtrar(ig, camp);
        }}
      >
        {/* Texto libre: los nombres del CRM no son uniformes, y "spot" debe
            traer todas las variantes de Spot Essence. La lista solo sugiere. */}
        <input
          value={camp}
          onChange={(e) => setCamp(e.target.value)}
          list="campanas-capturas"
          placeholder="Filtrar por campaña"
          aria-label="Filtrar por campaña"
          className="flex-1 rounded-lg border border-cream/20 bg-transparent px-3 py-2 text-sm"
        />
        <datalist id="campanas-capturas">
          {campanas.map((c) => (
            <option key={c} value={c} />
          ))}
          <option value={SIN_CAMPANA} />
        </datalist>
        <input
          value={ig}
          onChange={(e) => setIg(e.target.value)}
          placeholder="Filtrar por @creador"
          className="flex-1 rounded-lg border border-cream/20 bg-transparent px-3 py-2 text-sm"
        />
        <button className="rounded-lg border border-cream/20 px-4 py-2 text-sm">Filtrar</button>
      </form>

      {msg && <p className="mt-4 rounded-lg bg-cream/10 p-3 text-sm">{msg}</p>}

      <div className="mt-6 flex items-center gap-3 text-sm">
        <span className="text-cream/60">
          {capturas.length} historia(s) · {porUsuario.size} creador(es)
        </span>
        {/* Corrige la campaña de lo seleccionado; vacío la quita. Usa las
            mismas sugerencias que el filtro. */}
        <input
          value={nuevaCamp}
          onChange={(e) => setNuevaCamp(e.target.value)}
          list="campanas-capturas"
          placeholder="Campaña para lo seleccionado"
          aria-label="Campaña para las historias seleccionadas"
          className="ml-auto w-56 rounded-lg border border-cream/20 bg-transparent px-3 py-2"
        />
        <button
          onClick={asignar}
          disabled={sel.size === 0 || pendiente}
          className="rounded-lg border border-cream/20 px-4 py-2 disabled:opacity-40"
        >
          {`Asignar ${sel.size || ""}`}
        </button>
        <button
          onClick={borrar}
          disabled={sel.size === 0 || pendiente}
          className="rounded-lg bg-red-500/80 px-4 py-2 text-white disabled:opacity-40"
        >
          {pendiente ? "Borrando…" : `Borrar ${sel.size || ""}`}
        </button>
      </div>

      {capturas.length === 0 && (
        <p className="mt-8 text-sm text-cream/50">
          {filtro || campana
            ? "No hay historias con ese filtro. Las de meses anteriores ya no están aquí: se guardan en Google Drive (Videos Seedings → Historias capturadas)."
            : "Todavía no hay nada guardado. Se capturan desde /descargador."}
        </p>
      )}

      {[...porUsuario.entries()].map(([usuario, items]) => (
        <div key={usuario} className="mt-8">
          <h2 className="text-sm font-semibold text-cream/80">
            @{usuario} <span className="font-normal text-cream/50">· {items.length}</span>
          </h2>
          <ul className="mt-3 grid grid-cols-2 gap-4 sm:grid-cols-4">
            {items.map((c) => (
              <li key={c.id}>
                <button
                  onClick={() => alternar(c.id)}
                  className={`block w-full overflow-hidden rounded-xl border-2 ${
                    sel.has(c.id) ? "border-red-400" : "border-transparent"
                  }`}
                >
                  {c.url ? (
                    c.media_type === "VIDEO" ? (
                      // El "#t=0.1" pide el primer fotograma: sin eso, iOS deja
                      // el recuadro en negro porque ignora preload="metadata".
                      // Va muted y playsInline para que el navegador acepte
                      // pintarlo; se reproduce desde el enlace "Ver", no aquí,
                      // porque este recuadro es el botón de selección.
                      <video
                        src={`${c.url}#t=0.1`}
                        preload="metadata"
                        muted
                        playsInline
                        className="aspect-[9/16] w-full object-cover"
                      />
                    ) : (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={c.url} alt="" className="aspect-[9/16] w-full object-cover" />
                    )
                  ) : c.miniatura ? (
                    // El archivo ya solo está en Drive: la miniatura guardada
                    // muestra qué es, y se abre con "Ver en Drive".
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={c.miniatura} alt="" loading="lazy" className="aspect-[9/16] w-full object-cover" />
                  ) : (
                    <div className="flex aspect-[9/16] w-full items-center justify-center bg-cream/5 text-xs text-cream/40">
                      sin archivo
                    </div>
                  )}
                </button>
                {c.campana && <p className="mt-1 truncate text-xs text-cream/70">{c.campana}</p>}
                <p
                  className="mt-1 flex items-center gap-1 text-xs text-cream/50"
                  title={`Capturada ${horaPublicacion(c.captured_at)}`}
                >
                  {c.media_type === "VIDEO" ? "🎬" : "🖼"}
                  {c.menciona_marca && <span title="Etiquetó a la marca">🏷</span>}
                  {/* Publicación, no captura: es el dato que se contrasta con
                      la hora del aviso cuando algo no se descargó. */}
                  {horaPublicacion(c.taken_at)}
                </p>
                {(c.url || c.drive_url) && (
                  <span className="flex flex-wrap gap-x-3">
                    {/* Reproducir dentro del recuadro pelearía con el botón de
                        selección: se abre aparte, donde el navegador pone sus
                        propios controles. */}
                    {c.url && (
                      <>
                        <a
                          href={c.url}
                          target="_blank"
                          rel="noopener"
                          className="text-xs underline text-cream/60 hover:text-cream"
                        >
                          Ver
                        </a>
                        <a href={c.url} download className="text-xs underline text-cream/60 hover:text-cream">
                          Descargar
                        </a>
                      </>
                    )}
                    {/* La copia del respaldo: queda aunque el archivo salga de Supabase. */}
                    {c.drive_url && (
                      <a
                        href={c.drive_url}
                        target="_blank"
                        rel="noopener"
                        className="whitespace-nowrap text-xs underline text-cream/60 hover:text-cream"
                      >
                        Ver en Drive
                      </a>
                    )}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </>
  );
}
