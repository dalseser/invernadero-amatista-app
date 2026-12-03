import io
import json
import os
import re
from datetime import datetime
from zoneinfo import ZoneInfo

import requests
from PIL import Image

# --- CONFIGURACIÓN Y CANDADO DE ZONA HORARIA (LIMA, PERÚ) ---
TZ_PERU = ZoneInfo("America/Lima")
HOY_STR = datetime.now(TZ_PERU).strftime("%Y-%m-%d")

HISTORIAL_PATH = "data/historial.json"
FLORES_DIR = "assets/flores"

GEMINI_API_KEY = os.environ.get("GEMINI_API_KEY", "").strip()
HF_TOKEN = os.environ.get("HF_TOKEN", "").strip()

# Modelo gratuito rápido y estable de imágenes en Hugging Face
HF_IMAGE_MODEL = "black-forest-labs/FLUX.1-schnell"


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
            # Suavizado de bordes para evitar halo blanco
            alpha = int(255 * (1 - (min(r, g, b) - (umbral - 15)) / 15))
            nuevos_pixeles.append((r, g, b, max(0, min(255, alpha))))
        else:
            nuevos_pixeles.append((r, g, b, a))
    img.putdata(nuevos_pixeles)
    return img


def generar_imagen_flor(nombre_flor: str, nombre_cientifico: str, ruta_salida: str):
    """Genera 1 ilustración botánica en formato .webp con fondo transparente."""
    if not HF_TOKEN:
        raise RuntimeError("Falta la variable de entorno HF_TOKEN.")

    prompt = (
        f"Single botanical watercolor and fine vintage ink illustration of a blooming {nombre_flor} "
        f"({nombre_cientifico}) flower stem with delicate leaves, subtle amethyst and soft lavender mystical glow, "
        f"dark academia herbarium specimen art style, centered composition, isolated on a pure solid white background, "
        f"no frame, no text, no shadow outside the flower, 1:1 square aspect ratio."
    )

    url = f"https://router.huggingface.co/hf-inference/models/{HF_IMAGE_MODEL}"
    headers = {
        "Authorization": f"Bearer {HF_TOKEN}",
        "Content-Type": "application/json",
    }
    payload = {"inputs": prompt}

    resp = requests.post(url, headers=headers, json=payload, timeout=90)
    resp.raise_for_status()

    imagen = Image.open(io.BytesIO(resp.content))
    imagen = imagen.resize((768, 768), Image.Resampling.LANCZOS)
    imagen_sin_fondo = quitar_fondo_blanco(imagen)

    os.makedirs(os.path.dirname(ruta_salida), exist_ok=True)
    imagen_sin_fondo.save(ruta_salida, format="WEBP", quality=88)
    print(f"[OK] Imagen guardada: {ruta_salida}")


def generar_texto_carta(flores_existentes: list[str], nuevo_dia: int) -> dict:
    """Pide a Gemini una especie botánica nueva y su dedicatoria en JSON estricto."""
    if not GEMINI_API_KEY:
        raise RuntimeError("Falta la variable de entorno GEMINI_API_KEY.")

    lista_evitar = ", ".join(flores_existentes) if flores_existentes else "ninguna"

    prompt = f"""
Eres el guardián poético de "El Invernadero Amatista", un herbarium mágico digital creado como regalo romántico diario.
Hoy corresponde crear la carta del Día {nuevo_dia}.

REGLAS ESTRICTAS:
1. Elige una flor real y poética que NO esté en esta lista: [{lista_evitar}].
2. Devuelve ÚNICAMENTE un objeto JSON válido (sin bloques markdown ```json ni texto adicional) con esta estructura exacta:
{{
  "nombre": "Nombre común en español de la flor",
  "nombreCientifico": "Nombre científico en latín",
  "significado": "Frase corta (6 a 10 palabras) con su simbolismo botánico y afectivo",
  "colorAcento": "#C084FC",
  "dedicatoria": "Un párrafo literario, cálido y delicado de 45 a 65 palabras conectando la naturaleza de esa flor con la luz, dulzura y singularidad de ella.",
  "notaSecreta": "Una posdata breve (máximo 14 palabras) que empiece con 'P.D. ' (puede ir vacía '' en algunos días para mantener sorpresa)."
}}
3. Para "colorAcento", elige un tono hexadecimal armonioso entre amatista, lavanda, violeta suave o rosa malva (#C084FC, #A855F7, #D8B4FE, #E879F9, #F0ABFC).
4. Mantén un tono íntimo, sereno, elegante y natural, sin cursilerías exageradas.
"""

    url = f"[https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=](https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=){GEMINI_API_KEY}"
    payload = {
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {"temperature": 0.85},
    }

    resp = requests.post(url, json=payload, timeout=45)
    resp.raise_for_status()
    data = resp.json()

    texto_crudo = data["candidates"][0]["content"]["parts"][0]["text"].strip()
    texto_limpio = re.sub(r"^```(?:json)?\s*|\s*```$", "", texto_crudo).strip()
    return json.loads(texto_limpio)


def main():
    historial = cargar_historial()
    cartas = historial.get("cartas", [])

    # 0. Si faltan imágenes de los primeros días (ej. flor-001..003), las completa una sola vez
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
    flores_usadas = [c["flor"]["nombre"] for c in cartas]

    print(f"[INFO] Generando Día {nuevo_dia} ({HOY_STR}) -> {nuevo_id}...")

    contenido = generar_texto_carta(flores_usadas, nuevo_dia)
    generar_imagen_flor(contenido["nombre"], contenido["nombreCientifico"], ruta_imagen)

    nueva_carta = {
        "id": nuevo_id,
        "dia": nuevo_dia,
        "fecha": HOY_STR,
        "tipo": "normal",
        "selloEmblema": "pluma",
        "flor": {
            "nombre": contenido["nombre"],
            "nombreCientifico": contenido["nombreCientifico"],
            "significado": contenido["significado"],
            "imagen": ruta_imagen,
            "colorAcento": contenido.get("colorAcento", "#C084FC"),
        },
        "carta": {
            "dedicatoria": contenido["dedicatoria"],
            "notaSecreta": contenido.get("notaSecreta", ""),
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
