import { describe, it, expect } from "vitest";
import { construirPayloadCaptura, filtroCampana, SIN_CAMPANA, campanaEditada, filtroCreador, fechaTarjeta, nombreCreador, dondeEsta } from "./captura";

describe("campanaEditada", () => {
  it("guarda el texto sin espacios sobrantes", () => {
    expect(campanaEditada("  CASA IDEAS OSORNO ")).toBe("CASA IDEAS OSORNO");
  });

  it("vacío o '(sin campaña)' quita la campaña", () => {
    expect(campanaEditada("")).toBeNull();
    expect(campanaEditada("   ")).toBeNull();
    expect(campanaEditada(SIN_CAMPANA)).toBeNull();
  });

  it("corta nombres absurdamente largos", () => {
    expect(campanaEditada("x".repeat(500))).toHaveLength(120);
  });
});

describe("filtroCampana", () => {
  it("busca el texto en cualquier parte del nombre, sin importar mayúsculas", () => {
    expect(filtroCampana("spot")).toEqual({ tipo: "contiene", patron: "%spot%" });
    expect(filtroCampana("  Casa Ideas Osorno ")).toEqual({ tipo: "contiene", patron: "%Casa Ideas Osorno%" });
  });

  it("escapa los comodines: un % o un _ escrito se busca literal", () => {
    expect(filtroCampana("50%_off")).toEqual({ tipo: "contiene", patron: String.raw`%50\%\_off%` });
  });

  it("'sin campaña' pide las capturas sin campaña; vacío no filtra", () => {
    expect(filtroCampana(SIN_CAMPANA)).toEqual({ tipo: "sin" });
    expect(filtroCampana("")).toBeNull();
    expect(filtroCampana("   ")).toBeNull();
    expect(filtroCampana(undefined)).toBeNull();
  });
});

const base = {
  creador: "restaurador_de_recuerdos",
  contactId: "abc123",
  etiquetaAMarca: true,
  media: ["https://firmada/1.mp4", "https://firmada/2.jpg"],
  capturadoEn: "2026-09-04T18:40:00.000Z",
};

describe("construirPayloadCaptura", () => {
  it("arma el payload con el contacto ya resuelto", () => {
    // El contactId resuelto de nuestro lado es lo que permite que el workflow
    // actúe sobre un contacto conocido: por @ de Instagram no sabría cuál es.
    expect(construirPayloadCaptura(base)).toEqual({
      evento: "historia_capturada",
      creador: "restaurador_de_recuerdos",
      instagram: "@restaurador_de_recuerdos",
      contactId: "abc123",
      historias: 2,
      etiqueta_a_marca: true,
      capturado_en: "2026-09-04T18:40:00.000Z",
      media: ["https://firmada/1.mp4", "https://firmada/2.jpg"],
    });
  });

  it("manda contactId nulo cuando el creador no está en el CRM", () => {
    const p = construirPayloadCaptura({ ...base, contactId: null });
    expect(p.contactId).toBeNull();
    // Igual se avisa: que GHL decida si lo crea o lo ignora.
    expect(p.evento).toBe("historia_capturada");
  });

  it("cuenta las historias a partir de la media entregada", () => {
    expect(construirPayloadCaptura({ ...base, media: [] }).historias).toBe(0);
    expect(construirPayloadCaptura({ ...base, media: ["a", "b", "c"] }).historias).toBe(3);
  });
});

describe("filtroCreador", () => {
  it("busca por contenido: 'isadora' encuentra el nombre de pantalla completo", () => {
    expect(filtroCreador("isadora")).toBe("%isadora%");
  });

  it("ignora la @ inicial y los espacios", () => {
    expect(filtroCreador("  @pau.positivevibes ")).toBe("%pau.positivevibes%");
  });

  it("escapa los comodines que traen los @", () => {
    expect(filtroCreador("ema_tco")).toBe("%ema\\_tco%");
  });

  it("vacío no filtra", () => {
    expect(filtroCreador("  @ ")).toBeNull();
    expect(filtroCreador(undefined)).toBeNull();
  });
});

describe("fechaTarjeta", () => {
  it("se lee como la dice el equipo, en horario de Chile", () => {
    expect(fechaTarjeta("2026-12-23T20:31:00+00:00")).toBe("23 dic, 17:31");
  });

  it("cruza el cambio de día hacia atrás y deja la medianoche en 00", () => {
    expect(fechaTarjeta("2026-09-09T01:30:00+00:00")).toBe("8 sep, 22:30");
    expect(fechaTarjeta("2026-12-24T03:05:00+00:00")).toBe("24 dic, 00:05");
  });

  it("sin fecha lo dice", () => {
    expect(fechaTarjeta(null)).toBe("Sin fecha");
    expect(fechaTarjeta("cualquier cosa")).toBe("Sin fecha");
  });
});

describe("nombreCreador", () => {
  it("pone @ solo a las cuentas de Instagram", () => {
    expect(nombreCreador({ username: "cuenta.de_prueba", ig_media_id: "3712" })).toBe("@cuenta.de_prueba");
    expect(nombreCreador({ username: "@cuenta.de_prueba", ig_media_id: "3712" })).toBe("@cuenta.de_prueba");
  });

  it("el nombre que viene del CRM va sin @, aunque parezca una cuenta", () => {
    expect(nombreCreador({ username: "Persona de Prueba", ig_media_id: "ghl:abc" })).toBe("Persona de Prueba");
    expect(nombreCreador({ username: "prueba", ig_media_id: "ghl:abc" })).toBe("prueba");
  });

  it("sin nombre lo dice", () => {
    expect(nombreCreador({ username: "  ", ig_media_id: "ghl:abc" })).toBe("Sin nombre");
  });
});

describe("dondeEsta", () => {
  it("dice dónde se abre la historia", () => {
    expect(dondeEsta({ url: "https://x/1.mp4", drive_url: null })).toBe("En el panel");
    expect(dondeEsta({ url: "https://x/1.mp4", drive_url: "https://drive/1" })).toBe("En el panel");
    expect(dondeEsta({ url: null, drive_url: "https://drive/1" })).toBe("En Drive");
    expect(dondeEsta({ url: null, drive_url: null })).toBe("Sin archivo");
  });
});
