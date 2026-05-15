import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  timeout: 120000,
});

// ── Training ──
export async function uploadTrainingDoc(file, status, reason, category = 'general', module = 'general') {
  const form = new FormData();
  form.append('file', file);
  form.append('status', status);
  form.append('reason', reason);
  form.append('category', category);
  form.append('module', module);
  const { data } = await api.post('/train/upload', form);
  return data;
}

export async function getTrainingDocs(module = 'general') {
  const { data } = await api.get('/train/documents', { params: { module } });
  return data;
}

export async function getTrainingStats(module = 'general') {
  const { data } = await api.get('/train/stats', { params: { module } });
  return data;
}

export async function deleteTrainingDoc(id, module = 'general') {
  const { data } = await api.delete(`/train/documents/${id}`, { params: { module } });
  return data;
}

// ── Evaluation ──
export async function evaluateDocument(file, category = 'general', module = 'general') {
  const form = new FormData();
  form.append('file', file);
  form.append('category', category);
  form.append('module', module);
  const { data } = await api.post('/evaluate/', form);
  return data;
}

export async function submitFeedback(documentId, correctStatus, correctReason = '', module = 'general') {
  const { data } = await api.post('/evaluate/feedback', {
    document_id: documentId,
    correct_status: correctStatus,
    correct_reason: correctReason,
    module,
  });
  return data;
}

// ── Health ──
export async function getHealth() {
  const { data } = await api.get('/health');
  return data;
}

// ── Ollama ──
export async function getOllamaStatus() {
  const { data } = await api.get('/ollama/status');
  return data;
}
