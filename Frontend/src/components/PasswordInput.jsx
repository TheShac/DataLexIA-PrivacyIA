import { useState } from 'react'

const Eye = ({ off }) => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
    <circle cx="12" cy="12" r="3" />
    {off && <path d="M4 4l16 16" />}
  </svg>
)

/** Campo de contraseña con un ojo para verla u ocultarla. Recibe las mismas props que un <input>. */
export default function PasswordInput({ id, ...inputProps }) {
  const [shown, setShown] = useState(false)
  return (
    <div className="pw">
      <input id={id} type={shown ? 'text' : 'password'} {...inputProps} />
      <button
        type="button"
        className="pw-eye"
        onClick={() => setShown((s) => !s)}
        aria-label={shown ? 'Ocultar contraseña' : 'Mostrar contraseña'}
        aria-pressed={shown}
        title={shown ? 'Ocultar contraseña' : 'Mostrar contraseña'}
      >
        <Eye off={shown} />
      </button>
    </div>
  )
}
