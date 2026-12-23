import { listarCapturas, campanasDeCapturas, type CapturaGuardada } from "@/lib/captura.server";
import { borrarCapturas, cambiarCampana } from "./actions";
import { Galeria } from "./galeria";

export const dynamic = "force-dynamic";

export const metadata = { title: "Historias capturadas · Seedings" };

// Lo que guardó el descargador. Filtros por creador (?ig=) y por campaña (?campana=).
export default async function CapturasPage({
  searchParams,
}: {
  searchParams: Promise<{ ig?: string; campana?: string }>;
}) {
  const { ig, campana } = await searchParams;

  let capturas: CapturaGuardada[] = [];
  let campanas: string[] = [];
  let error = false;
  try {
    [capturas, campanas] = await Promise.all([
      listarCapturas({ username: ig?.trim().toLowerCase() || undefined, campana: campana || undefined }),
      campanasDeCapturas(),
    ]);
  } catch (e) {
    // El detalle técnico va al registro del servidor; al equipo se le dice qué
    // hacer. Si falta una columna, falta aplicar su migración.
    console.error("[capturas] listar:", e);
    capturas = [];
    error = true;
  }

  return (
    <section className="py-8">
      <h1 className="font-display text-2xl font-semibold">Historias capturadas</h1>
      <p className="mt-1 text-sm text-cream/60">
        Las historias de Instagram que guardamos de cada creador, con las más nuevas primero.
      </p>

      {error ? (
        <p className="mt-6 rounded-lg bg-amber-500/10 p-3 text-sm text-amber-200">
          No pudimos cargar las historias. Recarga la página en un minuto y, si sigue igual, avísale a Alfredo.
        </p>
      ) : (
        <Galeria
          capturas={capturas}
          filtro={ig ?? ""}
          campana={campana ?? ""}
          campanas={campanas}
          onAsignar={cambiarCampana}
          onBorrar={borrarCapturas}
        />
      )}
    </section>
  );
}
