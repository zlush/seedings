// Helpers puros de la captura de historias. Sin red ni base, para poder
// testear la forma exacta del payload que recibe el workflow de GHL.

import { normalizarHandle } from "./ig-handle";

export type PayloadCapturaInput = {
  creador: string;
  contactId: string | null;
  etiquetaAMarca: boolean;
  media: string[];
  capturadoEn: string; // ISO
};

export type PayloadCaptura = {
  evento: "historia_capturada";
  creador: string;
  instagram: string;
  contactId: string | null;
  historias: number;
  etiqueta_a_marca: boolean;
  capturado_en: string;
  media: string[];
};

// Un webhook entrante de GHL identifica contactos bien por correo o teléfono,
// no por @ de Instagram. Por eso el contactId se resuelve de nuestro lado y
// viaja ya listo: así el workflow actúa sobre un contacto conocido.
export function construirPayloadCaptura({
  creador,
  contactId,
  etiquetaAMarca,
  media,
  capturadoEn,
}: PayloadCapturaInput): PayloadCaptura {
  return {
    evento: "historia_capturada",
    creador,
    instagram: `@${creador}`,
    contactId,
    historias: media.length,
    etiqueta_a_marca: etiquetaAMarca,
    capturado_en: capturadoEn,
    media,
  };
}

// Fecha y hora de publicación en horario de Chile, para la galería.
//
// La fila guarda un ISO en UTC, y en septiembre Chile va tres horas atrás: una
// historia de las 22:30 se ve publicada "mañana" si se corta el ISO a diez
// caracteres, que es lo que hacía la galería antes. Intl resuelve el huso y el
// horario de verano sin tabla propia.
const FORMATO = new Intl.DateTimeFormat("es-CL", {
  timeZone: "America/Santiago",
  day: "2-digit",
  month: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

// Para leer de un vistazo en la tarjeta: "23 dic, 17:31". El mes sale de una
// lista propia porque Intl lo abrevia distinto según la versión ("sept", "sept.").
export function fechaTarjeta(iso: string | null | undefined): string {
  if (!iso) return "Sin fecha";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "Sin fecha";
  const partes = Object.fromEntries(FORMATO.formatToParts(d).map((p) => [p.type, p.value]));
  const cero = (v: string) => v.padStart(2, "0");
  return `${Number(partes.day)} ${MESES[Number(partes.month) - 1]}, ${cero(partes.hour)}:${cero(partes.minute)}`;
}

// Nombre para mostrar en la tarjeta. Solo lleva "@" cuando es un usuario de
// Instagram confirmado: las capturas que salieron de la conversación del CRM
// (ig_media_id "ghl:…") guardan el nombre del contacto, y ponerle "@" lo hacía
// pasar por una cuenta que no existe.
export function nombreCreador(c: { username: string; ig_media_id: string }): string {
  const nombre = c.username.trim().replace(/^@+/, "");
  if (!nombre) return "Sin nombre";
  const esCuenta = !c.ig_media_id.startsWith("ghl:") && normalizarHandle(nombre) === nombre.toLowerCase();
  return esCuenta ? `@${nombre}` : nombre;
}

// Dónde está el archivo hoy, dicho como lo entiende el equipo. Mientras siga en
// el panel se abre desde aquí, aunque ya tenga copia en Drive.
export function dondeEsta(c: { url: string | null; drive_url: string | null }): "En el panel" | "En Drive" | "Sin archivo" {
  if (c.url) return "En el panel";
  return c.drive_url ? "En Drive" : "Sin archivo";
}

// Opción del filtro para las capturas que no tienen campaña asignada.
export const SIN_CAMPANA = "(sin campaña)";

// Campaña escrita a mano en la galería. Vacío o "(sin campaña)" la quita.
export function campanaEditada(texto: string | null | undefined): string | null {
  const t = (texto ?? "").trim();
  if (!t || t === SIN_CAMPANA) return null;
  return t.slice(0, 120);
}

export type FiltroCampana ={ tipo: "contiene"; patron: string } | { tipo: "sin" };

// El filtro por creador busca por contenido: las capturas que vienen del CRM se
// guardan con el nombre de pantalla ("Isadora 👩🏻"), no con el @ exacto.
export function filtroCreador(texto: string | null | undefined): string | null {
  const t = (texto ?? "").trim().replace(/^@+/, "");
  if (!t) return null;
  return `%${t.replace(/[\\%_]/g, (c) => "\\" + c)}%`;
}

// El filtro de campaña es texto libre: "spot" trae "Camp. Spot Essence" y
// "Campaña Difusor Spot Essence", porque los nombres del CRM no son uniformes.
// Devuelve el patrón ILIKE con los comodines escritos por el usuario escapados.
export function filtroCampana(texto: string | null | undefined): FiltroCampana | null {
  const t = (texto ?? "").trim();
  if (!t) return null;
  if (t === SIN_CAMPANA) return { tipo: "sin" };
  const escapado = t.replace(/[\\%_]/g, (c) => "\\" + c);
  return { tipo: "contiene", patron: `%${escapado}%` };
}
