import { useState, useEffect } from 'react';
import { GraduationCap, FileSearch, BarChart3, Stethoscope, LayoutGrid } from 'lucide-react';
import TrainPage from './pages/TrainPage';
import EvaluatePage from './pages/EvaluatePage';
import DashboardPage from './pages/DashboardPage';
import { getTrainingStats } from './api';
import logo from './img/logo.png';

const NAV = [
  { id: 'dashboard', label: 'Dashboard', icon: BarChart3 },
  { id: 'train', label: 'Entrenar', icon: GraduationCap },
  { id: 'evaluate', label: 'Evaluar', icon: FileSearch },
];

const MODULES = [
  { id: 'general', label: 'General', icon: LayoutGrid },
  { id: 'health', label: 'Salud', icon: Stethoscope },
];

export default function App() {
  const [page, setPage] = useState('dashboard');
  const [module, setModule] = useState('general');
  const [stats, setStats] = useState({ total_documents: 0, approved: 0, denied: 0, categories: {} });

  const refreshStats = async () => {
    try {
      const s = await getTrainingStats(module);
      setStats(s);
    } catch { /* backend not ready */ }
  };

  useEffect(() => { refreshStats(); }, [page, module]);

  const handleModuleChange = (newModule) => {
    setModule(newModule);
    setPage('dashboard');
  };

  return (
    <div className="app-layout">
      {/* Sidebar */}
      <aside className="sidebar">
        <div className="sidebar-logo">
          <img src={logo} alt="DocClassifier" className="sidebar-logo-img" />
          <p className={`sidebar-module-label ${module === 'health' ? 'health' : ''}`}>
            {module === 'health' ? 'Módulo Salud Colombia' : 'Clasificación inteligente de documentos'}
          </p>
        </div>

        {/* Module switcher */}
        <div className="module-switcher">
          {MODULES.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              className={`module-btn ${module === id ? 'active' : ''} ${id === 'health' ? 'health' : ''}`}
              onClick={() => handleModuleChange(id)}
            >
              <Icon size={15} />
              {label}
            </button>
          ))}
        </div>

        {module === 'health' && (
          <div className="health-banner">
            <Stethoscope size={14} />
            <span>Sistema de Salud colombiano — normativa SGSSS</span>
          </div>
        )}

        <nav className="sidebar-nav">
          {NAV.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              className={`nav-item ${page === id ? 'active' : ''}`}
              onClick={() => setPage(id)}
            >
              <Icon size={18} />
              {label}
            </button>
          ))}
        </nav>

        <div className="sidebar-stats">
          <div className="stat-row">
            <span className="label">Documentos</span>
            <span className="value">{stats.total_documents}</span>
          </div>
          <div className="stat-row">
            <span className="label">Aprobados</span>
            <span className="value" style={{ color: 'var(--green-text)' }}>{stats.approved}</span>
          </div>
          <div className="stat-row">
            <span className="label">Denegados</span>
            <span className="value" style={{ color: 'var(--red-text)' }}>{stats.denied}</span>
          </div>
          <div className="stat-row">
            <span className="label">Categorías</span>
            <span className="value">{Object.keys(stats.categories).length}</span>
          </div>
        </div>
      </aside>

      {/* Main */}
      <main className="main-content">
        {page === 'dashboard' && <DashboardPage stats={stats} module={module} />}
        {page === 'train' && <TrainPage onUpdate={refreshStats} module={module} />}
        {page === 'evaluate' && <EvaluatePage stats={stats} module={module} />}
      </main>
    </div>
  );
}
