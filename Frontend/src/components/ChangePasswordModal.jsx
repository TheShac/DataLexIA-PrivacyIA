import { useState } from 'react'
import { api } from '../api/client'
import { passwordChecks } from '../lib/password'
import PasswordInput from './PasswordInput'
import { ErrorBox, Modal } from './ui'

/** Cambio de la propia contraseña. Con «Mostrar validaciones» se ve qué reglas cumple la clave nueva. */
export default function ChangePasswordModal({ onClose }) {
  const [form, setForm] = useState({ current: '', next: '', repeat: '' })
  const [showRules, setShowRules] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [done, setDone] = useState(false)
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))

  const checks = passwordChecks(form)
  const valid = form.current !== '' && checks.every((c) => c.pass)

  async function submit(e) {
    e.preventDefault()
    if (!valid) return
    setBusy(true)
    setError(null)
    try {
      await api('/auth/change-password', { method: 'POST', json: { currentPassword: form.current, newPassword: form.next } })
      setDone(true)
    } catch (err) {
      setError(err)
    } finally {
      setBusy(false)
    }
  }

  if (done) {
    return (
      <Modal title="Cambiar contraseña" onClose={onClose}>
        <div className="alert ok">Tu contraseña se actualizó. Se cerró tu sesión en otros dispositivos.</div>
        <div className="btn-row">
          <button type="button" className="btn primary" onClick={onClose} autoFocus>Listo</button>
        </div>
      </Modal>
    )
  }

  return (
    <Modal title="Cambiar contraseña" onClose={onClose}>
      <form className="stack" onSubmit={submit}>
        <div className="field">
          <label htmlFor="pw-current">Contraseña actual</label>
          <PasswordInput id="pw-current" autoComplete="current-password" autoFocus required placeholder="Contraseña actual" value={form.current} onChange={set('current')} />
        </div>
        <div className="field">
          <label htmlFor="pw-new">Contraseña nueva</label>
          <PasswordInput id="pw-new" autoComplete="new-password" required placeholder="Contraseña nueva" value={form.next} onChange={set('next')} />
        </div>
        <div className="field">
          <label htmlFor="pw-repeat">Repite la contraseña nueva</label>
          <PasswordInput id="pw-repeat" autoComplete="new-password" required placeholder="Repite la contraseña" value={form.repeat} onChange={set('repeat')} />
        </div>

        <div>
          <label className="switch">
            <input type="checkbox" role="switch" checked={showRules} onChange={(e) => setShowRules(e.target.checked)} />
            <span className="track" aria-hidden="true" />
            Mostrar validaciones
          </label>
          <div className={`collapse ${showRules ? 'open' : ''}`} inert={!showRules}>
            <div>
              <ul className="rules" aria-label="Requisitos de la contraseña nueva">
                {checks.map((c) => (
                  <li key={c.id} className={c.pass ? 'ok' : undefined}>
                    <span className="mark" aria-hidden="true">{c.pass ? '✓' : '✕'}</span>
                    {c.label}
                    <span className="sr-only">{c.pass ? ': cumple' : ': pendiente'}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        <ErrorBox error={error} />
        <div className="btn-row">
          <button className="btn primary" disabled={!valid || busy}>{busy ? 'Cambiando…' : 'Cambiar contraseña'}</button>
          <button type="button" className="btn" onClick={onClose}>Cancelar</button>
        </div>
        {!valid && !showRules && form.next !== '' && (
          <div className="muted small">La contraseña nueva aún no cumple los requisitos. Activa «Mostrar validaciones» para verlos.</div>
        )}
      </form>
    </Modal>
  )
}
