// Qué se le dice a la creadora en la pantalla de conectar Instagram.
//
// El callback solo vuelve con ?connected=1 DESPUÉS de guardar la conexión. Si la
// pantalla trae ese parámetro y no hay cuenta, no falló nada: la cuenta se soltó
// después. Antes eso se leía como "se completó la autorización pero no quedó
// registrada", y le salió a una creadora que había tocado "Desconectar" para
// cambiar de cuenta (2026-12-11): la conexión había quedado guardada.

export const RUTA_CONECTAR = "/api/auth/ig";
// Le pide a Instagram que vuelva a preguntar con qué cuenta entrar.
export const RUTA_CAMBIAR_CUENTA = "/api/auth/ig?cambiar=1";

export function pantallaConexion(p: {
  isConnected: boolean;
  connected?: string;
  desconectada?: string;
  error?: string;
}): { cuentaSoltada: boolean; rutaConectar: string } {
  const cuentaSoltada = !p.isConnected && !p.error && Boolean(p.connected || p.desconectada);
  // Sin esto, Instagram vuelve a autorizar la cuenta que tenga abierta el
  // navegador, que es justo la que se quiere dejar.
  const pedirOtraCuenta = cuentaSoltada || p.error === "ig-es-marca";
  return { cuentaSoltada, rutaConectar: pedirOtraCuenta ? RUTA_CAMBIAR_CUENTA : RUTA_CONECTAR };
}
