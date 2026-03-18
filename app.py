"""
Asistente de Viajes - Chatbot con Flask y Gemini API
Incluye historial persistente de conversaciones en conversations.json
"""

import os
import json
import uuid
from pathlib import Path
from datetime import datetime
from flask import Flask, render_template, request, jsonify, session
from google import genai
from google.genai import types
from dotenv import load_dotenv

# ─── Configuración inicial ────────────────────────────────────────────────────
BASEDIR = Path(__file__).resolve().parent
load_dotenv(BASEDIR / ".env")

app = Flask(__name__)
app.secret_key = os.environ.get("SECRET_KEY", "clave-secreta-viajes-2024")

GEMINI_API_KEY = os.environ.get("GEMINI_API_KEY", "")
client = genai.Client(api_key=GEMINI_API_KEY)

MODEL_ID = "gemini-3-flash-preview"

# Sesiones de chat en memoria (objeto Gemini, no serializable)
chat_sessions = {}

# Archivo de historial persistente
HISTORY_FILE = BASEDIR / "conversations.json"


# ─── Helpers de historial ─────────────────────────────────────────────────────

def load_history() -> list:
    """Carga el historial desde el archivo JSON. Devuelve lista vacía si no existe."""
    if HISTORY_FILE.exists():
        try:
            with open(HISTORY_FILE, "r", encoding="utf-8") as f:
                return json.load(f)
        except (json.JSONDecodeError, IOError):
            return []
    return []


def save_history(history: list) -> None:
    """Guarda el historial completo en el archivo JSON."""
    with open(HISTORY_FILE, "w", encoding="utf-8") as f:
        json.dump(history, f, ensure_ascii=False, indent=2)


def get_conv_index(history: list, conv_id: str) -> int:
    """Devuelve el índice de una conversación por su ID, o -1 si no existe."""
    for i, conv in enumerate(history):
        if conv["id"] == conv_id:
            return i
    return -1


# ─── Rutas ───────────────────────────────────────────────────────────────────

@app.route("/")
def index():
    """Sirve la página principal del chatbot."""
    return render_template("index.html")


@app.route("/configurar", methods=["POST"])
def configurar():
    """
    Recibe la instrucción de sistema y la temperatura.
    Crea (o reinicia) la sesión de chat y registra una nueva entrada en el historial.
    """
    data = request.get_json()
    if not data:
        return jsonify({"error": "No se recibieron datos de configuración."}), 400

    system_prompt = data.get("system_prompt", "").strip()
    temperature = data.get("temperature", 1.0)

    try:
        temperature = float(temperature)
        temperature = max(0.0, min(2.0, temperature))
    except (ValueError, TypeError):
        temperature = 1.0

    if not system_prompt:
        return jsonify({"error": "La instrucción de sistema no puede estar vacía."}), 400

    # Obtener o crear session_id
    session_id = session.get("session_id")
    if not session_id:
        session_id = str(uuid.uuid4())
        session["session_id"] = session_id

    # Eliminar sesión Gemini anterior
    if session_id in chat_sessions:
        del chat_sessions[session_id]

    # Crear nueva sesión de chat con Gemini
    chat = client.chats.create(
        model=MODEL_ID,
        config=types.GenerateContentConfig(
            system_instruction=system_prompt,
            temperature=temperature,
        ),
    )
    chat_sessions[session_id] = {"chat": chat}

    # Crear nueva entrada de conversación en el historial
    now = datetime.now()
    conv_id = str(uuid.uuid4())
    conv_entry = {
        "id": conv_id,
        "session_id": session_id,
        "titulo": f"Conversación del {now.strftime('%d/%m/%Y %H:%M')}",
        "system_prompt": system_prompt,
        "temperature": temperature,
        "fecha_inicio": now.isoformat(),
        "fecha_fin": None,
        "mensajes": [],
    }

    history = load_history()
    history.insert(0, conv_entry)   # más reciente primero
    save_history(history)

    # Guardar conv_id en sesión Flask para referenciarlo en /chat
    session["conv_id"] = conv_id

    return jsonify({
        "message": "Sesión configurada correctamente.",
        "temperature": temperature,
        "conv_id": conv_id,
    }), 200


