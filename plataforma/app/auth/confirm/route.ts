import { NextResponse, type NextRequest } from "next/server";
import { type EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { rutaInterna } from "@/lib/ruta-interna";

// Confirma el acceso. Soporta dos formatos:
//  - ?code=...                 (magic link normal enviado por email, flujo PKCE)
//  - ?token_hash=...&type=...  (link generado con admin.generateLink, sin email)
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const next = rutaInterna(searchParams.get("next"), "/onboarding");
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;

  const supabase = await createClient();

  if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
    if (!error) return NextResponse.redirect(`${origin}${next}`);
  } else if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(`${origin}${next}`);
  }

  // El enlace sirve una sola vez. Se conserva el destino para que, al pedir
  // otro, la persona siga donde iba.
  return NextResponse.redirect(`${origin}/login?error=auth&next=${encodeURIComponent(next)}`);
}
