import { useEffect, useRef, useState } from 'react'
import { useAuth } from '../auth/context'
import { ROLE_LABEL, initials } from '../lib/format'
import ChangePasswordModal from './ChangePasswordModal'

const Icon = ({ children }) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
)

/** Datos del usuario en la cabecera; al hacer clic se abre un menú con cambiar contraseña y cerrar sesión. */
export default function UserMenu() {
  const { user, logout } = useAuth()
  const [open, setOpen] = useState(false)
  const [changing, setChanging] = useState(false)
  const rootRef = useRef(null)
  const buttonRef = useRef(null)
  const menuRef = useRef(null)

  useEffect(() => {
    if (!open) return
    const away = (e) => !rootRef.current?.contains(e.target) && setOpen(false)
    document.addEventListener('mousedown', away)
    menuRef.current.querySelector('[role="menuitem"]')?.focus()
    return () => document.removeEventListener('mousedown', away)
  }, [open])

  function onKeyDown(e) {
    if (!open) return
    if (e.key === 'Escape') {
      setOpen(false)
      buttonRef.current.focus()
    } else if (e.key === 'Tab') {
      setOpen(false)
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      const items = [...menuRef.current.querySelectorAll('[role="menuitem"]')]
      const next = items.indexOf(document.activeElement) + (e.key === 'ArrowDown' ? 1 : -1)
      items[(next + items.length) % items.length].focus()
    }
  }

  return (
    <div className="user-menu no-print" ref={rootRef} onKeyDown={onKeyDown}>
      <button ref={buttonRef} type="button" className="userchip" aria-haspopup="menu" aria-expanded={open} aria-controls="user-menu" onClick={() => setOpen((o) => !o)}>
        <span className="avatar" aria-hidden="true">{initials(user.fullName)}</span>
        <span className="userchip-text">
          <b>{user.fullName}</b>
          <small>Rol: {ROLE_LABEL[user.role] ?? user.role}</small>
        </span>
        <svg className="chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      {/* Siempre montado (así puede animarse); cerrado, `inert` impide enfocarlo o pulsarlo. */}
      <div id="user-menu" ref={menuRef} className={`user-dropdown ${open ? 'open' : ''}`} role="menu" aria-label="Menú de usuario" inert={!open}>
        <div className="user-dropdown-head">
          <b>{user.fullName}</b>
          <span>{user.email}</span>
        </div>
        <button type="button" role="menuitem" onClick={() => { setOpen(false); setChanging(true) }}>
          <Icon><circle cx="7.5" cy="15.5" r="4.5" /><path d="m10.7 12.3 9.3-9.3M17 6l3 3M14 9l2 2" /></Icon>
          Cambiar contraseña
        </button>
        <button type="button" role="menuitem" className="danger" onClick={logout}>
          <Icon><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" /></Icon>
          Cerrar sesión
        </button>
      </div>

      {changing && (
        <ChangePasswordModal
          onClose={() => {
            setChanging(false)
            buttonRef.current?.focus()
          }}
        />
      )}
    </div>
  )
}
