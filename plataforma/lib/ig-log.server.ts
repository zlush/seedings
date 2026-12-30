import "server-only";
import { createAdminClient } from "@/lib/supabase/server";

// Rastro de la conexión con Instagram, en webhook_events. Sin esto, los fallos
// previos al canje (state, sesión) desaparecían sin dejar nada que diagnosticar.
// Se registra también el inicio y la desconexión: quien parte y no vuelve de
// Instagram, o suelta su cuenta, no dejaba huella (2026-12-11).
export async function logIg(payload: Record<string, unknown>): Promise<void> {
  try {
    await createAdminClient().from("webhook_events").insert({ field: "debug_ig_token", payload });
  } catch {}
}
