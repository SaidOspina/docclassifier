import { useState, useEffect, useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import { Upload, FileText, Trash2, CheckCircle, XCircle, GraduationCap } from 'lucide-react';
import { uploadTrainingDoc, getTrainingDocs, deleteTrainingDoc } from '../api';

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

export default function TrainPage({ onUpdate, module = 'general' }) {
  const [docs, setDocs] = useState([]);
  const [file, setFile] = useState(null);
  const [status, setStatus] = useState('approved');
  const [reason, setReason] = useState('');
  const [category, setCategory] = useState(module === 'health' ? 'historia_clinica' : 'general');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const loadDocs = async () => {
    try {
      const list = await getTrainingDocs(module);
      setDocs(list);
    } catch {}
  };

  useEffect(() => {
    loadDocs();
    setCategory(module === 'health' ? 'historia_clinica' : 'general');
  }, [module]);

  const onDrop = useCallback((accepted) => {
    if (accepted.length) setFile(accepted[0]);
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

  const handleSubmit = async () => {
    if (!file) return;
    setLoading(true);
    setError('');
    try {
      await uploadTrainingDoc(file, status, reason, category, module);
      setFile(null);
      setReason('');
      await loadDocs();
      onUpdate?.();
    } catch (err) {
      setError(err.response?.data?.detail || 'Error al subir el documento');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await deleteTrainingDoc(id, module);
      await loadDocs();
      onUpdate?.();
    } catch {}
  };

  const isHealth = module === 'health';

  return (
    <>
      <div className="page-header">
        <h2>{isHealth ? 'Entrenar — Módulo Salud' : 'Entrenar el modelo'}</h2>
        <p>
          {isHealth
            ? 'Sube documentos médicos clasificados para que la IA aprenda a evaluar según normativa colombiana (SGSSS)'
            : 'Sube documentos clasificados para que el sistema aprenda los patrones'}
        </p>
      </div>

      {isHealth && (
        <div className="health-info-card">
          <div className="health-info-card-icon">ℹ</div>
          <div>
            <strong>Categorías de documentos de salud</strong> — Selecciona el tipo de documento médico para
            que la IA aplique los criterios normativos correctos (Res. 1995/1999, Dec. 2200/2005, Res. 3047/2008).
          </div>
        </div>
      )}

      {/* Upload form */}
      <div className="card">
        <div className="card-header">
          <span className="card-title"><GraduationCap size={16} /> Nuevo documento de entrenamiento</span>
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

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginTop: 16 }}>
          <div className="form-group">
            <label>Clasificación</label>
            <select className="form-select" value={status} onChange={e => setStatus(e.target.value)}>
              <option value="approved">Aprobado</option>
              <option value="denied">Denegado</option>
            </select>
          </div>
          <div className="form-group">
            <label>Categoría</label>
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
        </div>

        <div className="form-group">
          <label>Razón / Concepto de la decisión</label>
          <textarea
            className="form-textarea"
            value={reason}
            onChange={e => setReason(e.target.value)}
            placeholder={
              isHealth
                ? 'Ej: Documento completo con todos los datos del paciente, diagnóstico CIE-10, firma y RM del médico...'
                : 'Explique por qué este documento fue aprobado o denegado...'
            }
          />
        </div>

        {error && (
          <div style={{ padding: '8px 12px', background: 'var(--red-dim)', borderRadius: 8, fontSize: 13, color: 'var(--red-text)', marginBottom: 12 }}>
            {error}
          </div>
        )}

        <button className="btn btn-primary" onClick={handleSubmit} disabled={!file || loading}>
          {loading ? <><span className="spinner" /> Procesando...</> : <><Upload size={16} /> Subir documento</>}
        </button>
      </div>

      {/* Document list */}
      <div className="card">
        <div className="card-header">
          <span className="card-title"><FileText size={16} /> Documentos de entrenamiento ({docs.length})</span>
        </div>

        {docs.length === 0 ? (
          <div className="empty-state">
            <FileText className="empty-state-icon" />
            <p>No hay documentos aún</p>
            <p style={{ fontSize: 12, marginTop: 4 }}>
              {isHealth
                ? 'Sube documentos médicos aprobados y denegados según normativa colombiana'
                : 'Sube documentos aprobados y denegados para comenzar'}
            </p>
          </div>
        ) : (
          <div className="doc-list">
            {docs.map((doc) => (
              <div key={doc.id} className="doc-item">
                <div className="doc-icon">
                  <FileText size={18} />
                </div>
                <div className="doc-info">
                  <div className="doc-name">{doc.filename}</div>
                  <div className="doc-meta">
                    {doc.category} &middot; {doc.reason ? doc.reason.slice(0, 60) + (doc.reason.length > 60 ? '...' : '') : 'Sin razón'}
                  </div>
                </div>
                <span className={`badge badge-${doc.status}`}>
                  {doc.status === 'approved' ? <CheckCircle size={12} /> : <XCircle size={12} />}
                  {doc.status === 'approved' ? 'Aprobado' : 'Denegado'}
                </span>
                <div className="doc-actions">
                  <button className="btn btn-danger btn-sm" onClick={() => handleDelete(doc.id)}>
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