@app.route("/chat", methods=["POST"])
def chat():
    """
    Recibe el mensaje del usuario, lo envía a Gemini y guarda
    ambos mensajes (usuario + bot) en el historial.
    """
    session_id = session.get("session_id")
    conv_id = session.get("conv_id")

    if not session_id or session_id not in chat_sessions:
        return jsonify({
            "error": "No existe una sesión activa. Por favor configura el chatbot primero."
        }), 400

    data = request.get_json()
    if not data:
        return jsonify({"error": "No se recibió ningún mensaje."}), 400

    user_message = data.get("message", "").strip()
    if not user_message:
        return jsonify({"error": "El mensaje no puede estar vacío."}), 400

    try:
        chat_obj = chat_sessions[session_id]["chat"]
        response = chat_obj.send_message(user_message)
        bot_reply = response.text

        # Guardar mensajes en historial
        if conv_id:
            now = datetime.now().isoformat()
            history = load_history()
            idx = get_conv_index(history, conv_id)
            if idx >= 0:
                history[idx]["mensajes"].append({"rol": "usuario", "texto": user_message, "hora": now})
                history[idx]["mensajes"].append({"rol": "bot", "texto": bot_reply, "hora": now})
                # Actualizar título con el primer mensaje del usuario
                if len(history[idx]["mensajes"]) == 2:
                    preview = user_message[:50] + ("..." if len(user_message) > 50 else "")
                    historia_fecha = datetime.fromisoformat(history[idx]["fecha_inicio"]).strftime("%d/%m/%Y %H:%M")
                    history[idx]["titulo"] = f"{preview} — {historia_fecha}"
                save_history(history)

        return jsonify({"reply": bot_reply}), 200

    except Exception as e:
        return jsonify({"error": f"Error al comunicarse con Gemini: {str(e)}"}), 500


@app.route("/reset", methods=["POST"])
def reset():
    """Elimina la sesión activa y marca la conversación como finalizada."""
    session_id = session.get("session_id")
    conv_id = session.get("conv_id")

    if session_id and session_id in chat_sessions:
        del chat_sessions[session_id]

    # Marcar fecha_fin en historial
    if conv_id:
        history = load_history()
        idx = get_conv_index(history, conv_id)
        if idx >= 0:
            history[idx]["fecha_fin"] = datetime.now().isoformat()
            save_history(history)

    session.clear()
    return jsonify({"message": "Sesión eliminada correctamente."}), 200


@app.route("/historial", methods=["GET"])
def historial():
    """Devuelve la lista de todas las conversaciones (sin mensajes) para el panel."""
    history = load_history()
    # Devolver solo metadata, sin los mensajes completos
    summary = [
        {
            "id": c["id"],
            "titulo": c["titulo"],
            "temperature": c["temperature"],
            "fecha_inicio": c["fecha_inicio"],
            "fecha_fin": c["fecha_fin"],
            "num_mensajes": len(c["mensajes"]),
        }
        for c in history
    ]
    return jsonify(summary), 200


@app.route("/historial/<conv_id>", methods=["GET"])
def historial_detalle(conv_id):
    """Devuelve los mensajes completos de una conversación específica."""
    history = load_history()
    idx = get_conv_index(history, conv_id)
    if idx < 0:
        return jsonify({"error": "Conversación no encontrada."}), 404
    return jsonify(history[idx]), 200


@app.route("/historial/<conv_id>", methods=["DELETE"])
def eliminar_conversacion(conv_id):
    """Elimina una conversación del historial."""
    history = load_history()
    idx = get_conv_index(history, conv_id)
    if idx < 0:
        return jsonify({"error": "Conversación no encontrada."}), 404
    history.pop(idx)
    save_history(history)
    return jsonify({"message": "Conversación eliminada."}), 200


# ─── Punto de entrada ─────────────────────────────────────────────────────────

if __name__ == "__main__":
    if not GEMINI_API_KEY:
        print("[ADVERTENCIA] No se encontro GEMINI_API_KEY en el archivo .env")
    else:
        print(f"[OK] API Key cargada: {GEMINI_API_KEY[:10]}...")
    print(f"[INFO] Directorio: {BASEDIR}")
    app.run(debug=True, port=5000)

