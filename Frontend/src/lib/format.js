// Gravedad del backend (alto/medio/leve) -> etiqueta y colores del mockup.
export const SEVERITY = {
  alto: { label: 'Alta', bg: '#fee2e2', fg: '#7f1d1d' },
  medio: { label: 'Media', bg: '#ffedd5', fg: '#7c2d12' },
  leve: { label: 'Leve', bg: '#fef9c3', fg: '#713f12' },
}

export const ANALYSIS_STATUS = {
  pendiente: { label: 'En cola', bg: '#e2e8f0', fg: '#334155' },
  en_proceso: { label: 'Analizando', bg: '#dbeafe', fg: '#1e3a8a' },
  completado: { label: 'Completado', bg: '#dcfce7', fg: '#14532d' },
  error: { label: 'Error', bg: '#fee2e2', fg: '#7f1d1d' },
  // Etapas del historial (ver reviewSummary en el backend)
  analizando: { label: 'Analizando', bg: '#dbeafe', fg: '#1e3a8a' },
  revision: { label: 'En revisión', bg: '#fef3c7', fg: '#78350f' },
  completo: { label: 'Completo', bg: '#dcfce7', fg: '#14532d' },
  rechazado: { label: 'Rechazado', bg: '#fee2e2', fg: '#7f1d1d' },
}

export const FINDING_STATUS = {
  pendiente: 'Pendiente',
  aprobado: 'Aprobado',
  modificado: 'Modificado',
  rechazado: 'Rechazado',
  segunda_revision: 'Segunda revisión',
}

export const ROLE_LABEL = {
  admin: 'Administrador',
  analista: 'Analista',
  gestor: 'Gestor documental',
  revisor: 'Revisor',
  auditor: 'Auditor',
  direccion: 'Dirección',
}

export const initials = (name = '') =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('')

export const AUDIT_ACTION = {
  'analysis.request': 'Inició un análisis',
  'document.upload': 'Subió a la base de conocimiento',
  'document.update': 'Editó en la base de conocimiento',
  'document.enable': 'Autorizó en la base de conocimiento',
  'document.disable': 'Desautorizó en la base de conocimiento',
  'document.archive': 'Archivó de la base de conocimiento',
  'document.delete': 'Eliminó de la base de conocimiento',
}

// Lo que decidió el revisor sobre un hallazgo.
export const REVIEW_DECISION = {
  aprobado: 'Aprobó un hallazgo',
  modificado: 'Modificó un hallazgo',
  rechazado: 'Rechazó un hallazgo',
  segunda_revision: 'Pidió segunda revisión de un hallazgo',
}

export function fmtBytes(b) {
  return b > 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`
}

export function fmtDate(value, withTime = false) {
  if (!value) return '—'
  return new Date(value).toLocaleString('es-CL', withTime ? { dateStyle: 'short', timeStyle: 'short' } : { dateStyle: 'short' })
}
