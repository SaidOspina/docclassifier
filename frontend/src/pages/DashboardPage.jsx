import { useState, useEffect } from 'react';
import {
  BarChart3, FileCheck, FileX, FolderOpen, Sparkles,
  Wifi, WifiOff, Server, Stethoscope, ShieldCheck,
} from 'lucide-react';
import { getOllamaStatus } from '../api';

const HEALTH_STEPS = [
  { step: '1', title: 'Entrena con documentos médicos', desc: 'Sube historias clínicas, fórmulas, epicrisis, etc. clasificadas como aprobadas o denegadas según normativa SGSSS.' },
  { step: '2', title: 'Evalúa documentos nuevos', desc: 'La IA analiza el documento comparando con los ejemplos y aplica criterios de Res. 1995/1999, Dec. 2200/2005 y más.' },
  { step: '3', title: 'Retroalimenta y mejora', desc: 'Corrige decisiones incorrectas. El sistema aprende de cada corrección y mejora con más documentos de entrenamiento.' },
];

const GENERAL_STEPS = [
  { step: '1', title: 'Entrena', desc: 'Sube documentos aprobados y denegados con su concepto/razón.' },
  { step: '2', title: 'Evalúa', desc: 'Sube un documento nuevo y la IA predice si debería ser aprobado o denegado.' },
  { step: '3', title: 'Retroalimenta', desc: 'Corrige las decisiones incorrectas para que el sistema mejore.' },
];

const HEALTH_NORMS = [
  'Resolución 1995/1999 — Historia Clínica',
  'Decreto 2200/2005 — Prescripción de medicamentos',
  'Resolución 1478/2006 — Medicamentos controlados',
  'Resolución 3047/2008 — Autorizaciones y remisiones',
  'Decreto 19/2012 — Trámites en salud',
  'Ley 100/1993 — SGSSS',
];

