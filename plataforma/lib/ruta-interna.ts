// `next` llega en la URL y decide a dónde va la persona después de entrar.
// Solo se aceptan rutas de esta misma app: "/algo", nunca "//otro-sitio",
// "/\otro-sitio" ni algo que, pegado al dominio, apunte a otro lado.
export function rutaInterna(next: string | null | undefined, porDefecto: string): string {
  if (!next || !/^\/(?![/\\])/.test(next) || /[\s\\]/.test(next)) return porDefecto;
  return next;
}
