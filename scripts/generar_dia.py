import io
import json
import os
import re
import time
from datetime import datetime
from zoneinfo import ZoneInfo

import requests
from PIL import Image

# --- CONFIGURACIÓN Y CANDADO DE ZONA HORARIA (LIMA, PERÚ) ---
TZ_PERU = ZoneInfo("America/Lima")
HOY_STR = datetime.now(TZ_PERU).strftime("%Y-%m-%d")

HISTORIAL_PATH = "data/historial.json"
FLORES_DIR = "assets/flores"

HF_TOKEN = os.environ.get("HF_TOKEN", "").strip()

# Modelos en Hugging Face (Texto con respaldo automático + Imagen)
HF_TEXT_MODELS = [
    "Qwen/Qwen2.5-72B-Instruct",
    "meta-llama/Llama-3.3-70B-Instruct",
    "mistralai/Mistral-Small-24B-Instruct-2501",
]
HF_IMAGE_MODEL = "black-forest-labs/FLUX.1-schnell"

# Familias botánicas rotativas para garantizar variedad infinita sin repeticiones
CATEGORIAS_BOTANICAS = [
    "orquídeas exóticas o epífitas raras",
    "flores silvestres nocturnas o crepusculares",
    "flora andina y de alta montaña sudamericana",
    "flores bulbosas clásicas de jardín antiguo",
    "especies trepadoras aromáticas o enredaderas",
    "flores medicinales y de herbolario histórico",
    "flora asiática ornamental delicada",
]


def cargar_historial():
    with open(HISTORIAL_PATH, "r", encoding="utf-8") as f:
        return json.load(f)


def guardar_historial(data):
    with open(HISTORIAL_PATH, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)


def quitar_fondo_blanco(img: Image.Image, umbral: int = 242) -> Image.Image:
    """Convierte el fondo blanco puro en transparencia limpia para que la flor flote sobre la carta."""
    img = img.convert("RGBA")
    datos = img.getdata()
    nuevos_pixeles = []
    for r, g, b, a in datos:
        if r >= umbral and g >= umbral and b >= umbral:
            nuevos_pixeles.append((255, 255, 255, 0))
        elif r >= umbral - 15 and g >= umbral - 15 and b >= umbral - 15:
            alpha = int(255 * (1 - (min(r, g, b) - (umbral - 15)) / 15))
            nuevos_pixeles.append((r, g, b, max(0, min(255, alpha))))
        else:
            nuevos_pixeles.append((r, g, b, a))
    img.putdata(nuevos_pixeles)
    return img


def generar_imagen_flor(nombre_flor: str, nombre_cientifico: str, ruta_salida: str):
    """Genera 1 ilustración botánica en formato .webp con fondo transparente usando Hugging Face."""
    if not HF_TOKEN:
        raise RuntimeError("Falta la variable de entorno HF_TOKEN.")

    prompt = (
        f"Single botanical watercolor and fine vintage ink illustration of a blooming {nombre_flor} "
        f"({nombre_cientifico}) flower stem with delicate leaves, subtle amethyst and soft lavender mystical glow, "
        f"dark academia herbarium specimen art style, centered composition, isolated on a pure solid white background, "
        f"no frame, no text, no shadow outside the flower, 1:1 square aspect ratio."
    )

    url = "https://" + f"router.huggingface.co/hf-inference/models/{HF_IMAGE_MODEL}"
    headers = {
        "Authorization": f"Bearer {HF_TOKEN}",
        "Content-Type": "application/json",
    }
    payload = {"inputs": prompt}

    for intento in range(1, 4):
        resp = requests.post(url, headers=headers, json=payload, timeout=90)
        if resp.status_code in (429, 502, 503, 504) and intento < 3:
            print(f"[AVISO] Generador de imagen ocupado ({resp.status_code}). Reintentando en 10s...")
            time.sleep(10)
            continue
        resp.raise_for_status()
        break

    imagen = Image.open(io.BytesIO(resp.content))
    imagen = imagen.resize((768, 768), Image.Resampling.LANCZOS)
    imagen_sin_fondo = quitar_fondo_blanco(imagen)

    os.makedirs(os.path.dirname(ruta_salida), exist_ok=True)
    imagen_sin_fondo.save(ruta_salida, format="WEBP", quality=88)
    print(f"[OK] Imagen guardada: {ruta_salida}")


