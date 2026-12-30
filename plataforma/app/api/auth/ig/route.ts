import { NextResponse, type NextRequest } from "next/server";
import { INSTAGRAM_APP_ID } from "@/lib/ig-app";
import { createClient } from "@/lib/supabase/server";
import { isAdmin } from "@/lib/admin";
import { siteUrl } from "@/lib/site-url";
import { isInAppBrowser } from "@/lib/inapp";
import { signState } from "@/lib/oauth-state";
import { logIg } from "@/lib/ig-log.server";

// Business Login for Instagram: el creador entra con SU clave de Instagram.
// Sin Facebook, sin páginas. Instagram maneja la conversión a cuenta profesional.
const CREATOR_SCOPES = ["instagram_business_basic", "instagram_business_manage_insights"];
// La cuenta de marca además gestiona comentarios (donde llegan las menciones).
const BRAND_SCOPES = [...CREATOR_SCOPES, "instagram_business_manage_comments"];

export async function GET(request: NextRequest) {
  const origin = new URL(request.url).origin;
  const secret = process.env.SECRET_ENCRYPTION_KEY;
  if (!process.env.INSTAGRAM_APP_SECRET || !secret) {
    return NextResponse.redirect(`${origin}/onboarding?error=ig-config`);
  }

  // Dentro del navegador interno de Instagram/Facebook el login NO puede
  // completarse (se queda cargando). Mandamos a una pantalla que explica
  // cómo abrirlo en el navegador real.
  if (isInAppBrowser(request.headers.get("user-agent"))) {
    return NextResponse.redirect(`${origin}/abrir-en-navegador`);
  }

  // La sesión se exige ANTES de mandar a Instagram. Antes se descubría al
  // volver, cuando el código de Instagram ya estaba gastado y no había cómo
  // recuperar el intento.
  const params = new URL(request.url).searchParams;
  const isBrand = params.get("brand") === "1";
  // ?cambiar=1: quiere conectar OTRA cuenta, no la que tenga abierta el navegador.
  const cambiar = params.get("cambiar") === "1";
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.redirect(
      isBrand ? `${origin}/admin/login` : `${origin}/login?next=${encodeURIComponent("/api/auth/ig")}`,
    );
  }
  // ?brand=1 conecta la cuenta de marca (@seedings.cl) — solo admins.
  if (isBrand && !isAdmin(user.email)) return NextResponse.redirect(`${origin}/admin/login`);

  // El state va firmado y dice quién inició la conexión: el callback lo
  // verifica sin depender de una cookie (ver lib/oauth-state.ts).
  const state = signState({ uid: user.id, kind: isBrand ? "brand" : "creator" }, secret);

  // Meta compara el redirect_uri como TEXTO EXACTO entre diálogo y canje.
  const redirectUri = `${siteUrl()}/api/auth/ig/callback`;

  // La query se arma a mano, no con searchParams: `set()` percent-codifica el
  // redirect_uri (`https%3A%2F%2F…`) y el Business Login de Instagram compara
  // esa cadena tal como viene, no decodificada. La URL de ejemplo que genera
  // el propio panel de Meta la lleva SIN codificar; con la codificada, el canje
  // responde "redirect_uri is not identical" aunque ambas sean equivalentes.
  const query = [
    `client_id=${INSTAGRAM_APP_ID}`,
    `redirect_uri=${redirectUri}`,
    `scope=${encodeURIComponent((isBrand ? BRAND_SCOPES : CREATOR_SCOPES).join(","))}`,
    "response_type=code",
    `state=${state}`,
    // Documentado por Meta: obliga a entrar de nuevo aunque ya haya una sesión de
    // Instagram abierta. Solo al cambiar de cuenta; la primera vez sería un paso
    // de más.
    ...(cambiar ? ["force_reauth=true"] : []),
  ].join("&");
  // En el celular, los links de instagram.com los abre la app de Instagram, que
  // descarta la pantalla de permisos. Instagram publica sus excepciones en
  // /.well-known/apple-app-site-association y /.well-known/assetlinks.json:
  // iOS no captura `/oauth/authorize/*` (CON la barra final; sin ella cae en
  // "/*") y ni iOS ni Android capturan las URL con el fragmento `#weblink`.
  // El fragmento no llega al servidor y el navegador lo conserva en el 302
  // que Instagram hace a /oauth/authorize/third_party/.
  const dialog = `https://www.instagram.com/oauth/authorize/?${query}#weblink`;

  await logIg({
    step: "inicio",
    kind: isBrand ? "brand" : "creator",
    uid: user.id,
    cambiar,
    user_agent: (request.headers.get("user-agent") ?? "").slice(0, 200),
  });

  const res = NextResponse.redirect(dialog);
  // Solo una pista para el canje: si la cookie no vuelve, el callback
  // recalcula el mismo valor con siteUrl().
  res.cookies.set("ig_redirect_uri", redirectUri, {
    httpOnly: true,
    secure: origin.startsWith("https"),
    sameSite: "lax",
    maxAge: 30 * 60,
    path: "/",
  });
  return res;
}
