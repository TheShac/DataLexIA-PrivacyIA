/**
 * Reglas de una clave nueva. Son las mismas que muestra la pantalla "Cambiar contraseña"
 * (Frontend/src/lib/password.js): si se cambian aquí, hay que cambiarlas allá.
 */
export const PASSWORD_MAX_LENGTH = 100;

const RULES: { message: string; ok: (password: string) => boolean }[] = [
  { message: "Al menos una minúscula", ok: (p) => /\p{Ll}/u.test(p) },
  { message: "Al menos una mayúscula", ok: (p) => /\p{Lu}/u.test(p) },
  { message: "Al menos un número", ok: (p) => /\d/.test(p) },
  { message: "Al menos un carácter especial", ok: (p) => /[^\p{L}\p{N}\s]/u.test(p) },
  { message: "Mínimo 8 caracteres", ok: (p) => p.length >= 8 },
  { message: "Sin 3 o más caracteres iguales seguidos", ok: (p) => !/(.)\1\1/u.test(p) },
];

/** Reglas que la clave NO cumple (lista vacía si es válida). */
export const passwordProblems = (password: string): string[] => RULES.filter((r) => !r.ok(password)).map((r) => r.message);