def generar_texto_carta(cartas_previas: list[dict], nuevo_dia: int, es_hito: bool) -> dict:
    """Genera la especie botánica y la carta usando modelos de lenguaje en Hugging Face."""
    if not HF_TOKEN:
        raise RuntimeError("Falta la variable de entorno HF_TOKEN.")

    nombres_prohibidos = {c["flor"]["nombre"].strip().lower() for c in cartas_previas}
    cientificos_prohibidos = {c["flor"]["nombreCientifico"].strip().lower() for c in cartas_previas}
    flores_existentes = [
        f"{c['flor']['nombre']} ({c['flor']['nombreCientifico']})" for c in cartas_previas
    ]

    lista_evitar = ", ".join(flores_existentes) if flores_existentes else "ninguna"
    categoria_hoy = CATEGORIAS_BOTANICAS[nuevo_dia % len(CATEGORIAS_BOTANICAS)]

    instruccion_hito = (
        "HOY ES UN DÍA LEGENDARIO (HITO ESPECIAL): Elige una flor mítica, simbólica o extraordinaria "
        "(como Asfódelo, Prímula nocturna, Katniss/Saeta de agua, Edelweiss o Diente de León dorado) "
        "con un mensaje aún más profundo."
        if es_hito
        else f"Hoy enfócate preferiblemente en la familia de: {categoria_hoy}."
    )

    url_chat = "https://" + "router.huggingface.co/v1/chat/completions"
    headers = {
        "Authorization": f"Bearer {HF_TOKEN}",
        "Content-Type": "application/json",
    }

    for intento in range(1, 4):
        prompt = f"""
Eres el guardián poético de "El Invernadero Amatista", un herbarium mágico digital creado como regalo romántico diario.
Hoy corresponde crear la carta del Día {nuevo_dia}.
{instruccion_hito}

REGLAS ESTRICTAS E INQUEBRANTABLES:
1. PROHIBIDO REPETIR ESPECIES: Elige una especie botánica real que NO esté en esta lista (ni por nombre común ni por nombre científico ni sinónimos): [{lista_evitar}].
2. POSDATA OBLIGATORIA: El campo "notaSecreta" NUNCA puede estar vacío. Debe ser siempre una frase íntima, tierna y breve (8 a 15 palabras) que empiece exactamente con "P.D. ".
3. Devuelve ÚNICAMENTE un objeto JSON válido (sin bloques markdown ```json ni texto antes o después) con esta estructura exacta:
{{
  "nombre": "Nombre común en español de la flor",
  "nombreCientifico": "Nombre científico exacto en latín (Género especie)",
  "significado": "Frase corta (6 a 10 palabras) con su simbolismo botánico y afectivo",
  "colorAcento": "#C084FC",
  "dedicatoria": "Un párrafo literario, cálido y delicado de 45 a 65 palabras conectando la naturaleza de esa flor con la luz, dulzura y singularidad de ella.",
  "notaSecreta": "P.D. Una confidencia o detalle cálido breve pensado solo para ella hoy."
}}
4. Para "colorAcento", elige un tono hexadecimal armonioso entre amatista, lavanda, violeta suave o rosa malva (#C084FC, #A855F7, #D8B4FE, #E879F9, #F0ABFC).
5. Mantén un tono íntimo, sereno, elegante y natural en español impecable, sin cursilerías exageradas.
"""

        texto_crudo = None
        for modelo in HF_TEXT_MODELS:
            print(f"[INFO] Generando carta con {modelo}...")
            payload = {
                "model": modelo,
                "messages": [{"role": "user", "content": prompt}],
                "temperature": 0.85,
                "max_tokens": 500,
            }
            resp = requests.post(url_chat, headers=headers, json=payload, timeout=60)
            if resp.status_code in (400, 404, 429, 500, 502, 503, 504):
                print(f"[AVISO] {modelo} no disponible ({resp.status_code}). Probando respaldo...")
                time.sleep(2)
                continue
            resp.raise_for_status()
            data = resp.json()
            texto_crudo = data["choices"][0]["message"]["content"].strip()
            break

        if not texto_crudo:
            raise RuntimeError("No se pudo conectar con los modelos de texto en Hugging Face.")

        # Extraer el bloque JSON aunque el modelo añada texto extra alrededor
        coincidencia = re.search(r"\{[\s\S]*\}", texto_crudo)
        if not coincidencia:
            print(f"[AVISO] Respuesta sin JSON válido en intento {intento}. Reintentando...")
            continue

        resultado = json.loads(coincidencia.group(0))

        nombre_nuevo = resultado.get("nombre", "").strip().lower()
        cientifico_nuevo = resultado.get("nombreCientifico", "").strip().lower()

        if nombre_nuevo and nombre_nuevo not in nombres_prohibidos and cientifico_nuevo not in cientificos_prohibidos:
            posdata = resultado.get("notaSecreta", "").strip()
            if not posdata:
                posdata = "P.D. Incluso entre mil flores, mis ojos siempre te buscarían a ti."
            elif not posdata.startswith("P.D."):
                posdata = f"P.D. {posdata}"
            resultado["notaSecreta"] = posdata
            return resultado

        print(f"[AVISO] Especie repetida detectada en intento {intento} ({nombre_nuevo}). Reintentando...")
        lista_evitar += f", {resultado.get('nombre')} ({resultado.get('nombreCientifico')})"

    raise RuntimeError("No se pudo obtener una especie botánica nueva tras 3 intentos.")


