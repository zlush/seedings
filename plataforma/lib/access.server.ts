import "server-only";
import { createAdminClient } from "@/lib/supabase/server";
import { ghlEnabled, upsertContactFields, sendGhlEmail } from "@/lib/ghl.server";
import { siteUrl } from "@/lib/site-url";
import { emailHtml } from "@/lib/email-template";
import { rutaInterna } from "@/lib/ruta-interna";

// ============================================================================
// Acceso por correo SIN SMTP de Supabase: generamos el magic link nosotros
// y lo enviamos por GHL (dominio m.seedings.cl). De paso, cada persona que
// pide acceso queda creada como contacto en el CRM.
// ============================================================================

function accessEmailHtml(link: string): string {
  return emailHtml({
    eyebrow: "Seedings Lab · Creadores",
    title: "Tu acceso a la plataforma",
    body: "Entra con un clic para ver tu campaña, tu brief y conectar tu Instagram.",
    ctaLabel: "Entrar a Seedings",
    link,
    footer: "El enlace es personal y sirve una vez. Si no pediste este acceso, ignora este correo.",
    preheader: "Entra a ver tu campaña y conectar tu Instagram.",
  });
}

// Acceso al panel del equipo. A diferencia del de creadoras, NUNCA crea la
// cuenta: solo sirve para quien ya es del equipo (quien llama valida con
// isAdmin). El enlace deja a la persona dentro del panel, donde puede fijar
// una contraseña nueva.
export async function sendAdminAccessEmail(email: string): Promise<{ ok?: boolean; error?: string }> {
  const clean = email.trim().toLowerCase();
  if (!ghlEnabled()) return { error: "El envío de correos no está configurado." };

  const db = createAdminClient();
  const { data, error } = await db.auth.admin.generateLink({ type: "magiclink", email: clean });
  if (error || !data.properties) return { error: "No pudimos generar el acceso. Reintenta." };

  const link = `${siteUrl()}/auth/confirm?token_hash=${data.properties.hashed_token}&type=magiclink&next=${encodeURIComponent("/admin")}`;

  try {
    const contactId = await upsertContactFields(clean, { link });
    await sendGhlEmail(
      contactId,
      "Tu acceso al panel de Seedings",
      emailHtml({
        eyebrow: "Seedings Lab · Equipo",
        title: "Entra al panel",
        body: "Usa este enlace para entrar al panel de administración. Una vez adentro puedes fijar una contraseña nueva desde Cambiar contraseña.",
        ctaLabel: "Entrar al panel",
        link,
        footer: "El enlace es personal y sirve una vez. Si no lo pediste, ignora este correo.",
        preheader: "Enlace para entrar al panel del equipo.",
      }),
    );
  } catch (e) {
    return { error: errorDeEnvio(e) };
  }

  return { ok: true };
}

// Invitación a conectar Instagram para una creadora que etiquetó a la marca.
//
// El enlace hace dos cosas de un solo clic: la deja con sesión iniciada y la
// lleva directo a autorizar Instagram (next=/api/auth/ig). Si todavía no tenía
// cuenta en la plataforma, se le crea, igual que en el registro abierto.
export async function sendConnectInvite(contacto: {
  id: string;
  email: string;
  name: string;
}): Promise<{ ok?: boolean; error?: string }> {
  const clean = contacto.email.trim().toLowerCase();
  if (!clean.includes("@")) return { error: "Correo inválido." };
  if (!ghlEnabled()) return { error: "El envío de correos no está configurado." };

  const db = createAdminClient();
  await db.auth.admin.createUser({ email: clean, email_confirm: true }).catch(() => {});

  const { data, error } = await db.auth.admin.generateLink({ type: "magiclink", email: clean });
  if (error || !data.properties) return { error: "No pudimos generar el enlace." };

  const link = `${siteUrl()}/auth/confirm?token_hash=${data.properties.hashed_token}&type=magiclink&next=${encodeURIComponent("/api/auth/ig")}`;
  const nombre = contacto.name.trim().split(/\s+/)[0] ?? "";

  try {
    await sendGhlEmail(
      contacto.id,
      "Gracias por etiquetarnos: conecta tu Instagram",
      emailHtml({
        eyebrow: "Seedings Lab · Creadores",
        title: "Vimos tu historia",
        body:
          `Hola${nombre ? ` ${nombre}` : ""}: vimos que etiquetaste a <strong>@seedings.cl</strong> en tu historia de Instagram. ¡Gracias!` +
          `<br><br>Si conectas tu cuenta, medimos solos el alcance y las reproducciones de tus historias de campaña, sin que tengas que mandarnos capturas.` +
          `<br><br>Es un solo toque: el botón te deja dentro de la plataforma y te lleva directo a conectar Instagram. Hazlo desde <strong>Chrome o Safari</strong>, no desde dentro de Instagram.`,
        ctaLabel: "Conectar mi Instagram",
        link,
        footer:
          "Te escribimos porque etiquetaste a Seedings en una historia. Si no quieres recibir este tipo de mensajes, responde este correo y no te volveremos a escribir.",
        preheader: "Conecta tu Instagram y medimos tus historias sin capturas.",
      }),
    );
  } catch (e) {
    return { error: errorDeEnvio(e) };
  }

  return { ok: true };
}

// Genera el magic link y lo envía por GHL. `next` es la ruta post-login.
export async function sendAccessEmail(
  email: string,
  opts: { next?: string } = {},
): Promise<{ ok?: boolean; error?: string }> {
  const clean = email.trim().toLowerCase();
  if (!clean.includes("@")) return { error: "Correo inválido." };
  if (!ghlEnabled()) return { error: "El envío de correos no está configurado." };

  const db = createAdminClient();

  // 1) Usuario de auth (crear si no existe).
  await db.auth.admin.createUser({ email: clean, email_confirm: true }).catch(() => {});

  // 2) Magic link propio (token_hash — no usa el SMTP de Supabase).
  const { data, error } = await db.auth.admin.generateLink({ type: "magiclink", email: clean });
  if (error || !data.properties) return { error: "No pudimos generar tu acceso. Reintenta." };

  const base = siteUrl();
  const next = encodeURIComponent(rutaInterna(opts.next, "/onboarding"));
  const link = `${base}/auth/confirm?token_hash=${data.properties.hashed_token}&type=magiclink&next=${next}`;

  // 3) Contacto en el CRM + correo desde m.seedings.cl.
  try {
    const contactId = await upsertContactFields(clean, { link });
    await sendGhlEmail(contactId, "Tu acceso a Seedings 🌱", accessEmailHtml(link));
  } catch (e) {
    return { error: errorDeEnvio(e) };
  }

  return { ok: true };
}

// El detalle técnico va al log, no a la pantalla: lo lee la creadora y no
// debe nombrar al proveedor del CRM. La baja voluntaria de correos es el
// único caso que ella puede resolver, así que es el único que se explica.
function errorDeEnvio(e: unknown): string {
  const msg = e instanceof Error ? e.message : String(e);
  console.error("[access] envío de correo falló:", msg);
  if (/unsubscribed/i.test(msg)) {
    return "Tu correo está dado de baja de nuestros envíos, así que no pudimos mandarte el enlace. Escríbenos por WhatsApp y te ayudamos a entrar.";
  }
  return "No pudimos enviar el correo. Reintenta en unos minutos.";
}
