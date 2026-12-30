import Link from "next/link";
import { createClient, createAdminClient } from "@/lib/supabase/server";
import { ghlEnabled, findContactByEmail } from "@/lib/ghl.server";
import { t } from "@/lib/i18n";
import { getLang } from "@/lib/i18n.server";
import { pantallaConexion, RUTA_CAMBIAR_CUENTA } from "@/lib/ig-pantalla";
import { desconectarInstagram } from "./actions";
import { RegistroBoton } from "./registro-boton";
import { LogoutButton } from "../logout-button";

export const dynamic = "force-dynamic";

// Formulario de registro oficial (vive en GHL; alimenta los workflows del CRM).
const REGISTRO_FORM_URL = "https://link.seedings.cl/widget/form/ewXDwMDGrEnRlknSl2Eo";

export default async function OnboardingPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; connected?: string; desconectada?: string }>;
}) {
  const { error, connected, desconectada } = await searchParams;
  const lang = await getLang();
  const tx = t(lang).onboarding;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: creator } = await supabase
    .from("creators")
    .select("instagram_username, ig_user_id, registered_at")
    .eq("user_id", user!.id)
    .maybeSingle();

  let isRegistered = !!creator?.registered_at;
  const isConnected = !!creator?.ig_user_id;
  const { cuentaSoltada, rutaConectar } = pantallaConexion({
    isConnected,
    connected,
    desconectada,
    error,
  });

  // Auto-skip: si ya existe como contacto en el CRM (creadores históricos),
  // no le pedimos registrarse de nuevo.
  if (!isRegistered && user?.email && ghlEnabled()) {
    try {
      const contact = await findContactByEmail(user.email);
      if (contact) {
        const db = createAdminClient();
        await db
          .from("creators")
          .upsert(
            { user_id: user.id, registered_at: new Date().toISOString() },
            { onConflict: "user_id" },
          );
        isRegistered = true;
      }
    } catch {
      // best-effort: si GHL no responde, mostramos el formulario normal
    }
  }

  // ---- Paso 1 · Registro -------------------------------------------------------
  // Queda en español: el formulario de registro es de GHL y no sale en el flujo
  // que se graba para Meta.
  if (!isRegistered) {
    return (
      <main className="mx-auto flex min-h-screen w-full max-w-xl flex-col justify-center px-6 py-10">
        <p className="text-[12.5px] font-semibold uppercase tracking-[.16em] text-cream/70">
          Paso 1 de 2 · Registro
        </p>
        <h1 className="font-display mt-4 text-3xl font-semibold tracking-tight">
          Cuéntanos de ti
        </h1>
        <p className="mt-4 leading-relaxed text-cream/80">
          Completa tu registro para que podamos enviarte productos y asignarte campañas.{" "}
          <b className="text-paper">Usa este mismo correo: {user?.email}</b>
        </p>
        <div className="mt-6 overflow-hidden rounded-md border border-cream/20 bg-paper">
          <iframe
            src={REGISTRO_FORM_URL}
            title="Registro de creador Seedings"
            className="h-[900px] w-full"
          />
        </div>
        <div className="mt-6">
          <RegistroBoton />
        </div>
        <p className="mt-6 text-sm text-cream/50">
          ¿No eres tú ({user?.email})? <LogoutButton />
        </p>
      </main>
    );
  }

  // ---- Paso 2 · Conecta tus redes -------------------------------------------------
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center px-6">
      {/* Barra de progreso */}
      <div className="h-[3px] w-full rounded-full bg-cream/15">
        <div className="h-[3px] w-[85%] rounded-full bg-terra" />
      </div>
      <p className="mt-5 text-[12.5px] font-semibold uppercase tracking-[.16em] text-cream/70">
        {tx.step}
      </p>
      <h1 className="font-display mt-3 text-3xl font-semibold tracking-tight">{tx.title}</h1>
      <p className="mt-3 leading-relaxed text-cream/70">{tx.intro}</p>

      {cuentaSoltada && (
        <div className="mt-5 rounded-md border border-gold/50 bg-gold/10 p-4 text-sm leading-relaxed">
          <p className="font-semibold text-paper">{tx.releasedTitle}</p>
          <p className="mt-1">{tx.releasedBody}</p>
        </div>
      )}
      {error && tx.errors[error] && (
        <p className="mt-5 rounded-md border border-terra/60 bg-terra/15 p-4 text-sm leading-relaxed">
          {tx.errors[error]}
        </p>
      )}

      {/* Card Instagram */}
      <div className="mt-7 flex items-center gap-4 rounded-md border border-cream/20 bg-wine-deep/50 p-5">
        <span className="text-3xl" aria-hidden>
          📸
        </span>
        <div className="flex-1">
          <p className="font-semibold">Instagram</p>
          <p className="text-sm text-cream/60">
            {isConnected ? tx.connectedAs(creator!.instagram_username ?? "") : tx.ownPassword}
          </p>
        </div>
        {isConnected ? (
          <div className="flex items-center gap-3">
            <form action={desconectarInstagram}>
              <button
                type="submit"
                className="text-xs text-cream/45 underline underline-offset-4 transition hover:text-cream"
              >
                {tx.disconnect}
              </button>
            </form>
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gold text-lg font-bold text-wine">
              ✓
            </span>
          </div>
        ) : (
          <a
            href={rutaConectar}
            className="rounded-full bg-cream px-5 py-2.5 text-sm font-semibold text-wine transition hover:-translate-y-0.5 hover:bg-paper"
          >
            {tx.connect}
          </a>
        )}
      </div>

      {isConnected && (
        <p className="mt-3 text-sm text-cream/70">
          {tx.wrongAccount}{" "}
          <a
            href={RUTA_CAMBIAR_CUENTA}
            className="font-semibold text-cream underline underline-offset-4 hover:text-paper"
          >
            {tx.switchAccount}
          </a>
        </p>
      )}

      {/* Card TikTok (próximamente) */}
      <div className="mt-3 flex items-center gap-4 rounded-md border border-cream/10 bg-wine-deep/30 p-5 opacity-60">
        <span className="text-3xl" aria-hidden>
          🎵
        </span>
        <div className="flex-1">
          <p className="font-semibold">TikTok</p>
          <p className="text-sm text-cream/60">{tx.tiktok}</p>
        </div>
        <span className="rounded-full border border-cream/30 px-4 py-2 text-xs font-semibold text-cream/60">
          {tx.soon}
        </span>
      </div>

      {/* Siguiente / Omitir */}
      {isConnected ? (
        <Link
          href="/campana"
          className="mt-8 inline-flex items-center justify-center gap-2.5 rounded-full bg-cream px-7 py-4 font-semibold text-wine transition hover:-translate-y-0.5 hover:bg-paper"
        >
          {tx.next} <span className="font-display italic">→</span>
        </Link>
      ) : (
        <>
          <span className="mt-8 inline-flex cursor-not-allowed items-center justify-center rounded-full bg-cream/20 px-7 py-4 font-semibold text-cream/40">
            {tx.next}
          </span>
          <Link
            href="/campana"
            className="mt-4 text-center text-sm text-cream/60 underline underline-offset-4 hover:text-cream"
          >
            {tx.skip}
          </Link>
        </>
      )}

      {!isConnected && (
        <div className="mt-6 rounded-md border border-cream/20 bg-wine-deep/40 p-4">
          <p className="text-[11px] font-semibold uppercase tracking-[.14em] text-cream/60">
            {tx.before}
          </p>
          <p className="mt-2 text-sm leading-relaxed text-cream/70">
            {tx.acctA} <b className="text-paper">{tx.creator}</b> {tx.or}{" "}
            <b className="text-paper">{tx.business}</b>
            {tx.acctB}
          </p>
          <p className="mt-3 text-xs leading-relaxed text-cream/40">
            {tx.tipA} {tx.tipConnect} {tx.tipB} <b>{tx.tipOpen}</b>.
          </p>
          <a
            href="/api/auth/instagram"
            className="mt-4 inline-block text-xs text-cream/35 underline underline-offset-4 hover:text-cream/60"
          >
            {tx.facebook}
          </a>
        </div>
      )}

      <p className="mt-8 text-sm text-cream/50">
        {tx.notYou(user?.email ?? "")} <LogoutButton lang={lang} />
      </p>
    </main>
  );
}
