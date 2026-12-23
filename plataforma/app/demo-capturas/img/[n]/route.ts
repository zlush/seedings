// Imágenes de ejemplo generadas: figuras y colores, sin fotos ni caras.
const TONOS = [["#a8503f", "#c9a567"], ["#4a5d4f", "#d8c99b"], ["#5b4a6b", "#d9a5a0"], ["#2f5d62", "#e0c9a6"], ["#7a4b2a", "#ecd9b0"]];

export async function GET(_: Request, { params }: { params: Promise<{ n: string }> }) {
  const n = Number((await params).n) || 0;
  const [a, b] = TONOS[n % TONOS.length];
  const y = 260 + ((n * 97) % 260);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="360" height="640"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="360" height="640" fill="url(#g)"/><circle cx="${90 + ((n * 53) % 180)}" cy="${y}" r="${60 + ((n * 31) % 60)}" fill="#fff" opacity=".22"/><rect x="40" y="520" width="${140 + ((n * 41) % 140)}" height="26" rx="13" fill="#fff" opacity=".35"/><text x="180" y="330" font-family="sans-serif" font-size="30" fill="#fff" opacity=".75" text-anchor="middle">Ejemplo ${n + 1}</text></svg>`;
  return new Response(svg, { headers: { "Content-Type": "image/svg+xml", "Cache-Control": "public, max-age=3600" } });
}
