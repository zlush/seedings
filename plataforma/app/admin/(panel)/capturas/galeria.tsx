"use client";

import { useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import type { borrarCapturas, cambiarCampana } from "./actions";
import { dondeEsta, fechaTarjeta, nombreCreador, SIN_CAMPANA } from "@/lib/captura";
import type { CapturaGuardada } from "@/lib/captura.server";

const historias = (n: number) => `${n} ${n === 1 ? "historia" : "historias"}`;

export function Galeria({
  capturas,
  filtro,
  campana,
  campanas,
  onAsignar,
  onBorrar,
}: {
  capturas: CapturaGuardada[];
  filtro: string;
  campana: string;
  campanas: string[];
  onAsignar: typeof cambiarCampana;
  onBorrar: typeof borrarCapturas;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [ig, setIg] = useState(filtro);
  const [camp, setCamp] = useState(campana);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [nuevaCamp, setNuevaCamp] = useState("");
  const [msg, setMsg] = useState<{ texto: string; error: boolean } | null>(null);
  const [accion, setAccion] = useState<"asignar" | "borrar" | null>(null);
  const [pendiente, startTransition] = useTransition();

  // Solo cuenta lo que está a la vista: al filtrar, lo marcado antes que ya no
  // aparece no se puede borrar ni reasignar sin verlo.
  const marcadas = capturas.filter((c) => sel.has(c.id));
  const creadores = new Set(capturas.map((c) => c.username)).size;

  function filtrar() {
    const p = new URLSearchParams();
    if (ig.trim()) p.set("ig", ig.trim());
    if (camp.trim()) p.set("campana", camp.trim());
    router.push(p.size ? `${pathname}?${p}` : pathname);
  }

  function alternar(id: string) {
    setMsg(null);
    setSel((prev) => {
      const s = new Set(prev);
      if (s.has(id)) s.delete(id);
      else s.add(id);
      return s;
    });
  }

  // Si falla, la selección se conserva para poder reintentar.
  function terminar(error: string | undefined, listo: string) {
    setMsg({ texto: error ?? listo, error: Boolean(error) });
    if (error) return;
    setSel(new Set());
    setNuevaCamp("");
    router.refresh();
  }

  function asignar() {
    const nombre = nuevaCamp.trim();
    if (!marcadas.length || !nombre) return;
    setAccion("asignar");
    startTransition(async () => {
      const r = await onAsignar(marcadas.map((c) => c.id), nombre);
      const n = r.actualizadas ?? 0;
      terminar(
        r.error,
        nombre === SIN_CAMPANA
          ? `${historias(n)} sin campaña.`
          : `${historias(n)} en la campaña «${nombre}».`,
      );
    });
  }

  function borrar() {
    if (!marcadas.length) return;
    const sinCopia = marcadas.filter((c) => !c.drive_url).length;
    const aviso = sinCopia
      ? `Ojo: ${sinCopia === marcadas.length ? (sinCopia === 1 ? "no tiene" : "ninguna tiene") : `${sinCopia} no ${sinCopia === 1 ? "tiene" : "tienen"}`} copia en Drive.`
      : "La copia en Drive se mantiene.";
    if (!confirm(`¿Borrar ${historias(marcadas.length)} del panel? No se puede deshacer. ${aviso}`)) return;

    setAccion("borrar");
    startTransition(async () => {
      const r = await onBorrar(marcadas.map((c) => c.id));
      const n = r.borradas ?? 0;
      terminar(r.error, `${historias(n)} ${n === 1 ? "borrada" : "borradas"}.`);
    });
  }

  return (
    <>
      {/* text-base en el celular: con letra más chica, iOS hace zoom al tocar
          un campo y la página queda corrida. */}
      <form
        className="mt-6 grid gap-2 sm:grid-cols-[1fr_1fr_auto]"
        onSubmit={(e) => {
          e.preventDefault();
          filtrar();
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
          className="min-w-0 rounded-lg border border-cream/20 bg-transparent px-3 py-2 text-base sm:text-sm"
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
          placeholder="Filtrar por nombre o @usuario"
          aria-label="Filtrar por nombre o usuario de Instagram"
          className="min-w-0 rounded-lg border border-cream/20 bg-transparent px-3 py-2 text-base sm:text-sm"
        />
        <button className="rounded-lg border border-cream/20 px-4 py-2 text-sm">Filtrar</button>
      </form>

      {capturas.length > 0 ? (
        <p className="mt-6 text-sm text-cream/60">
          {historias(capturas.length)} · {creadores} {creadores === 1 ? "creador" : "creadores"}
        </p>
      ) : (
        <p className="mt-8 text-sm text-cream/60">
          {filtro || campana
            ? "No hay historias con ese filtro. Las de meses anteriores están en Google Drive, en Videos Seedings → Historias capturadas."
            : "Todavía no hay historias guardadas."}
        </p>
      )}

      <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
        {capturas.map((c) => (
          <Tarjeta key={c.id} c={c} marcada={sel.has(c.id)} onMarcar={() => alternar(c.id)} />
        ))}
      </ul>

      {/* Pegada al borde de abajo: en el celular queda a mano del pulgar y se
          ve sin volver al inicio de la página. */}
      {(marcadas.length > 0 || msg) && (
        <div className="sticky bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-10 mt-6 rounded-xl border border-cream/20 bg-wine-deep p-3 text-sm shadow-xl shadow-black/40">
          {msg && (
            <div role="status" className="flex items-center justify-between gap-3">
              <p className={msg.error ? "text-amber-200" : ""}>{msg.texto}</p>
              <button onClick={() => setMsg(null)} className="shrink-0 px-2 py-1 text-cream/70 underline">
                Cerrar
              </button>
            </div>
          )}
          {marcadas.length > 0 && (
            <div className={`flex flex-col gap-2 sm:flex-row sm:items-center ${msg ? "mt-3" : ""}`}>
              <div className="flex items-center justify-between gap-3 sm:mr-auto">
                <span className="font-semibold">
                  {marcadas.length} {marcadas.length === 1 ? "seleccionada" : "seleccionadas"}
                </span>
                <button onClick={() => setSel(new Set())} className="px-2 py-1 text-cream/70 underline">
                  Quitar selección
                </button>
              </div>
              <input
                value={nuevaCamp}
                onChange={(e) => setNuevaCamp(e.target.value)}
                list="campanas-capturas"
                placeholder="Nombre de la campaña"
                aria-label="Campaña para las historias seleccionadas"
                className="min-w-0 rounded-lg border border-cream/20 bg-transparent px-3 py-2 text-base sm:w-48 sm:text-sm"
              />
              <div className="grid grid-cols-[1fr_auto] gap-2">
                <button
                  onClick={asignar}
                  disabled={!nuevaCamp.trim() || pendiente}
                  className="rounded-lg bg-cream px-4 py-2 font-medium text-wine disabled:opacity-40"
                >
                  {pendiente && accion === "asignar" ? "Asignando…" : "Asignar campaña"}
                </button>
                <button
                  onClick={borrar}
                  disabled={pendiente}
                  className="rounded-lg border border-red-400/60 px-4 py-2 text-red-200 disabled:opacity-40"
                >
                  {pendiente && accion === "borrar" ? "Borrando…" : "Borrar"}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </>
  );
}

function Tarjeta({ c, marcada, onMarcar }: { c: CapturaGuardada; marcada: boolean; onMarcar: () => void }) {
  const nombre = nombreCreador(c);
  const lugar = dondeEsta(c);
  const fecha = fechaTarjeta(c.taken_at);
  // Se abre aparte, donde el navegador pone sus propios controles de video. Si
  // el archivo ya no está en el panel, se abre la copia de Drive.
  const abrir = c.url ?? c.drive_url;

  return (
    <li
      className={`relative overflow-hidden rounded-xl bg-cream/5 ring-2 ${marcada ? "ring-gold" : "ring-transparent"}`}
    >
      {abrir ? (
        <a
          href={abrir}
          target="_blank"
          rel="noopener"
          aria-label={`Abrir la historia de ${nombre} del ${fecha}`}
          className="block"
        >
          <Miniatura c={c} />
        </a>
      ) : (
        <Miniatura c={c} />
      )}

      {/* El área que se toca es más grande que la casilla, para el dedo. */}
      <label className="absolute left-0 top-0 cursor-pointer p-2">
        <span className="flex rounded-md bg-black/60 p-1.5">
          <input
            type="checkbox"
            checked={marcada}
            onChange={onMarcar}
            aria-label={`Seleccionar la historia de ${nombre} del ${fecha}`}
            className="size-5 cursor-pointer accent-gold"
          />
        </span>
      </label>
      <span className="pointer-events-none absolute right-2 top-2 rounded-md bg-black/60 px-2 py-1 text-xs text-cream">
        {lugar}
      </span>

      <div className="space-y-1 p-2.5 text-xs">
        <p className="truncate text-sm font-semibold" title={nombre}>
          {nombre}
        </p>
        {c.campana ? (
          <p className="truncate text-cream/80" title={c.campana}>
            {c.campana}
          </p>
        ) : (
          <p className="w-fit rounded bg-gold/20 px-1.5 text-gold">Sin campaña</p>
        )}
        <p className="text-cream/60">{fecha}</p>
        {abrir && (
          <p className="flex flex-wrap gap-x-3 pt-0.5">
            {c.url && (
              <>
                <a href={c.url} target="_blank" rel="noopener" className="py-1 text-cream/80 underline hover:text-cream">
                  Ver
                </a>
                <a href={c.url} download className="py-1 text-cream/80 underline hover:text-cream">
                  Descargar
                </a>
              </>
            )}
            {c.drive_url && (
              <a
                href={c.drive_url}
                target="_blank"
                rel="noopener"
                className="whitespace-nowrap py-1 text-cream/80 underline hover:text-cream"
              >
                Ver en Drive
              </a>
            )}
          </p>
        )}
      </div>
    </li>
  );
}

function Miniatura({ c }: { c: CapturaGuardada }) {
  if (c.url && c.media_type === "VIDEO") {
    // El "#t=0.1" pide el primer fotograma: sin eso, iOS deja el recuadro en
    // negro porque ignora preload="metadata". Va muted y playsInline para que
    // el navegador acepte pintarlo.
    return (
      <video
        src={`${c.url}#t=0.1`}
        preload="metadata"
        muted
        playsInline
        className="aspect-[9/16] w-full object-cover"
      />
    );
  }
  // Sin el archivo (ya solo está en Drive), la miniatura guardada muestra qué es.
  const imagen = c.url ?? c.miniatura;
  if (imagen) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={imagen} alt="" loading="lazy" className="aspect-[9/16] w-full object-cover" />;
  }
  return (
    <div className="flex aspect-[9/16] w-full items-center justify-center text-xs text-cream/50">Sin imagen</div>
  );
}
