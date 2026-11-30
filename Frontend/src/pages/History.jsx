import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../api/client'
import { useAuth } from '../auth/context'
import { Card, ErrorBox, Loading, PageHead, Stat, StatusBadge } from '../components/ui'
import { AUDIT_ACTION, REVIEW_DECISION, fmtDate } from '../lib/format'
import { useFetch } from '../lib/useFetch'

const PAGE = 30

/** Bitácora de auditoría: quién hizo qué y cuándo, del más reciente al más antiguo. */
function AuditLog() {
  const navigate = useNavigate()
  const [state, setState] = useState({ items: [], hasMore: false, loading: true, error: null })

  const load = useCallback(async (before) => {
    setState((s) => ({ ...s, loading: true, error: null }))
    try {
      const r = await api(`/audit?limit=${PAGE}${before ? `&before=${before}` : ''}`)
      setState((s) => ({ items: before ? [...s.items, ...r.items] : r.items, hasMore: r.hasMore, loading: false, error: null }))
    } catch (error) {
      setState((s) => ({ ...s, loading: false, error }))
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const { items, hasMore, loading, error } = state
  return (
    <Card title="Registro de auditoría" aside={<button className="btn sm" onClick={() => load()} disabled={loading}>Actualizar</button>}>
      <ErrorBox error={error} onRetry={() => load()} />
      {loading && items.length === 0 ? <Loading /> : (
        <>
          <ul className="audit-list">
            {items.map((e) => (
              <li key={e.id} className={e.analysisId ? 'clickable' : ''} onClick={e.analysisId ? () => navigate(`/analisis/${e.analysisId}`) : undefined}>
                <div><b>{e.action === 'finding.review' ? REVIEW_DECISION[e.decision] ?? 'Revisó un hallazgo' : AUDIT_ACTION[e.action] ?? e.action}</b></div>
                {e.documentTitle && <div className="small audit-detail">{e.documentTitle}</div>}
                <div className="muted small">{e.userName ?? '—'} · {fmtDate(e.createdAt, true)}</div>
              </li>
            ))}
          </ul>
          {items.length === 0 && !error && <div className="empty">Aún no hay registros.</div>}
          {hasMore && <button className="btn sm" onClick={() => load(items[items.length - 1].id)} disabled={loading}>{loading ? 'Cargando…' : 'Ver más'}</button>}
        </>
      )}
    </Card>
  )
}

export default function History() {
  const { can } = useAuth()
  const navigate = useNavigate()
  const { data, loading, error, reload } = useFetch((signal) => api('/analyses', { signal }), [], {
    intervalMs: 10000,
    stopWhen: (rows) => !rows.some((r) => r.status === 'pendiente' || r.status === 'en_proceso'),
  })

  const rows = data ?? []
  const findings = rows.reduce((n, r) => n + (r.countHigh ?? 0) + (r.countMedium ?? 0) + (r.countLow ?? 0), 0)

  return (
    <main className="page full">
      <PageHead eyebrow="Trazabilidad" title="Historial de análisis">Consulta los análisis realizados y abre su resultado.</PageHead>
      <ErrorBox error={error} onRetry={reload} />
      {loading && !data ? <Loading /> : (
        <>
          <div className="stats">
            <Stat label="Análisis" value={rows.length} />
            <Stat label="Documentos analizados" value={new Set(rows.map((r) => r.documentId)).size} />
            <Stat label="Hallazgos" value={findings} />
            <Stat label="Completados" value={`${rows.filter((r) => r.stage === 'completo').length} / ${rows.length}`} />
          </div>
          <div className="layout-2 history">
            <Card title="Análisis recientes">
              <div className="table-wrap">
                <table className="history-table">
                  <thead><tr><th>Documento</th><th>Fecha solicitud</th><th>Solicitó</th><th>Fecha revisión</th><th>Revisó</th><th>Hallazgos</th><th>Estado</th></tr></thead>
                  <tbody>
                    {rows.map((r) => (
                      <tr key={r.id} className="clickable" onClick={() => navigate(`/analisis/${r.id}`)}>
                        <td><b>{r.documentTitle}</b></td>
                        <td>{fmtDate(r.createdAt, true)}</td>
                        <td>{r.requestedBy}</td>
                        <td>{r.reviewedAt ? fmtDate(r.reviewedAt, true) : '—'}</td>
                        <td>{r.reviewedBy ?? '—'}</td>
                        <td>{r.status === 'completado' ? (r.countHigh ?? 0) + (r.countMedium ?? 0) + (r.countLow ?? 0) : '—'}</td>
                        <td><StatusBadge status={r.stage} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {rows.length === 0 && <div className="empty">Aún no hay análisis.</div>}
              </div>
            </Card>
            {can('audit.read') ? <AuditLog /> : (
              <Card title="Registro de auditoría"><div className="empty">No tienes permiso para ver el registro de auditoría.</div></Card>
            )}
          </div>
        </>
      )}
    </main>
  )
}
