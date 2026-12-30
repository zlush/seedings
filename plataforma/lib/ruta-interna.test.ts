import { describe, it, expect } from "vitest";
import { rutaInterna } from "./ruta-interna";

describe("rutaInterna", () => {
  it("deja pasar las rutas de la app", () => {
    expect(rutaInterna("/api/auth/ig", "/onboarding")).toBe("/api/auth/ig");
    expect(rutaInterna("/invitacion/abc?x=1", "/onboarding")).toBe("/invitacion/abc?x=1");
  });

  it("sin destino, usa el que corresponde por defecto", () => {
    expect(rutaInterna(null, "/onboarding")).toBe("/onboarding");
    expect(rutaInterna("", "/onboarding")).toBe("/onboarding");
  });

  it("no manda a otro sitio", () => {
    for (const malo of ["https://otro.cl", "//otro.cl", "/\\otro.cl", "@otro.cl", ".otro.cl", "/\t/otro.cl"]) {
      expect(rutaInterna(malo, "/onboarding")).toBe("/onboarding");
    }
  });
});