export default function DashboardPage({ stats, module = 'general' }) {
  const [ollama, setOllama] = useState(null);

  useEffect(() => {
    getOllamaStatus().then(setOllama).catch(() =>
      setOllama({ ollama_running: false, model_installed: false, message: 'Backend no disponible' })
    );
  }, []);

  const total = stats.total_documents || 0;
  const approvedPct = total > 0 ? Math.round((stats.approved / total) * 100) : 0;
  const deniedPct = total > 0 ? Math.round((stats.denied / total) * 100) : 0;
  const isHealth = module === 'health';
  const steps = isHealth ? HEALTH_STEPS : GENERAL_STEPS;

  return (
    <>
      <div className="page-header">
        <h2>{isHealth ? 'Dashboard — Módulo Salud' : 'Dashboard'}</h2>
        <p>
          {isHealth
            ? 'Clasificación inteligente de documentos médicos según normativa del SGSSS colombiano'
            : 'Resumen del estado de entrenamiento del clasificador'}
        </p>
      </div>

      {/* Health normative panel */}
      {isHealth && (
        <div className="card" style={{ borderColor: 'rgba(20, 184, 166, 0.3)', marginBottom: 20 }}>
          <div className="card-header">
            <span className="card-title">
              <ShieldCheck size={16} style={{ color: '#5eead4' }} /> Marco normativo aplicado
            </span>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {HEALTH_NORMS.map((norm) => (
              <span key={norm} style={{
                padding: '4px 10px',
                borderRadius: 20,
                fontSize: 11,
                background: 'rgba(20, 184, 166, 0.1)',
                color: '#5eead4',
                border: '1px solid rgba(20, 184, 166, 0.2)',
              }}>
                {norm}
              </span>
            ))}
          </div>
          <div style={{ marginTop: 12, fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.6 }}>
            La IA fue entrenada específicamente con el contexto del sistema de salud colombiano.
            Para mejores resultados, alimenta el módulo con documentos de la carpeta <code style={{ fontFamily: 'var(--font-mono)', background: 'var(--bg-tertiary)', padding: '1px 6px', borderRadius: 4 }}>health_docs/entrenamiento/</code>.
          </div>
        </div>
      )}

      {/* Ollama status */}
      {ollama && (
        <div className="card" style={{
          borderColor: ollama.ollama_running && ollama.model_installed
            ? 'rgba(52, 211, 153, 0.3)' : 'rgba(248, 113, 113, 0.3)',
          marginBottom: 20,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            {ollama.ollama_running ? (
              <Wifi size={20} style={{ color: 'var(--green)', flexShrink: 0 }} />
            ) : (
              <WifiOff size={20} style={{ color: 'var(--red)', flexShrink: 0 }} />
            )}
            <div style={{ flex: 1 }}>
              <div style={{
                fontWeight: 500, fontSize: 14,
                color: ollama.ollama_running && ollama.model_installed ? 'var(--green-text)' : 'var(--red-text)',
              }}>
                {ollama.ollama_running && ollama.model_installed
                  ? 'Ollama conectado y listo'
                  : ollama.ollama_running
                    ? 'Ollama corriendo — modelo no instalado'
                    : 'Ollama desconectado'}
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                {ollama.message}
              </div>
            </div>
            {ollama.model_name && (
              <div style={{
                padding: '4px 10px', borderRadius: 20, fontSize: 11,
                background: 'var(--accent-dim)', color: 'var(--accent-light)',
                fontFamily: 'var(--font-mono)',
              }}>
                <Server size={11} style={{ display: 'inline', verticalAlign: -1, marginRight: 4 }} />
                {ollama.model_name}
              </div>
            )}
          </div>

          {!ollama.ollama_running && (
            <div style={{
              marginTop: 12, padding: '10px 14px',
              background: 'var(--bg-tertiary)', borderRadius: 8,
              fontSize: 13, fontFamily: 'var(--font-mono)',
              color: 'var(--text-secondary)',
            }}>
              <div style={{ marginBottom: 6, fontFamily: 'var(--font)', fontWeight: 500, fontSize: 12, color: 'var(--text-muted)' }}>
                Para iniciar Ollama:
              </div>
              <div>1. Descarga Ollama desde ollama.com</div>
              <div>2. Ejecuta: <span style={{ color: 'var(--green-text)' }}>ollama pull llama3.1:8b</span></div>
              <div>3. Ejecuta: <span style={{ color: 'var(--green-text)' }}>ollama serve</span></div>
            </div>
          )}

          {ollama.ollama_running && !ollama.model_installed && (
            <div style={{
              marginTop: 12, padding: '10px 14px',
              background: 'var(--bg-tertiary)', borderRadius: 8,
              fontSize: 13, fontFamily: 'var(--font-mono)',
              color: 'var(--text-secondary)',
            }}>
              Ejecuta: <span style={{ color: 'var(--green-text)' }}>ollama pull {ollama.model_name}</span>
            </div>
          )}
        </div>
      )}

      {/* Stats grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16, marginBottom: 24 }}>
        <div className="card" style={{ textAlign: 'center' }}>
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 8 }}>
            {isHealth
              ? <Stethoscope size={24} style={{ color: '#5eead4' }} />
              : <FolderOpen size={24} style={{ color: 'var(--accent)' }} />}
          </div>
          <div style={{ fontSize: 28, fontWeight: 700, fontFamily: 'var(--font-mono)' }}>{total}</div>
          <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>Total documentos</div>
        </div>
        <div className="card" style={{ textAlign: 'center' }}>
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 8 }}>
            <FileCheck size={24} style={{ color: 'var(--green)' }} />
          </div>
          <div style={{ fontSize: 28, fontWeight: 700, fontFamily: 'var(--font-mono)', color: 'var(--green-text)' }}>
            {stats.approved}
          </div>
          <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>Aprobados ({approvedPct}%)</div>
        </div>
        <div className="card" style={{ textAlign: 'center' }}>
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 8 }}>
            <FileX size={24} style={{ color: 'var(--red)' }} />
          </div>
          <div style={{ fontSize: 28, fontWeight: 700, fontFamily: 'var(--font-mono)', color: 'var(--red-text)' }}>
            {stats.denied}
          </div>
          <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>Denegados ({deniedPct}%)</div>
        </div>
      </div>

      {/* Categories */}
      {Object.keys(stats.categories).length > 0 && (
        <div className="card">
          <div className="card-header">
            <span className="card-title"><BarChart3 size={16} /> Categorías</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {Object.entries(stats.categories).map(([cat, count]) => (
              <div key={cat} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 14 }}>{cat}</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <div style={{
                    width: Math.max(20, (count / total) * 200),
                    height: 6,
                    background: isHealth ? '#14b8a6' : 'var(--accent)',
                    borderRadius: 3,
                    opacity: 0.6,
                    transition: 'width 0.3s',
                  }} />
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--text-secondary)', minWidth: 24, textAlign: 'right' }}>
                    {count}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Guide */}
      <div className="card" style={{ borderColor: isHealth ? 'rgba(20, 184, 166, 0.25)' : 'var(--border-accent)' }}>
        <div className="card-header">
          <span className="card-title">
            <Sparkles size={16} style={{ color: isHealth ? '#5eead4' : 'var(--accent)' }} /> ¿Cómo funciona?
          </span>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {steps.map(({ step, title, desc }) => (
            <div key={step} style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
              <div style={{
                width: 28, height: 28, borderRadius: '50%',
                background: isHealth ? 'rgba(20, 184, 166, 0.12)' : 'var(--accent-dim)',
                color: isHealth ? '#5eead4' : 'var(--accent-light)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: 13, fontWeight: 600, flexShrink: 0,
              }}>{step}</div>
              <div>
                <div style={{ fontSize: 14, fontWeight: 500 }}>{title}</div>
                <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{desc}</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {total === 0 && (
        <div className="card" style={{ textAlign: 'center', padding: 32 }}>
          <p style={{ color: 'var(--amber-text)', marginBottom: 8 }}>
            Aún no hay documentos de entrenamiento{isHealth ? ' para el Módulo Salud' : ''}
          </p>
          <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>
            {isHealth
              ? 'Ve a "Entrenar" y sube los documentos de la carpeta health_docs/entrenamiento/ para comenzar.'
              : 'Ve a la sección "Entrenar" para comenzar a subir documentos clasificados.'}
          </p>
        </div>
      )}
    </>
  );
}
