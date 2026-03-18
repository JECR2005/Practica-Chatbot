# 🌍 Asistente de Viajes — Chatbot con Flask & Gemini AI

Chatbot personalizado de viajes construido con **Flask** y la **API de Gemini**. Permite explorar culturas, gastronomía y destinos turísticos de todo el mundo con un asistente de IA entusiasta.

---

## 📋 Requisitos

- Python 3.10+
- Una API Key de Google Gemini ([obtener aquí](https://aistudio.google.com/app/apikey))

---

## 🚀 Instalación y Ejecución

### 1. Instalar dependencias

```bash
pip install -r requirements.txt
```

### 2. Configurar la API Key

Edita el archivo `.env` y reemplaza el valor de `GEMINI_API_KEY`:

```env
GEMINI_API_KEY=tu_api_key_aqui
SECRET_KEY=clave-secreta-para-sesiones-flask
```

### 3. Ejecutar la aplicación

```bash
python app.py
```

Abre tu navegador en: **http://localhost:5000**

---

## 🗂️ Estructura del Proyecto

```
Practica Chatbot/
├── app.py                  # Backend Flask (rutas y lógica)
├── requirements.txt        # Dependencias Python
├── .env                    # Variables de entorno (API Key)
├── templates/
│   └── index.html          # Plantilla HTML principal
└── static/
    ├── css/
    │   └── style.css       # Estilos premium
    └── js/
        └── main.js         # Lógica del frontend
```

---

## 🔌 Rutas del Backend

| Método | Ruta          | Descripción                                      |
|--------|---------------|--------------------------------------------------|
| GET    | `/`           | Sirve la página principal                        |
| POST   | `/configurar` | Crea la sesión de chat con prompt y temperatura  |
| POST   | `/chat`       | Envía mensaje y devuelve respuesta de Gemini     |
| POST   | `/reset`      | Elimina la sesión activa                         |

---

## ⚙️ Conceptos Clave

| Concepto              | Descripción                                                                 |
|-----------------------|-----------------------------------------------------------------------------|
| **System Prompt**     | Instrucción enviada al modelo antes de la conversación para definir su rol  |
| **Temperatura**       | Valor 0.0–2.0 que controla la creatividad de las respuestas                 |
| **Sesión de Chat**    | Objeto `client.chats.create()` que mantiene el historial automáticamente    |

---

## 🎨 Características de la UI

- **Panel lateral** de configuración con prompt y slider de temperatura
- **Feedback en tiempo real** del valor de temperatura con colores dinámicos
- **Burbujas diferenciadas** para usuario y bot
- **Indicador de carga** animado mientras Gemini responde
- **Scroll automático** al último mensaje
- **Enter** para enviar, **Shift+Enter** para nueva línea
- **Diseño responsive** con tema de viajes premium
