import { Link } from 'react-router-dom'
import { useAuth } from '../auth/context'
import './Landing.css'

// Página pública de presentación. Describe solo funciones que la plataforma ya tiene.
const STEPS = [
  { title: 'Sube los documentos', text: 'Contratos, políticas o registros en PDF, DOCX o TXT. Puedes cargar varios: se procesan de a uno, en orden.' },
  { title: 'La IA los revisa', text: 'Contrasta el texto con la Ley N° 21.719 y marca riesgos y brechas, indicando dónde están y qué artículos se relacionan.' },
  { title: 'Una persona valida', text: 'Cada hallazgo se aprueba, modifica, rechaza o se envía a segunda revisión antes de usarlo.' },
  { title: 'Genera las salidas', text: 'Reporte resumen y borrador de evaluación de impacto (DPIA) a partir de los hallazgos.' },
]

const FEATURES = [
  { title: 'Hallazgos con su fuente', text: 'Cada observación señala el pasaje del documento y los artículos de la ley que la respaldan.' },
  { title: 'Prioridad por gravedad', text: 'Los hallazgos se ordenan en altos, medios y leves para saber por dónde empezar.' },
  { title: 'Medidas de mitigación', text: 'Propone acciones concretas para corregir cada incumplimiento detectado.' },
  { title: 'Chat normativo', text: 'Responde preguntas sobre la normativa cargada y muestra las fuentes utilizadas.' },
  { title: 'Reportes y DPIA', text: 'Resumen de cumplimiento y borrador de DPIA, para descargar o imprimir.' },
  { title: 'Historial', text: 'Los análisis quedan registrados para volver a consultarlos cuando haga falta.' },
]

const TRUST = [
  { title: 'Modelo local', text: 'La inteligencia artificial se ejecuta en equipos propios, sin enviar los documentos a un servicio de IA externo.' },
  { title: 'Acceso por roles', text: 'Cada persona ve y hace solo lo que su rol permite.' },
  { title: 'Registro de auditoría', text: 'Las acciones sobre los análisis quedan registradas.' },
  { title: 'Revisión humana', text: 'La plataforma apoya el trabajo profesional; no lo reemplaza.' },
]

function Cards({ items }) {
  return (
    <div className="lp-grid">
      {items.map((i) => (
        <article className="card" key={i.title}>
          <h3>{i.title}</h3>
          <p>{i.text}</p>
        </article>
      ))}
    </div>
  )
}

export default function Landing() {
  const { user } = useAuth()
  const cta = user ? { to: '/', label: 'Ir a la plataforma' } : { to: '/login', label: 'Ingresar' }

  return (
    <div className="lp">
      <header className="lp-header">
        <div className="lp-wrap">
          <img src="/logo.png" alt="DataLexIA Compliance & Solutions · Privacy IA" />
          <nav aria-label="Secciones">
            <a href="#como-funciona">Cómo funciona</a>
            <a href="#funciones">Funciones</a>
            <a href="#confianza">Confianza</a>
          </nav>
          <Link className="btn primary" to={cta.to}>{cta.label}</Link>
        </div>
      </header>

      <main>
        <section className="lp-hero">
          <div className="lp-wrap">
            <div>
              <div className="eyebrow">Privacy IA · Ley N° 21.719</div>
              <h1>Detecta riesgos y brechas de protección de datos en tus documentos</h1>
              <p>Sube un documento y recibe hallazgos priorizados, con la cita del texto y los artículos relacionados, listos para que un profesional los revise.</p>
              <div className="btn-row">
                <Link className="btn" to={cta.to}>{cta.label}</Link>
                <a className="btn lp-ghost" href="#como-funciona">Ver cómo funciona</a>
              </div>
            </div>

            <figure className="card lp-sample">
              <figcaption>Ejemplo ilustrativo de un hallazgo</figcaption>
              <span className="badge lp-high">Alto</span>
              <blockquote>«Los datos de los clientes se conservarán de forma indefinida.»</blockquote>
              <p><b>Problema:</b> no se define un plazo ni un criterio de conservación.</p>
              <p><b>Medida propuesta:</b> fijar plazos según la finalidad y un procedimiento de eliminación.</p>
              <p className="muted small">Incluye los artículos relacionados · Pendiente de revisión humana</p>
            </figure>
          </div>
        </section>

        <section className="lp-section" id="como-funciona">
          <div className="lp-wrap">
            <h2>Cómo funciona</h2>
            <ol className="lp-grid lp-steps">
              {STEPS.map((s) => (
                <li className="card" key={s.title}>
                  <h3>{s.title}</h3>
                  <p>{s.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="lp-section lp-alt" id="funciones">
          <div className="lp-wrap">
            <h2>Qué hace la plataforma</h2>
            <Cards items={FEATURES} />
          </div>
        </section>

        <section className="lp-section" id="confianza">
          <div className="lp-wrap">
            <h2>Pensada para información sensible</h2>
            <Cards items={TRUST} />
          </div>
        </section>
      </main>

      <footer className="lp-footer">
        <div className="lp-wrap">
          <span>DataLexIA · Privacy IA</span>
          <span>El análisis es un apoyo y no constituye asesoría legal ni reemplaza la revisión humana.</span>
        </div>
      </footer>
    </div>
  )
}
