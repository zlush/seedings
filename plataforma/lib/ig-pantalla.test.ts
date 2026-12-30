import { describe, it, expect } from "vitest";
import { pantallaConexion, RUTA_CONECTAR, RUTA_CAMBIAR_CUENTA } from "./ig-pantalla";

describe("pantallaConexion", () => {
  it("la primera vez no avisa nada y conecta con la cuenta abierta", () => {
    expect(pantallaConexion({ isConnected: false })).toEqual({
      cuentaSoltada: false,
      rutaConectar: RUTA_CONECTAR,
    });
  });

  // El caso del 2026-12-11: conectó, tocó "Desconectar" y la URL seguía con
  // ?connected=1.
  it("conectó y después soltó la cuenta: no es un error, y ofrece elegir otra", () => {
    expect(pantallaConexion({ isConnected: false, connected: "1" })).toEqual({
      cuentaSoltada: true,
      rutaConectar: RUTA_CAMBIAR_CUENTA,
    });
  });

  it("reconoce la vuelta del botón Desconectar", () => {
    expect(pantallaConexion({ isConnected: false, desconectada: "1" }).cuentaSoltada).toBe(true);
  });

  it("con la cuenta conectada no muestra el aviso", () => {
    expect(pantallaConexion({ isConnected: true, connected: "1" }).cuentaSoltada).toBe(false);
    expect(pantallaConexion({ isConnected: true, desconectada: "1" }).cuentaSoltada).toBe(false);
  });

  it("si conectó la cuenta de la marca, el reintento pide otra cuenta", () => {
    expect(pantallaConexion({ isConnected: false, error: "ig-es-marca" })).toEqual({
      cuentaSoltada: false,
      rutaConectar: RUTA_CAMBIAR_CUENTA,
    });
  });

  it("un error de verdad manda sobre el aviso", () => {
    expect(pantallaConexion({ isConnected: false, desconectada: "1", error: "graph" })).toEqual({
      cuentaSoltada: false,
      rutaConectar: RUTA_CONECTAR,
    });
  });
});
