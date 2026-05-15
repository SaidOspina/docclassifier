import { useState, useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import {
  Upload, FileSearch, CheckCircle, XCircle, AlertCircle,
  Lightbulb, GitCompare, Brain, Clock, Stethoscope,
} from 'lucide-react';
import { evaluateDocument } from '../api';

const HEALTH_CATEGORIES = [
  { value: 'historia_clinica', label: 'Historia Clínica' },
  { value: 'formula_medica', label: 'Fórmula Médica' },
  { value: 'epicrisis', label: 'Epicrisis / Egreso Hospitalario' },
  { value: 'laboratorio', label: 'Resultado de Laboratorio' },
  { value: 'orden_medica', label: 'Orden Médica / Paraclínicos' },
  { value: 'incapacidad', label: 'Certificado de Incapacidad' },
  { value: 'autorizacion_eps', label: 'Autorización EPS' },
  { value: 'consentimiento_informado', label: 'Consentimiento Informado' },
  { value: 'remision', label: 'Remisión Médica' },
  { value: 'certificado_medico', label: 'Certificado Médico' },
];

export default function EvaluatePage({ stats, module = 'general' }) {
  const [file, setFile] = useState(null);
  const [category, setCategory] = useState(module === 'health' ? 'historia_clinica' : 'general');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  const isHealth = module === 'health';

  const onDrop = useCallback((accepted) => {
    if (accepted.length) {
      setFile(accepted[0]);
      setResult(null);
      setError('');
    }
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'application/pdf': ['.pdf'],
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
      'text/plain': ['.txt'],
    },
    maxFiles: 1,
  });

  const handleEvaluate = async () => {
    if (!file) return;
    setLoading(true);
    setError('');
    setResult(null);
    try {
      const res = await evaluateDocument(file, category, module);
      setResult(res);
    } catch (err) {
      setError(err.response?.data?.detail || 'Error al evaluar el documento');
    } finally {
      setLoading(false);
    }
  };

  const decisionLabel = {
    approved: 'Aprobado',
    denied: 'Denegado',
    pending: 'Pendiente',
  };

  const confidenceColor = (c) => {
    if (c >= 0.7) return 'var(--green)';
    if (c >= 0.4) return 'var(--amber)';
    return 'var(--red)';
  };

  const noTraining = stats.total_documents === 0;

  return (
    <>
      <div className="page-header">
        <h2>{isHealth ? 'Evaluar documento — Módulo Salud' : 'Evaluar documento'}</h2>
        <p>
          {isHealth
            ? 'Sube un documento médico para que la IA lo clasifique según la normativa del SGSSS colombiano'
            : 'Sube un documento para que la IA prediga si debe ser aprobado o denegado'}
        </p>
      </div>

      {noTraining && (
        <div className="card" style={{ borderColor: 'rgba(251, 191, 36, 0.3)' }}>
          <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
            <AlertCircle size={20} style={{ color: 'var(--amber)', flexShrink: 0 }} />
            <div>
              <div style={{ fontWeight: 500, fontSize: 14, color: 'var(--amber-text)' }}>Sin datos de entrenamiento</div>
              <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                {isHealth
                  ? 'Primero sube documentos médicos aprobados y denegados en la sección "Entrenar". Puedes usar los documentos de la carpeta health_docs/entrenamiento.'
                  : 'Primero sube documentos aprobados y denegados en la sección "Entrenar".'}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Upload */}
      <div className="card">
        <div className="card-header">
          <span className="card-title">
            {isHealth ? <Stethoscope size={16} /> : <FileSearch size={16} />}
            {' '}Documento a evaluar
          </span>
        </div>

        <div {...getRootProps()} className={`dropzone ${isDragActive ? 'active' : ''}`}>
          <input {...getInputProps()} />
          <Upload className="dropzone-icon" />
          {file ? (
            <p style={{ color: 'var(--accent-light)', fontWeight: 500 }}>{file.name}</p>
          ) : (
            <>
              <p>Arrastra un archivo o haz clic para seleccionar</p>
              <p className="hint">PDF, DOCX o TXT — máx 20MB</p>
            </>
          )}
        </div>

        <div className="form-group" style={{ marginTop: 16 }}>
          <label>Tipo de documento {isHealth ? '' : '(opcional)'}</label>
          {isHealth ? (
            <select className="form-select" value={category} onChange={e => setCategory(e.target.value)}>
              {HEALTH_CATEGORIES.map(c => (
                <option key={c.value} value={c.value}>{c.label}</option>
              ))}
            </select>
          ) : (
            <input
              className="form-input"
              value={category}
              onChange={e => setCategory(e.target.value)}
              placeholder="Ej: facturas, contratos..."
            />
          )}
        </div>

        <button
          className="btn btn-primary"
          onClick={handleEvaluate}
          disabled={!file || loading || noTraining}
        >
          {loading ? (
            <><span className="spinner" /> Analizando con IA...</>
          ) : (
            <><Brain size={16} /> Evaluar documento</>
          )}
        </button>
      </div>

      {/* Loading state */}
      {loading && (
        <div className="card">
          <div className="loading-overlay">
            <div className="spinner" />
            <p>Analizando el documento{isHealth ? ' según normativa SGSSS' : ''} y comparando con el entrenamiento...</p>
            <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>Esto puede tomar unos segundos</p>
          </div>
        </div>
      )}

      {/* Error */}
      {error && (
        <div className="card" style={{ borderColor: 'rgba(248, 113, 113, 0.3)' }}>
          <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
            <XCircle size={20} style={{ color: 'var(--red)', flexShrink: 0 }} />
            <div style={{ fontSize: 14, color: 'var(--red-text)' }}>{error}</div>
          </div>
        </div>
      )}

      {/* Results */}
      {result && (
        <div className="result-card">
          <div className={`result-header ${result.decision}`}>
            <div style={{ flex: 1 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                {result.decision === 'approved' ? <CheckCircle size={24} /> : result.decision === 'denied' ? <XCircle size={24} /> : <Clock size={24} />}
                <span className="result-decision">{decisionLabel[result.decision] || result.decision}</span>
              </div>
              <div style={{ fontSize: 13, marginTop: 6, opacity: 0.8 }}>
                Confianza: {Math.round(result.confidence * 100)}%
              </div>
              <div className="confidence-bar">
                <div
                  className="confidence-fill"
                  style={{
                    width: `${result.confidence * 100}%`,
                    background: confidenceColor(result.confidence),
                  }}
                />
              </div>
            </div>
          </div>

          <div className="result-body">
            {/* Reasoning */}
            <div className="result-section">
              <h4><Brain size={14} style={{ display: 'inline', verticalAlign: -2, marginRight: 4 }} /> Razonamiento</h4>
              <p>{result.reasoning}</p>
            </div>

            {/* Suggestions */}
            {result.suggestions?.length > 0 && (
              <div className="result-section">
                <h4><Lightbulb size={14} style={{ display: 'inline', verticalAlign: -2, marginRight: 4 }} /> Sugerencias</h4>
                <ul className="suggestion-list">
                  {result.suggestions.map((s, i) => <li key={i}>{s}</li>)}
                </ul>
              </div>
            )}

            {/* Similar docs */}
            {result.similar_documents?.length > 0 && (
              <div className="result-section">
                <h4><GitCompare size={14} style={{ display: 'inline', verticalAlign: -2, marginRight: 4 }} /> Documentos similares</h4>
                {result.similar_documents.map((doc, i) => (
                  <div key={i} className="similar-doc">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span className={`badge badge-${doc.status}`}>
                        {doc.status === 'approved' ? 'Aprobado' : 'Denegado'}
                      </span>
                      <span style={{ fontSize: 13 }}>{doc.filename || 'Documento'}</span>
                    </div>
                    {doc.similarity != null && (
                      <span className="similarity">{Math.round(doc.similarity * 100)}% similar</span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
