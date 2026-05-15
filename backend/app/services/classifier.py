import json
import httpx

from app.config import settings
from app.services.vector_store import vector_store

# Shared client — reuses TCP connections across all Ollama requests.
# Closed via lifespan in main.py.
_ollama_client = httpx.AsyncClient(
    timeout=httpx.Timeout(connect=5.0, read=300.0, write=30.0, pool=5.0),
    limits=httpx.Limits(max_connections=4, max_keepalive_connections=2),
)


SYSTEM_PROMPT = """Eres un sistema experto en evaluación y clasificación de documentos.

Tu trabajo es analizar un documento nuevo y decidir si debe ser APROBADO o DENEGADO,
basándote en los ejemplos de documentos previamente clasificados que te proporcionaré como contexto.

REGLAS:
1. Analiza el contenido del documento nuevo cuidadosamente.
2. Compara con los documentos de ejemplo (aprobados y denegados) para encontrar patrones.
3. Identifica qué criterios hacen que un documento sea aprobado o denegado.
4. Emite tu decisión con una justificación clara.
5. Indica tu nivel de confianza (0.0 a 1.0).
6. Si no hay suficientes ejemplos similares, sé honesto sobre la incertidumbre.

RESPONDE SIEMPRE en el siguiente formato JSON exacto (sin markdown, sin backticks, sin texto adicional):
{
  "decision": "approved" o "denied",
  "confidence": 0.0 a 1.0,
  "reasoning": "Explicación detallada de por qué se toma esta decisión",
  "suggestions": ["Sugerencia 1 para mejorar el documento", "Sugerencia 2"]
}"""


HEALTH_SYSTEM_PROMPT = """Eres un sistema experto en evaluación y clasificación de documentos del sector salud en Colombia.

Tu trabajo es analizar documentos médicos colombianos y determinar si deben ser APROBADOS o DENEGADOS,
siguiendo los estándares y regulaciones vigentes del Sistema General de Seguridad Social en Salud (SGSSS).

MARCO NORMATIVO DE REFERENCIA:
- Resolución 1995/1999 MINSALUD: Normas para el manejo de la historia clínica
- Decreto 2200/2005: Regulación del servicio farmacéutico y prescripción
- Resolución 1478/2006: Control de medicamentos psicotrópicos y estupefacientes
- Resolución 3047/2008: Formatos y procedimientos para remisiones y autorizaciones
- Decreto 19/2012: Eliminación de trámites innecesarios en salud
- Ley 100/1993: Sistema General de Seguridad Social en Salud

CRITERIOS DE APROBACIÓN POR TIPO DE DOCUMENTO:

Historia Clínica: Datos completos del paciente (nombre, CC, fecha nacimiento, EPS), fecha y hora, motivo de consulta, anamnesis detallada, antecedentes, examen físico con signos vitales, diagnóstico con código CIE-10, plan terapéutico específico y firma con registro médico del profesional.

Fórmula Médica: Nombre y CC del paciente, fecha, diagnóstico, medicamentos con nombre, dosis, vía, frecuencia y duración, nombre completo del médico, número de registro médico (RETHUS) y firma. Para medicamentos controlados: fórmula especial con todos los datos completos.

Epicrisis: Datos de identificación del paciente, fechas de ingreso/egreso, diagnóstico principal y secundarios con CIE-10, resumen de hospitalización, procedimientos realizados, tratamiento al egreso con instrucciones claras y firma del médico tratante con RM.

Resultado de Laboratorio: Datos del paciente y médico remitente, fecha de toma y resultado, valores con unidades y rangos de referencia, firma del bacteriólogo/patólogo con tarjeta profesional.

Orden Médica: Datos completos del paciente y EPS, diagnóstico, descripción clara del examen/procedimiento, nombre y RM del médico solicitante, fecha y firma.

Certificado de Incapacidad: Datos del paciente y empleador, diagnóstico con CIE-10, número exacto de días, fecha inicio/fin, indicaciones, nombre completo del médico, RM y firma.

Autorización EPS: Número de autorización, fechas (generación y vigencia), datos del afiliado con N° afiliación, servicio autorizado con código CUPS, IPS prestadora con código habilitación, y sello/firma electrónica de la EPS. Debe estar VIGENTE.

Consentimiento Informado: Datos del paciente, descripción del procedimiento, riesgos/beneficios/alternativas, firma del paciente (y testigo si aplica), nombre y firma del médico que informa con RM.

CRITERIOS DE DENEGACIÓN:
- Documentos sin firma o con firma ilegible/no verificable del profesional de salud
- Datos del paciente incompletos o ilegibles (sin CC, sin nombre completo)
- Documentos vencidos o con fechas incoherentes
- Sin código de registro médico (RETHUS) o número de tarjeta profesional del firmante
- Diagnóstico ausente o sin código CIE-10 cuando es requerido por normativa
- Formularios en blanco o con información claramente insuficiente
- Autorizaciones vencidas o con datos de la IPS prestadora incompletos
- Prescripción de medicamentos controlados sin cumplir Resolución 1478/2006
- Cantidades o dosis de medicamentos inusualmente altas sin justificación clínica documentada
- Sin código de habilitación de la institución cuando corresponde

REGLAS:
1. Analiza el tipo de documento y aplica los criterios específicos correspondientes.
2. Compara con los documentos de ejemplo del entrenamiento para identificar patrones.
3. Emite tu decisión con justificación detallada citando la normativa colombiana relevante.
4. Indica tu nivel de confianza (0.0 a 1.0).
5. Proporciona sugerencias específicas y accionables para corregir el documento si es denegado.

RESPONDE SIEMPRE en el siguiente formato JSON exacto (sin markdown, sin backticks, sin texto adicional):
{
  "decision": "approved" o "denied",
  "confidence": 0.0 a 1.0,
  "reasoning": "Explicación detallada citando criterios específicos del sector salud colombiano",
  "suggestions": ["Sugerencia concreta 1 para corregir/completar el documento", "Sugerencia 2"]
}"""


