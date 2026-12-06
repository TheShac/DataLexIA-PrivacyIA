/**
 * Reglas de una clave nueva, en el orden en que se muestran. El Backend las vuelve a comprobar con las mismas
 * (Backend/src/modules/auth/password.ts): si se cambian aquí, hay que cambiarlas allá.
 */
const RULES = [
  { id: 'lower', label: 'Al menos una minúscula', ok: (p) => /\p{Ll}/u.test(p) },
  { id: 'upper', label: 'Al menos una mayúscula', ok: (p) => /\p{Lu}/u.test(p) },
  { id: 'digit', label: 'Al menos un número', ok: (p) => /\d/.test(p) },
  { id: 'special', label: 'Al menos un carácter especial', ok: (p) => /[^\p{L}\p{N}\s]/u.test(p) },
  { id: 'length', label: 'Mínimo 8 caracteres', ok: (p) => p.length >= 8 },
]

/** Estado de cada regla para la clave nueva, su repetición y la clave actual. */
export function passwordChecks({ current, next, repeat }) {
  return [
    ...RULES.map((r) => ({ id: r.id, label: r.label, pass: r.ok(next) })),
    { id: 'match', label: 'Las contraseñas nuevas deben coincidir', pass: next !== '' && next === repeat },
    { id: 'repeat', label: 'Sin 3 o más caracteres iguales seguidos', pass: !/(.)\1\1/u.test(next) },
    { id: 'different', label: 'Debe ser distinta de la clave actual', pass: next !== '' && next !== current },
  ]
}
