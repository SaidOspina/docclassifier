# DocClassifier AI

Sistema inteligente de clasificación de documentos basado en IA.
Aprende de documentos aprobados y denegados para evaluar nuevos documentos automáticamente
**100% gratuito** — usa Ollama para correr IA localmente sin pagar APIs.

## Arquitectura

- **Backend**: Python + FastAPI
- **IA**: Ollama (local, gratuito) con RAG (Retrieval-Augmented Generation)
- **Vector DB**: ChromaDB (almacenamiento local de embeddings)
- **Frontend**: React + Vite
- **Extracción**: PyMuPDF (PDF), python-docx (DOCX)

## Requisitos previos

- Python 3.11+
- Node.js 18+
- Ollama ([descargar aquí](https://ollama.com))
- Mínimo 8GB de RAM (para el modelo de IA)

## Instalación

### 1. Instalar Ollama (el motor de IA)

```bash
# Descargar e instalar desde https://ollama.com
# Luego descargar el modelo (solo la primera vez, ~4.7GB):
ollama pull llama3.1:8b
```

Modelos alternativos según tu hardware:

| Modelo | RAM mínima | Tamaño | Calidad |
|--------|-----------|--------|---------|
| `llama3.1:8b` | 8GB | 4.7GB | Buena (recomendado) |
| `llama3.2:3b` | 4GB | 2.0GB | Aceptable (PCs limitados) |
| `mistral:7b` | 8GB | 4.1GB | Buena |
| `llama3.1:70b` | 48GB | 40GB | Excelente (si tienes GPU potente) |

Para cambiar el modelo, edita `OLLAMA_MODEL` en el archivo `.env`.

### 2. Backend

```bash
cd backend

# Crear entorno virtual
python -m venv venv
source venv/bin/activate  # Linux/Mac
# venv\Scripts\activate   # Windows

# Instalar dependencias
pip install -r requirements.txt

# Configurar variables de entorno
cp .env.example .env
# El .env ya viene configurado para Ollama, no necesitas cambiar nada
```

### 3. Frontend

```bash
cd frontend
npm install
```

## Ejecución

### Terminal 1: Ollama
```bash
ollama serve
```
(Si instalaste Ollama como aplicación de escritorio, ya corre automáticamente)

### Terminal 2: Backend
```bash
cd backend
source venv/bin/activate
.\venv\Scripts\Activate
uvicorn main:app --reload --port 8000
```

### Terminal 3: Frontend
```bash
cd frontend
npm run dev
```

Abrir http://localhost:5173

## Uso

### Paso 1: Entrenar
1. Ve a la sección **Entrenar**
2. Sube documentos que ya han sido evaluados
3. Selecciona si fue **Aprobado** o **Denegado**
4. Escribe la **razón/concepto** de la decisión
5. Asigna una **categoría** (ej: facturas, contratos, solicitudes)

### Paso 2: Evaluar
1. Ve a la sección **Evaluar**
2. Sube un documento nuevo
3. El sistema comparará con los documentos de entrenamiento
4. Recibirás: decisión, confianza, razonamiento y sugerencias

### Paso 3: Retroalimentar
- Si la decisión fue incorrecta, corrige la clasificación
- El sistema aprende de las correcciones

## ¿Cómo funciona la IA?

El sistema usa **RAG (Retrieval-Augmented Generation)**:

1. Cuando subes un documento de entrenamiento, se extrae el texto y se genera un
   **embedding** (vector numérico) que se almacena en ChromaDB.

2. Cuando evalúas un nuevo documento, el sistema:
   - Extrae el texto del documento nuevo
   - Busca los 5 documentos más similares en ChromaDB
   - Construye un prompt con esos ejemplos como contexto
   - Le pide al modelo de IA (Ollama) que clasifique basándose en los patrones

3. La retroalimentación actualiza las clasificaciones en ChromaDB,
   mejorando las futuras evaluaciones.

## Upgrade a Claude API (opcional, de pago)

Si en el futuro consigues financiación y quieres mejor precisión:

1. Obtén una API key en https://console.anthropic.com
2. Instala la librería: `pip install anthropic`
3. Edita tu `.env`:
   ```
   AI_PROVIDER=anthropic
   ANTHROPIC_API_KEY=tu-key-aqui
   ```
4. Reinicia el backend

El sistema cambia automáticamente entre Ollama y Claude sin modificar código.

## API Endpoints

| Método | Ruta | Descripción |
|--------|------|-------------|
| POST | `/api/train/upload` | Subir documento de entrenamiento |
| GET | `/api/train/documents` | Listar documentos de entrenamiento |
| GET | `/api/train/stats` | Estadísticas del entrenamiento |
| DELETE | `/api/train/documents/{id}` | Eliminar documento |
| POST | `/api/evaluate/` | Evaluar un documento nuevo |
| POST | `/api/evaluate/feedback` | Enviar retroalimentación |
| GET | `/api/health` | Estado del sistema |
| GET | `/api/ollama/status` | Estado de conexión con Ollama |

Documentación interactiva: http://localhost:8000/docs

## Estructura del proyecto

```
docclassifier/
├── backend/
│   ├── app/
│   │   ├── config.py            # Configuración (Ollama/Anthropic)
│   │   ├── models/
│   │   │   └── schemas.py       # Modelos Pydantic
│   │   ├── routers/
│   │   │   ├── train.py         # Endpoints de entrenamiento
│   │   │   └── evaluate.py      # Endpoints de evaluación
│   │   └── services/
│   │       ├── extractor.py     # Extracción de texto (PDF, DOCX)
│   │       ├── vector_store.py  # ChromaDB (embeddings)
│   │       └── classifier.py   # Clasificación con Ollama/Claude
│   ├── main.py
│   ├── requirements.txt
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── api.js
│   │   ├── App.jsx
│   │   ├── pages/
│   │   │   ├── DashboardPage.jsx
│   │   │   ├── TrainPage.jsx
│   │   │   └── EvaluatePage.jsx
│   │   ├── main.jsx
│   │   └── index.css
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
└── README.md
```

## Troubleshooting

**"No se pudo conectar con Ollama"**
→ Asegúrate de que Ollama esté corriendo: `ollama serve`

**"Modelo no encontrado"**
→ Descarga el modelo: `ollama pull llama3.1:8b`

**Respuestas lentas**
→ La primera evaluación es más lenta (~30s). Las siguientes son más rápidas.
→ Si tu PC es limitado, usa un modelo más pequeño: `ollama pull llama3.2:3b`

**Error de memoria**
→ Cierra otras aplicaciones pesadas. El modelo necesita ~5-6GB de RAM.
→ Alternativa ligera: cambia a `llama3.2:3b` en el `.env`