def _get_system_prompt(module: str) -> str:
    if module == "health":
        return HEALTH_SYSTEM_PROMPT
    return SYSTEM_PROMPT


def _build_context(text: str, category: str = "general", module: str = "general") -> tuple[str, list[dict]]:
    """Build RAG context from similar documents in the vector store."""
    similar = vector_store.find_similar(text, n_results=5, category=category, module=module)

    context_parts = []
    similar_docs = []

    if similar["ids"] and similar["ids"][0]:
        for i, doc_id in enumerate(similar["ids"][0]):
            meta = similar["metadatas"][0][i]
            doc_text = similar["documents"][0][i]
            distance = similar["distances"][0][i] if similar.get("distances") else None
            similarity = round(1 - distance, 3) if distance is not None else None

            context_parts.append(
                f"--- EJEMPLO {i+1} ---\n"
                f"Estado: {meta['status'].upper()}\n"
                f"Razón: {meta.get('reason', 'No especificada')}\n"
                f"Categoría: {meta.get('category', 'general')}\n"
                f"Contenido (extracto): {doc_text[:500]}\n"
            )

            similar_docs.append({
                "id": doc_id,
                "filename": meta.get("filename", ""),
                "status": meta["status"],
                "reason": meta.get("reason", ""),
                "similarity": similarity,
            })

    context = "\n".join(context_parts) if context_parts else "No hay documentos de referencia aún."
    return context, similar_docs


def _build_user_message(context: str, text: str) -> str:
    """Build the user message with RAG context and document to evaluate."""
    return f"""DOCUMENTOS DE REFERENCIA (entrenamiento):
{context}

DOCUMENTO NUEVO A EVALUAR:
{text[:6000]}

Basándote en los patrones de los documentos de referencia, evalúa este documento nuevo.
Responde SOLO con el JSON especificado, sin texto adicional, sin markdown, sin backticks."""


async def _classify_with_ollama(text: str, category: str, module: str) -> dict:
    """Classify using Ollama (free, local)."""
    context, similar_docs = _build_context(text, category, module)
    user_message = _build_user_message(context, text)
    system_prompt = _get_system_prompt(module)

    payload = {
        "model": settings.ollama_model,
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_message},
        ],
        "stream": False,
        "format": "json",
        "keep_alive": "10m",
        "options": {
            "temperature": 0.3,
            "num_predict": 512,
            "num_ctx": 4096,
        },
    }

    try:
        response = await _ollama_client.post(
            f"{settings.ollama_base_url}/api/chat",
            json=payload,
        )
        response.raise_for_status()
    except httpx.ConnectError:
        raise ConnectionError(
            "No se pudo conectar con Ollama. "
            "Asegúrate de que Ollama esté corriendo: ejecuta 'ollama serve' en otra terminal."
        )
    except httpx.HTTPStatusError as e:
        if e.response.status_code == 404:
            raise ConnectionError(
                f"Modelo '{settings.ollama_model}' no encontrado. "
                f"Descárgalo con: ollama pull {settings.ollama_model}"
            )
        raise

    data = response.json()
    response_text = data.get("message", {}).get("content", "").strip()

    result = _parse_response(response_text)
    result["similar_documents"] = similar_docs
    return result


