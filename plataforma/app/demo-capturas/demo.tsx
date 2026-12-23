"use client";

import { useState } from "react";
import { Galeria } from "@/app/admin/(panel)/capturas/galeria";
import { campanaEditada } from "@/lib/captura";
import type { CapturaGuardada } from "@/lib/captura.server";

// Asignar y borrar solo cambian esta lista en el navegador: nada llega a la base.
export function Demo({ iniciales, ig, campana }: { iniciales: CapturaGuardada[]; ig: string; campana: string }) {
  const [filas, setFilas] = useState(iniciales);
  const visibles = filas.filter(
    (c) =>
      c.username.toLowerCase().includes(ig.toLowerCase().replace(/^@/, "")) &&
      (campanaEditada(campana) ? (c.campana ?? "").toLowerCase().includes(campana.toLowerCase()) : !campana || !c.campana),
  );
  return (
    <Galeria
      capturas={visibles}
      filtro={ig}
      campana={campana}
      campanas={[...new Set(filas.flatMap((c) => c.campana ?? []))].sort()}
      onAsignar={async (ids, texto) => {
        setFilas((f) => f.map((c) => (ids.includes(c.id) ? { ...c, campana: campanaEditada(texto) } : c)));
        return { actualizadas: ids.length };
      }}
      onBorrar={async (ids) => {
        setFilas((f) => f.filter((c) => !ids.includes(c.id)));
        return { borradas: ids.length };
      }}
    />
  );
}