def main():
    historial = cargar_historial()
    cartas = historial.get("cartas", [])

    # 0. Si faltan imágenes de días previos, las completa una sola vez
    for carta in cartas:
        ruta_img = carta["flor"]["imagen"]
        if not os.path.exists(ruta_img):
            print(f"[INFO] Generando ilustración pendiente para {carta['id']}...")
            generar_imagen_flor(
                carta["flor"]["nombre"],
                carta["flor"]["nombreCientifico"],
                ruta_img,
            )

    # 1. CANDADO ESTRICTO DE 1 CARTA POR DÍA
    fechas_existentes = {c["fecha"] for c in cartas}
    if HOY_STR in fechas_existentes:
        print(f"[CANDADO ACTIVO] Ya existe una carta para hoy ({HOY_STR}). No se genera nada nuevo.")
        return

    # 2. Calcular número de día e ID correlativo
    nuevo_dia = max((c["dia"] for c in cartas), default=0) + 1
    nuevo_id = f"flor-{nuevo_dia:03d}"
    ruta_imagen = f"{FLORES_DIR}/{nuevo_id}.webp"
    es_hito = (nuevo_dia % 7 == 0) or (nuevo_dia == 1)

    print(f"[INFO] Generando Día {nuevo_dia} ({HOY_STR}) -> {nuevo_id}...")

    contenido = generar_texto_carta(cartas, nuevo_dia, es_hito)
    generar_imagen_flor(contenido["nombre"], contenido["nombreCientifico"], ruta_imagen)

    nueva_carta = {
        "id": nuevo_id,
        "dia": nuevo_dia,
        "fecha": HOY_STR,
        "tipo": "sello_dorado" if es_hito else "normal",
        "selloEmblema": "sinsajo" if es_hito else "pluma",
        "flor": {
            "nombre": contenido["nombre"],
            "nombreCientifico": contenido["nombreCientifico"],
            "significado": contenido["significado"],
            "imagen": ruta_imagen,
            "colorAcento": contenido.get("colorAcento", "#C084FC"),
        },
        "carta": {
            "dedicatoria": contenido["dedicatoria"],
            "notaSecreta": contenido["notaSecreta"],
            "audioVoz": "",
        },
        "estado": {
            "abierta": False,
            "favorita": False,
        },
    }

    cartas.append(nueva_carta)
    historial["config"]["ultimoDia"] = nuevo_dia
    historial["cartas"] = cartas

    guardar_historial(historial)
    print(f"[ÉXITO] Día {nuevo_dia} ({contenido['nombre']}) añadido al Invernadero Amatista.")


if __name__ == "__main__":
    main()