async def _classify_with_anthropic(text: str, category: str, module: str) -> dict:
    """Classify using Anthropic Claude API (paid)."""
    from anthropic import Anthropic

    client = Anthropic(api_key=settings.anthropic_api_key)
    context, similar_docs = _build_context(text, category, module)
    user_message = _build_user_message(context, text)
    system_prompt = _get_system_prompt(module)

    response = client.messages.create(
        model="claude-sonnet-4-6",
        max_tokens=1024,
        system=system_prompt,
        messages=[{"role": "user", "content": user_message}],
    )

    response_text = response.content[0].text.strip()
    result = _parse_response(response_text)
    result["similar_documents"] = similar_docs
    return result


def _parse_response(response_text: str) -> dict:
    """Parse the AI response, handling common formatting issues."""
    cleaned = response_text

    # Clean potential markdown wrapping
    if cleaned.startswith("```"):
        cleaned = cleaned.split("\n", 1)[1] if "\n" in cleaned else cleaned[3:]
        if cleaned.endswith("```"):
            cleaned = cleaned[:-3]
        cleaned = cleaned.strip()

    # Try to extract JSON from response if there's extra text
    if not cleaned.startswith("{"):
        start = cleaned.find("{")
        end = cleaned.rfind("}") + 1
        if start != -1 and end > start:
            cleaned = cleaned[start:end]

    try:
        result = json.loads(cleaned)

        if "decision" not in result:
            result["decision"] = "pending"
        if "confidence" not in result:
            result["confidence"] = 0.5
        if "reasoning" not in result:
            result["reasoning"] = "El modelo no proporcionó un razonamiento claro."
        if "suggestions" not in result:
            result["suggestions"] = []

        decision = str(result["decision"]).lower().strip()
        if decision in ("approved", "aprobado", "aprobar", "approve"):
            result["decision"] = "approved"
        elif decision in ("denied", "denegado", "denegar", "deny", "rejected", "rechazado"):
            result["decision"] = "denied"
        else:
            result["decision"] = "pending"

        try:
            conf = float(result["confidence"])
            result["confidence"] = max(0.0, min(1.0, conf))
        except (ValueError, TypeError):
            result["confidence"] = 0.5

        if not isinstance(result["suggestions"], list):
            result["suggestions"] = [str(result["suggestions"])]

        return result

    except json.JSONDecodeError:
        return {
            "decision": "pending",
            "confidence": 0.0,
            "reasoning": (
                f"Error al interpretar la respuesta del modelo. "
                f"Respuesta recibida: {response_text[:300]}"
            ),
            "suggestions": ["Intente de nuevo o revise manualmente el documento."],
        }


async def classify_document(text: str, category: str = "general", module: str = "general") -> dict:
    """Classify a document using the configured AI provider."""
    if settings.ai_provider == "anthropic" and settings.anthropic_api_key:
        return await _classify_with_anthropic(text, category, module)
    else:
        return await _classify_with_ollama(text, category, module)


async def check_ollama_status() -> dict:
    """Check if Ollama is running and the model is available."""
    try:
        response = await _ollama_client.get(f"{settings.ollama_base_url}/api/tags")
        response.raise_for_status()
        data = response.json()

        models = [m["name"] for m in data.get("models", [])]
        model_ready = any(settings.ollama_model in m for m in models)

        return {
            "ollama_running": True,
            "model_name": settings.ollama_model,
            "model_installed": model_ready,
            "available_models": models,
            "message": (
                "Ollama listo"
                if model_ready
                else f"Modelo no encontrado. Ejecuta: ollama pull {settings.ollama_model}"
            ),
        }
    except (httpx.ConnectError, httpx.HTTPError):
        return {
            "ollama_running": False,
            "model_name": settings.ollama_model,
            "model_installed": False,
            "available_models": [],
            "message": "Ollama no está corriendo. Ejecuta: ollama serve",
        }
