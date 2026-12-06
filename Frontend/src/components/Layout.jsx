import { NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../auth/context'
import { NAV } from '../lib/nav'
import ChatWidget from './ChatWidget'
import UserMenu from './UserMenu'

export default function Layout() {
  const { can } = useAuth()
  const items = NAV.filter((i) => i.perms.some(can))

  return (
    <>
      <header className="header no-print">
        <NavLink to={items[0]?.to ?? '/'}>
          <img className="logo" src="/logo.png" alt="DataLexIA Compliance & Solutions · Privacy IA" />
        </NavLink>
        <nav className="nav" aria-label="Principal">
          {items.map((i) => (
            <NavLink key={i.to} to={i.to} end={i.end} className={({ isActive }) => (isActive ? 'active' : undefined)}>
              {i.label}
            </NavLink>
          ))}
        </nav>
        <UserMenu />
      </header>
      <Outlet />
      <ChatWidget />
    </>
  )
}
