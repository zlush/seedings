import { notFound } from "next/navigation";
import type { CapturaGuardada } from "@/lib/captura.server";
import { Demo } from "./demo";

export const dynamic = "force-dynamic";
export const metadata = { title: "Demo · Historias capturadas", robots: { index: false } };

// Página de prueba con datos inventados. No se fusiona a main, y si llegara a
// producción respondería 404.
const NOMBRES = ["demo.cocina", "Persona Ejemplo", "demo_viajes", "Nombre De Prueba Bastante Largo", "demo.deco", "Contacto Demo ✨", "ejemplo_uno", "Cuenta Ficticia"];
const CAMPANAS = [null, null, "Campaña Demo Norte", null, null, "Campaña Demo de Nombre Muy Largo Para Probar", null];

function filas(): CapturaGuardada[] {
  const base = Date.parse("2026-12-23T20:31:00Z");
  return Array.from({ length: 46 }, (_, i) => {
    const fecha = new Date(base - i * 9.7 * 3600_000).toISOString();
    const nombre = NOMBRES[i % NOMBRES.length];
    const reciente = i < 5;
    return {
      id: `demo-${i}`,
      username: i < NOMBRES.length ? nombre : `${nombre}${/[A-Z]/.test(nombre) ? " " : "_"}${i + 1}`,
      ig_media_id: /[A-Z]/.test(nombre) ? `ghl:demo${i}` : `${1000 + i}`,
      media_type: "IMAGE",
      taken_at: fecha,
      menciona_marca: true,
      menciones: [],
      captured_at: fecha,
      campana: CAMPANAS[i % CAMPANAS.length],
      drive_url: reciente ? null : "https://drive.google.com/",
      url: reciente ? `/demo-capturas/img/${i}` : null,
      miniatura: reciente ? null : `/demo-capturas/img/${i}`,
    };
  });
}

export default async function DemoCapturas({ searchParams }: { searchParams: Promise<{ ig?: string; campana?: string }> }) {
  if (process.env.VERCEL_ENV === "production") notFound();
  const { ig, campana } = await searchParams;
  return (
    <div className="mx-auto w-full max-w-3xl px-6 py-10">
      <header className="border-b border-cream/15 pb-5 font-display text-xl font-semibold tracking-tight">
        🌱 Seedings · Equipo <span className="font-sans text-xs font-normal text-gold">datos de ejemplo</span>
      </header>
      <section className="py-8">
        <h1 className="font-display text-2xl font-semibold">Historias capturadas</h1>
        <p className="mt-1 text-sm text-cream/60">
          Las historias de Instagram que guardamos de cada creador, con las más nuevas primero.
        </p>
        <Demo iniciales={filas()} ig={ig ?? ""} campana={campana ?? ""} />
      </section>
    </div>
  );
}
