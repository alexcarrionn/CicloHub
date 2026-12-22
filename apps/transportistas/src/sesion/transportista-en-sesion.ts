/**
 * Lo que guarda la sesión web del transportista que ha iniciado sesión.
 * Lo rellena el login (E3-88); aquí solo se lee.
 */
export interface TransportistaEnSesion {
  readonly id: string;
  readonly nombre: string;
}

/** Petición de Express con la sesión de `express-session`. */
export interface PeticionConSesion {
  session?: { transportista?: TransportistaEnSesion };
}
