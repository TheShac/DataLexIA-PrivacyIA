import { useEffect, useRef, useState } from 'react'
import { api } from '../api/client'
import { renderDocument } from '../lib/renderDocument'
import { ErrorBox, Loading } from './ui'

/** Modal que muestra el archivo original de un documento, como visor de PDF. `doc` = { id, title, filename }. */
export default function DocumentViewerModal({ doc, onClose }) {
  const [state, setState] = useState({ loading: true, error: null })
  const sheetsRef = useRef(null)

  useEffect(() => {
    const ctrl = new AbortController()
    const root = document.createElement('div')
    sheetsRef.current.append(root)
    ;(async () => {
      try {
        const blob = await api(`/documents/${doc.id}/file`, { blob: true, signal: ctrl.signal })
        if (ctrl.signal.aborted) return
        await renderDocument(blob, doc.filename, root, ctrl.signal)
        if (!ctrl.signal.aborted) setState({ loading: false, error: null })
      } catch (error) {
        if (!ctrl.signal.aborted) setState({ loading: false, error })
      }
    })()
    return () => {
      ctrl.abort()
      root.remove()
    }
  }, [doc.id, doc.filename])

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal viewer" role="dialog" aria-modal="true" aria-label={`Documento ${doc.title}`}>
        <div className="viewer-head">
          <div>
            <h2>{doc.title}</h2>
            <div className="muted small">{doc.filename}</div>
          </div>
          <button type="button" className="btn sm" onClick={onClose}>Cerrar</button>
        </div>
        {state.error && <ErrorBox error={state.error} />}
        <div className="preview-box viewer-body">
          {state.loading && <Loading text="Abriendo el documento…" />}
          <div ref={sheetsRef} />
        </div>
      </div>
    </div>
  )
}
