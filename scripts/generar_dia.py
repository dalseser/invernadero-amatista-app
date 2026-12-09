import base64
import difflib
import io
import json
import os
import random
import re
import time
import unicodedata
import urllib.parse
from collections import deque
from datetime import datetime
from zoneinfo import ZoneInfo

import requests
from PIL import Image

# =============================================================================
# CONFIGURACIÓN Y CANDADO DE ZONA HORARIA (LIMA, PERÚ)
# =============================================================================
TZ_PERU = ZoneInfo("America/Lima")
HOY_STR = datetime.now(TZ_PERU).strftime("%Y-%m-%d")

HISTORIAL_PATH = "data/historial.json"
FLORES_DIR = "assets/flores"
CANCIONES_DIR = "assets/audio/canciones"

GEMINI_API_KEY = os.environ.get("GEMINI_API_KEY", "").strip()
CF_ACCOUNT_ID = os.environ.get("CF_ACCOUNT_ID", "").strip()
CF_API_TOKEN = os.environ.get("CF_API_TOKEN", "").strip()
HF_TOKEN = os.environ.get("HF_TOKEN", "").strip()

# Modelos en cascada de Cloudflare Workers AI (gratis: 10,000 neurons/día)
CF_IMAGE_MODELS = [
    "@cf/black-forest-labs/flux-1-schnell",
    "@cf/bytedance/stable-diffusion-xl-lightning",
]

# Modelos de respaldo opcionales en Hugging Face (solo si HF_TOKEN tiene créditos)
HF_IMAGE_MODELS = [
    "black-forest-labs/FLUX.1-schnell",
    "stabilityai/stable-diffusion-xl-base-1.0",
]

# Cabecera estándar para evitar bloqueos 403/503 en proveedores públicos
USER_AGENT_HEADER = {
    "User-Agent": (
        "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 "
        "(KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"
    )
}

# =============================================================================
# CONFIGURACIÓN DE RED, REINTENTOS Y UNICIDAD
# =============================================================================
API_TIMEOUT = (15, 120)
MAX_REINTENTOS_HTTP = 3
PAUSA_BASE_SEGUNDOS = 5
CODIGOS_TEMPORALES = {429, 500, 502, 503, 504}
MAX_INTENTOS_UNICIDAD = 6

STOPWORDS_ES = {
    "de", "la", "que", "el", "en", "y", "a", "los", "del", "se", "las", "por",
    "un", "para", "con", "no", "una", "su", "al", "lo", "como", "mas", "pero",
    "sus", "le", "ya", "o", "este", "si", "porque", "esta", "entre", "cuando",
    "muy", "sin", "sobre", "tambien", "me", "hasta", "hay", "donde", "quien",
    "desde", "todo", "nos", "durante", "todos", "uno", "les", "ni", "contra",
    "otros", "ese", "eso", "ante", "ellos", "e", "esto", "mi", "mis", "tu",
    "tus", "ti", "es", "son", "ser", "fue", "pd",
}

CATEGORIAS_BOTANICAS = [
    "orquídeas exóticas o epífitas raras",
    "flores silvestres nocturnas o crepusculares",
    "flora andina y de alta montaña sudamericana",
    "flores bulbosas clásicas de jardín antiguo",
    "especies trepadoras aromáticas o enredaderas",
    "flores medicinales y de herbolario histórico",
    "flora asiática ornamental delicada",
]


def es_carta_bienvenida(carta: dict) -> bool:
    """Identifica la Carta #0 especial de bienvenida para protegerla siempre."""
    return (
        carta.get("esBienvenida") is True
        or carta.get("tipo") == "bienvenida"
        or carta.get("id") == "carta-000"
        or carta.get("dia") == 0
    )


def cargar_historial() -> dict:
    """Lee todo el historial existente en data/historial.json."""
    with open(HISTORIAL_PATH, "r", encoding="utf-8") as f:
        data = json.load(f)
    if "config" not in data or not isinstance(data["config"], dict):
        data["config"] = {
            "ultimoDia": 0,
            "fechaInicio": HOY_STR,
            "nombreInvernadero": "El Invernadero Amatista",
        }
    if "cartas" not in data or not isinstance(data["cartas"], list):
        data["cartas"] = []
    return data


def guardar_historial(data: dict) -> None:
    """Guarda el historial en data/historial.json asegurando directorio y UTF-8."""
    os.makedirs(os.path.dirname(HISTORIAL_PATH), exist_ok=True)
    with open(HISTORIAL_PATH, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)


def seleccionar_musica_flor(cartas_flores: list[dict]) -> str:
    """
    Asigna una melodía distinta de assets/audio/canciones/ si la carpeta contiene archivos,
    rotando sin repetir hasta completar todo el catálogo disponible.
    """
    if not os.path.isdir(CANCIONES_DIR):
        return ""

    extensiones = (".mp3", ".ogg", ".m4a", ".wav")
    archivos = sorted(
        f for f in os.listdir(CANCIONES_DIR)
        if f.lower().endswith(extensiones) and not f.startswith(".")
    )
    if not archivos:
        return ""

    rutas = [f"{CANCIONES_DIR}/{nombre}" for nombre in archivos]
    usadas = [
        c.get("carta", {}).get("musica", "").strip()
        for c in cartas_flores
        if c.get("carta", {}).get("musica", "").strip() in rutas
    ]

    conteo = {ruta: usadas.count(ruta) for ruta in rutas}
    min_uso = min(conteo.values())
    disponibles = [ruta for ruta in rutas if conteo[ruta] == min_uso]

    ultima = usadas[-1] if usadas else ""
    if len(disponibles) > 1 and ultima in disponibles:
        disponibles.remove(ultima)

    return disponibles[0]


# =============================================================================
# 1. PETICIONES HTTP CON TIMEOUT (15, 120) Y REINTENTOS PROGRESIVOS
# =============================================================================

def hacer_peticion_con_reintentos(
    metodo: str,
    url: str,
    *,
    max_reintentos: int = MAX_REINTENTOS_HTTP,
    timeout: tuple[int, int] = API_TIMEOUT,
    pausa_base: int = PAUSA_BASE_SEGUNDOS,
    descripcion: str = "API",
    **kwargs,
) -> requests.Response:
    """
    Envuelve cualquier llamada HTTP con reintentos progresivos ante errores
    temporales (429/5xx) y timeouts de red.
    """
    ultimo_error = None
    ultima_respuesta = None

    for intento in range(1, max_reintentos + 1):
        try:
            resp = requests.request(metodo, url, timeout=timeout, **kwargs)
            ultima_respuesta = resp

            if resp.status_code in CODIGOS_TEMPORALES:
                print(
                    f"[AVISO] {descripcion} respondió HTTP {resp.status_code} "
                    f"(intento {intento}/{max_reintentos})."
                )
                if intento < max_reintentos:
                    pausa = pausa_base * (2 ** (intento - 1))
                    print(f"[INFO] Pausa progresiva de {pausa}s antes de reintentar {descripcion}...")
                    time.sleep(pausa)
                    continue
                return resp

            return resp

        except (
            requests.exceptions.ReadTimeout,
            requests.exceptions.ConnectTimeout,
            requests.exceptions.ConnectionError,
            requests.exceptions.Timeout,
        ) as exc:
            ultimo_error = exc
            print(
                f"[AVISO] Timeout/conexión en {descripcion} "
                f"(intento {intento}/{max_reintentos}): {exc}"
            )
            if intento < max_reintentos:
                pausa = pausa_base * (2 ** (intento - 1))
                print(f"[INFO] Pausa progresiva de {pausa}s antes de reintentar {descripcion}...")
                time.sleep(pausa)

    if ultima_respuesta is not None:
        return ultima_respuesta
    raise RuntimeError(
        f"Fallo definitivo en {descripcion} tras {max_reintentos} intentos: {ultimo_error}"
    ) from ultimo_error


# =============================================================================
# 2. UTILIDADES DE UNICIDAD ABSOLUTA (CERO REPETICIONES NI PARECIDOS)
# =============================================================================

def normalizar_texto(texto: str) -> str:
    """Elimina acentos, puntuación, mayúsculas y espacios redundantes."""
    sin_tildes = "".join(
        ch for ch in unicodedata.normalize("NFD", texto.lower())
        if unicodedata.category(ch) != "Mn"
    )
    solo_alfanum = re.sub(r"[^a-z0-9\s]", " ", sin_tildes)
    return re.sub(r"\s+", " ", solo_alfanum).strip()


def extraer_palabras_clave(texto: str) -> set[str]:
    """Extrae palabras significativas excluyendo stopwords."""
    tokens = normalizar_texto(texto).split()
    return {t for t in tokens if len(t) > 2 and t not in STOPWORDS_ES}


def calcular_similitud(texto_a: str, texto_b: str) -> float:
    """Combina similitud de secuencia y solapamiento léxico (Jaccard)."""
    norm_a = normalizar_texto(texto_a)
    norm_b = normalizar_texto(texto_b)
    if not norm_a or not norm_b:
        return 0.0
    if norm_a == norm_b:
        return 1.0

    ratio_seq = difflib.SequenceMatcher(None, norm_a, norm_b).ratio()
    claves_a = extraer_palabras_clave(texto_a)
    claves_b = extraer_palabras_clave(texto_b)
    jaccard = (
        len(claves_a & claves_b) / len(claves_a | claves_b)
        if (claves_a and claves_b)
        else 0.0
    )
    return max(ratio_seq, jaccard)


def extraer_registros_prohibidos(cartas_existentes: list[dict]) -> dict:
    """Recopila todas las flores y textos ya usados en data/historial.json."""
    flores, significados, descripciones, mensajes_secretos = [], [], [], []

    for c in cartas_existentes:
        flor = c.get("flor", {})
        carta = c.get("carta", {})

        nombre = flor.get("nombre", "").strip()
        cientifico = flor.get("nombreCientifico", "").strip()
        significado = flor.get("significado", "").strip()
        descripcion = (
            carta.get("descripcionFloral", "").strip()
            or carta.get("dedicatoria", "").strip()
        )
        mensaje_secreto = (
            carta.get("mensajeSecreto", "").strip()
            or carta.get("notaSecreta", "").strip()
        )

        if nombre or cientifico:
            flores.append(f"{nombre} ({cientifico})")
        if significado:
            significados.append(significado)
        if descripcion:
            descripciones.append(descripcion)
        if mensaje_secreto:
            mensajes_secretos.append(mensaje_secreto)

    return {
        "flores": flores,
        "significados": significados,
        "descripciones": descripciones,
        "mensajes_secretos": mensajes_secretos,
    }


def validar_unicidad_absoluta(candidato: dict, cartas_existentes: list[dict]) -> tuple[bool, str]:
    """Comprueba en Python que ni la flor ni sus textos se repitan o parezcan."""
    cand_nombre = normalizar_texto(candidato["nombre"])
    cand_cientifico = normalizar_texto(candidato["nombreCientifico"])
    cand_genero = cand_cientifico.split()[0] if cand_cientifico else ""

    for previa in cartas_existentes:
        flor_prev = previa.get("flor", {})
        carta_prev = previa.get("carta", {})
        prev_id = previa.get("id", "desconocida")

        prev_nombre = normalizar_texto(flor_prev.get("nombre", ""))
        prev_cientifico = normalizar_texto(flor_prev.get("nombreCientifico", ""))
        prev_genero = prev_cientifico.split()[0] if prev_cientifico else ""

        if cand_nombre == prev_nombre:
            return False, f"Nombre común repetido con {prev_id} ('{flor_prev.get('nombre')}')."
        if prev_nombre and (cand_nombre in prev_nombre or prev_nombre in cand_nombre):
            return False, f"Nombre común demasiado cercano a {prev_id} ('{flor_prev.get('nombre')}')."
        if difflib.SequenceMatcher(None, cand_nombre, prev_nombre).ratio() >= 0.78:
            return False, f"Nombre común parecido a {prev_id} ('{flor_prev.get('nombre')}')."

        if cand_cientifico == prev_cientifico:
            return False, f"Nombre científico repetido con {prev_id} ('{flor_prev.get('nombreCientifico')}')."
        if difflib.SequenceMatcher(None, cand_cientifico, prev_cientifico).ratio() >= 0.80:
            return False, f"Nombre científico parecido a {prev_id} ('{flor_prev.get('nombreCientifico')}')."
        if cand_genero and cand_genero == prev_genero:
            return False, f"Mismo género botánico ('{cand_genero}') que {prev_id}."

        sim_sig = calcular_similitud(candidato["significado"], flor_prev.get("significado", ""))
        if sim_sig >= 0.62:
            return False, f"Significado floral parecido al de {prev_id} ({sim_sig:.2f})."

        prev_desc = carta_prev.get("descripcionFloral") or carta_prev.get("dedicatoria", "")
        sim_desc = calcular_similitud(candidato["descripcionFloral"], prev_desc)
        if sim_desc >= 0.58:
            return False, f"Descripción floral parecida a {prev_id} ({sim_desc:.2f})."

        prev_secreto = carta_prev.get("mensajeSecreto") or carta_prev.get("notaSecreta", "")
        sim_secreto = calcular_similitud(candidato["mensajeSecreto"], prev_secreto)
        if sim_secreto >= 0.60:
            return False, f"Mensaje secreto parecido a {prev_id} ({sim_secreto:.2f})."

    return True, ""


# =============================================================================
# 3. GENERACIÓN DE IMAGEN EN CASCADA MULTI-PROVEEDOR + FONDO TRANSPARENTE PNG
# =============================================================================

def _validar_imagen_bytes(raw: bytes) -> Image.Image | None:
    """Verifica que los bytes recibidos sean realmente una imagen válida y utilizable."""
    if not raw or len(raw) < 1024:
        return None
    try:
        img = Image.open(io.BytesIO(raw))
        img.load()
        if img.width < 128 or img.height < 128:
            return None
        return img.convert("RGBA")
    except Exception:
        return None


def _limpiar_halos_alpha(img: Image.Image, umbral_ruido: int = 12) -> Image.Image:
    """Elimina píxeles residuales casi invisibles para superponer flores limpias en el ramo."""
    img = img.convert("RGBA")
    datos = img.getdata()
    limpios = [
        (0, 0, 0, 0) if a < umbral_ruido else (r, g, b, a)
        for r, g, b, a in datos
    ]
    img.putdata(limpios)
    return img


def _quitar_fondo_por_bordes(
    img: Image.Image,
    tolerancia: int = 48,
    suavizado: int = 24,
) -> Image.Image:
    """Respaldo algorítmico por flood-fill (BFS) desde los bordes sin perforar pétalos."""
    img = img.convert("RGBA")
    ancho, alto = img.size
    pixeles = img.load()

    muestras = [
        pixeles[0, 0][:3],
        pixeles[ancho - 1, 0][:3],
        pixeles[0, alto - 1][:3],
        pixeles[ancho - 1, alto - 1][:3],
        pixeles[ancho // 2, 0][:3],
        pixeles[ancho // 2, alto - 1][:3],
        pixeles[0, alto // 2][:3],
        pixeles[ancho - 1, alto // 2][:3],
    ]
    bg_r = sorted(m[0] for m in muestras)[len(muestras) // 2]
    bg_g = sorted(m[1] for m in muestras)[len(muestras) // 2]
    bg_b = sorted(m[2] for m in muestras)[len(muestras) // 2]

    def distancia_fondo(r: int, g: int, b: int) -> float:
        return ((r - bg_r) ** 2 + (g - bg_g) ** 2 + (b - bg_b) ** 2) ** 0.5

    visitados = [[False] * ancho for _ in range(alto)]
    cola: deque[tuple[int, int]] = deque()

    for x in range(ancho):
        cola.append((x, 0))
        cola.append((x, alto - 1))
    for y in range(alto):
        cola.append((0, y))
        cola.append((ancho - 1, y))

    while cola:
        x, y = cola.popleft()
        if visitados[y][x]:
            continue
        visitados[y][x] = True

        r, g, b, a = pixeles[x, y]
        dist = distancia_fondo(r, g, b)

        if dist <= tolerancia:
            pixeles[x, y] = (0, 0, 0, 0)
            for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                if 0 <= nx < ancho and 0 <= ny < alto and not visitados[ny][nx]:
                    cola.append((nx, ny))
        elif dist <= tolerancia + suavizado:
            factor = (dist - tolerancia) / suavizado
            nuevo_alpha = int(a * max(0.0, min(1.0, factor)))
            pixeles[x, y] = (r, g, b, nuevo_alpha)

    return _limpiar_halos_alpha(img)


def eliminar_fondo_real(img: Image.Image) -> Image.Image:
    """Elimina cualquier fondo sólido y devuelve RGBA con transparencia real."""
    img_rgba = img.convert("RGBA")
    try:
        from rembg import remove as rembg_remove

        resultado = rembg_remove(img_rgba)
        if isinstance(resultado, bytes):
            resultado = Image.open(io.BytesIO(resultado))
        resultado = _limpiar_halos_alpha(resultado.convert("RGBA"))
        print("[OK] Fondo eliminado con rembg (transparencia real).")
        return resultado
    except Exception as exc:
        print(f"[AVISO] rembg falló o no disponible ({exc}). Usando recorte por bordes...")
        return _quitar_fondo_por_bordes(img_rgba)


def _intentar_imagen_cloudflare(prompt: str) -> Image.Image | None:
    """Capa 1: Cloudflare Workers AI (gratis y muy estable si hay CF_ACCOUNT_ID y CF_API_TOKEN)."""
    if not (CF_ACCOUNT_ID and CF_API_TOKEN):
        return None

    headers_cf = {
        "Authorization": f"Bearer {CF_API_TOKEN}",
        "Content-Type": "application/json",
    }

    for modelo_cf in CF_IMAGE_MODELS:
        url_cf = f"https://api.cloudflare.com/client/v4/accounts/{CF_ACCOUNT_ID}/ai/run/{modelo_cf}"
        payload = {"prompt": prompt, "steps": 6} if "flux" in modelo_cf else {"prompt": prompt}
        try:
            resp = hacer_peticion_con_reintentos(
                "POST",
                url_cf,
                headers=headers_cf,
                json=payload,
                descripcion=f"Cloudflare ({modelo_cf})",
            )
            if resp.status_code != 200 or not resp.content:
                print(f"[AVISO] Cloudflare {modelo_cf} respondió HTTP {resp.status_code}.")
                continue

            content_type = resp.headers.get("Content-Type", "").lower()
            raw_bytes = None
            if "application/json" in content_type:
                img_b64 = resp.json().get("result", {}).get("image", "")
                if img_b64:
                    raw_bytes = base64.b64decode(img_b64)
            elif content_type.startswith("image/"):
                raw_bytes = resp.content

            img = _validar_imagen_bytes(raw_bytes or b"")
            if img is not None:
                print(f"[OK] Imagen generada con Cloudflare Workers AI ({modelo_cf}).")
                return img
        except Exception as exc:
            print(f"[AVISO] Error en Cloudflare {modelo_cf}: {exc}")

    return None


def _intentar_imagen_gemini(prompt: str) -> Image.Image | None:
    """
    Capa 2: Generación nativa de imágenes con Gemini usando la misma GEMINI_API_KEY
    que ya tienes configurada en GitHub Secrets.
    """
    if not GEMINI_API_KEY:
        return None

    base_api = "https://generativelanguage.googleapis.com/v1beta"
    modelos_img = []

    try:
        resp_list = hacer_peticion_con_reintentos(
            "GET",
            f"{base_api}/models?key={GEMINI_API_KEY}",
            max_reintentos=2,
            descripcion="Lista modelos imagen Gemini",
        )
        if resp_list.status_code == 200:
            for m in resp_list.json().get("models", []):
                nombre = m.get("name", "")
                metodos = m.get("supportedGenerationMethods", [])
                n_low = nombre.lower()
                if "gemini" in n_low and "image" in n_low and "generateContent" in metodos:
                    modelos_img.append(nombre)
    except Exception as exc:
        print(f"[AVISO] No se pudo listar modelos de imagen Gemini: {exc}")

    # Modelos conocidos de respaldo por si el listado no los incluye
    for fallback_m in (
        "models/gemini-2.5-flash-image",
        "models/gemini-2.0-flash-exp-image-generation",
    ):
        if fallback_m not in modelos_img:
            modelos_img.append(fallback_m)

    payload = {
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {"responseModalities": ["TEXT", "IMAGE"]},
    }

    for modelo in modelos_img:
        url = f"{base_api}/{modelo}:generateContent?key={GEMINI_API_KEY}"
        try:
            resp = hacer_peticion_con_reintentos(
                "POST",
                url,
                max_reintentos=2,
                json=payload,
                descripcion=f"Gemini Imagen ({modelo})",
            )
            if resp.status_code != 200:
                print(f"[AVISO] Gemini Imagen {modelo} respondió HTTP {resp.status_code}.")
                continue

            candidates = resp.json().get("candidates", [])
            for cand in candidates:
                parts = cand.get("content", {}).get("parts", [])
                for part in parts:
                    inline = part.get("inlineData") or part.get("inline_data")
                    if inline and inline.get("data"):
                        raw = base64.b64decode(inline["data"])
                        img = _validar_imagen_bytes(raw)
                        if img is not None:
                            print(f"[OK] Imagen generada con Gemini ({modelo}).")
                            return img
        except Exception as exc:
            print(f"[AVISO] Error en Gemini Imagen {modelo}: {exc}")

    return None


def _intentar_imagen_pollinations(prompt: str) -> Image.Image | None:
    """Capa 3: Pollinations gratuito (prueba flux y turbo con User-Agent real)."""
    prompt_codificado = urllib.parse.quote(prompt)
    semilla = int(datetime.now(TZ_PERU).strftime("%Y%m%d")) + random.randint(1, 999)

    for modelo_poll in ("flux", "turbo"):
        url_free = (
            f"https://image.pollinations.ai/prompt/{prompt_codificado}"
            f"?width=768&height=768&model={modelo_poll}&seed={semilla}&nologo=true"
        )
        try:
            resp = hacer_peticion_con_reintentos(
                "GET",
                url_free,
                headers=USER_AGENT_HEADER,
                descripcion=f"Pollinations ({modelo_poll})",
            )
            if resp.status_code == 200:
                img = _validar_imagen_bytes(resp.content)
                if img is not None:
                    print(f"[OK] Imagen generada con Pollinations ({modelo_poll}).")
                    return img
            else:
                print(f"[AVISO] Pollinations {modelo_poll} respondió HTTP {resp.status_code}.")
        except Exception as exc:
            print(f"[AVISO] Error en Pollinations {modelo_poll}: {exc}")

    return None


def _intentar_imagen_huggingface(prompt: str) -> Image.Image | None:
    """Capa 4: Hugging Face Router (solo si el usuario tiene HF_TOKEN con saldo activo)."""
    if not HF_TOKEN:
        return None

    headers = {
        "Authorization": f"Bearer {HF_TOKEN}",
        "Content-Type": "application/json",
    }
    for modelo_hf in HF_IMAGE_MODELS:
        url_hf = f"https://router.huggingface.co/hf-inference/models/{modelo_hf}"
        try:
            resp = hacer_peticion_con_reintentos(
                "POST",
                url_hf,
                max_reintentos=2,
                headers=headers,
                json={"inputs": prompt},
                descripcion=f"Hugging Face ({modelo_hf})",
            )
            if resp.status_code == 200:
                img = _validar_imagen_bytes(resp.content)
                if img is not None:
                    print(f"[OK] Imagen generada con Hugging Face ({modelo_hf}).")
                    return img
            else:
                print(f"[AVISO] Hugging Face {modelo_hf} respondió HTTP {resp.status_code}.")
        except Exception as exc:
            print(f"[AVISO] Error en Hugging Face {modelo_hf}: {exc}")

    return None


def generar_imagen_flor(nombre_flor: str, nombre_cientifico: str, ruta_salida: str) -> str:
    """
    Genera 1 ilustración botánica probando 4 capas independientes en cascada
    (Cloudflare -> Gemini Imagen -> Pollinations -> Hugging Face) y guarda
    siempre un PNG con fondo transparente real.
    """
    prompt = (
        f"Single botanical watercolor and fine vintage ink illustration of a blooming {nombre_flor} "
        f"({nombre_cientifico}) flower stem with delicate leaves, subtle amethyst and soft lavender mystical glow, "
        f"dark academia herbarium specimen art style, centered composition, isolated on a pure solid white background, "
        f"no frame, no text, no shadow outside the flower"
    )

    imagen = (
        _intentar_imagen_cloudflare(prompt)
        or _intentar_imagen_gemini(prompt)
        or _intentar_imagen_pollinations(prompt)
        or _intentar_imagen_huggingface(prompt)
    )

    if imagen is None:
        raise RuntimeError(
            "Todos los generadores de imagen fallaron (Cloudflare, Gemini, Pollinations, Hugging Face). "
            "Configura CF_ACCOUNT_ID y CF_API_TOKEN en GitHub Secrets para disponibilidad garantizada."
        )

    imagen = imagen.resize((768, 768), Image.Resampling.LANCZOS)
    imagen_transparente = eliminar_fondo_real(imagen)

    base, ext = os.path.splitext(ruta_salida)
    if ext.lower() != ".png":
        ruta_salida = f"{base}.png"

    os.makedirs(os.path.dirname(ruta_salida), exist_ok=True)
    imagen_transparente.save(ruta_salida, format="PNG", optimize=True)
    print(f"[OK] Imagen PNG con fondo transparente guardada: {ruta_salida}")
    return ruta_salida


# =============================================================================
# 4. GENERACIÓN DE TEXTO CON GEMINI (REVERSO + UNICIDAD ABSOLUTA)
# =============================================================================

def obtener_modelos_gemini_activos() -> list[str]:
    """Obtiene y ordena los modelos Gemini de texto disponibles para la API key."""
    base_api = "https://generativelanguage.googleapis.com/v1beta"
    resp_modelos = hacer_peticion_con_reintentos(
        "GET",
        f"{base_api}/models?key={GEMINI_API_KEY}",
        descripcion="Lista de modelos Gemini",
    )
    resp_modelos.raise_for_status()
    modelos_disponibles = resp_modelos.json().get("models", [])

    excluidos = ("tts", "audio", "image", "embedding", "aqa", "vision", "computer", "robotics")
    candidatos = []

    for m in modelos_disponibles:
        nombre_m = m.get("name", "")
        metodos = m.get("supportedGenerationMethods", [])
        n_low = nombre_m.lower()
        if (
            "gemini" in n_low
            and "generateContent" in metodos
            and not any(palabra in n_low for palabra in excluidos)
        ):
            candidatos.append(nombre_m)

    if not candidatos:
        raise RuntimeError("No se encontró ningún modelo Gemini de texto activo para esta API key.")

    def prioridad(nombre: str) -> int:
        n = nombre.lower()
        if "3" in n and "flash" in n:
            return 0
        if "2.5" in n and "flash" in n and "lite" not in n:
            return 1
        if "flash" in n and "lite" not in n:
            return 2
        if "flash" in n:
            return 3
        return 4

    candidatos.sort(key=prioridad)
    return candidatos


def _validar_y_normalizar_carta(resultado: dict) -> dict | None:
    """Valida todos los campos obligatorios del anverso y reverso."""
    nombre = str(resultado.get("nombre", "")).strip()
    nombre_cientifico = str(resultado.get("nombreCientifico", "")).strip()
    significado = str(resultado.get("significado", "")).strip()
    descripcion_floral = str(
        resultado.get("descripcionFloral") or resultado.get("dedicatoria") or ""
    ).strip()
    mensaje_secreto = str(
        resultado.get("mensajeSecreto") or resultado.get("notaSecreta") or ""
    ).strip()
    color_acento = str(resultado.get("colorAcento", "#C084FC")).strip()

    mensaje_secreto = re.sub(
        r"^P\.?\s*D\.?\s*[:\-]?\s*", "", mensaje_secreto, flags=re.IGNORECASE
    ).strip()

    if not all([nombre, nombre_cientifico, significado, descripcion_floral, mensaje_secreto]):
        return None

    palabras_secreto = len(mensaje_secreto.split())
    if palabras_secreto < 6 or palabras_secreto > 16:
        print(f"[AVISO] Mensaje secreto fuera de rango ({palabras_secreto} palabras): '{mensaje_secreto}'")
        return None

    if not re.fullmatch(r"#[0-9A-Fa-f]{6}", color_acento):
        color_acento = "#C084FC"

    return {
        "nombre": nombre,
        "nombreCientifico": nombre_cientifico,
        "significado": significado,
        "descripcionFloral": descripcion_floral,
        "mensajeSecreto": mensaje_secreto,
        "colorAcento": color_acento,
    }


def generar_texto_carta(cartas_existentes: list[dict], nuevo_dia: int, es_hito: bool) -> dict:
    """Genera una flor y textos 100 % inéditos validados contra todo el historial."""
    if not GEMINI_API_KEY:
        raise RuntimeError("Falta la variable de entorno GEMINI_API_KEY.")

    prohibidos = extraer_registros_prohibidos(cartas_existentes)
    flores_prohibidas = list(prohibidos["flores"])
    significados_prohibidos = list(prohibidos["significados"])
    descripciones_prohibidas = list(prohibidos["descripciones"])
    secretos_prohibidos = list(prohibidos["mensajes_secretos"])

    categoria_hoy = CATEGORIAS_BOTANICAS[nuevo_dia % len(CATEGORIAS_BOTANICAS)]
    instruccion_hito = (
        "HOY ES UN DÍA LEGENDARIO (HITO ESPECIAL): Elige una flor mítica, simbólica o extraordinaria "
        "(como Asfódelo, Prímula nocturna, Saeta de agua, Edelweiss o Diente de León dorado) "
        "con un simbolismo floral aún más memorable."
        if es_hito
        else f"Hoy enfócate preferiblemente en la familia de: {categoria_hoy}."
    )

    base_api = "https://generativelanguage.googleapis.com/v1beta"
    modelos = obtener_modelos_gemini_activos()

    for intento in range(1, MAX_INTENTOS_UNICIDAD + 1):
        bloque_flores = "\n".join(f"  - {f}" for f in flores_prohibidas) or "  - Ninguna todavía"
        bloque_significados = "\n".join(f"  - {s}" for s in significados_prohibidos) or "  - Ninguno todavía"
        bloque_descripciones = "\n".join(f"  - {d}" for d in descripciones_prohibidas) or "  - Ninguna todavía"
        bloque_secretos = "\n".join(f"  - {m}" for m in secretos_prohibidos) or "  - Ninguno todavía"

        prompt = f"""
Eres el guardián botánico y poético de "El Invernadero Amatista", un herbarium mágico digital creado como regalo diario.
Hoy corresponde crear la carta del Día {nuevo_dia}.
{instruccion_hito}

=== LISTA ESTRICTAMENTE PROHIBIDA (YA EXISTE EN data/historial.json) ===
1. FLORES Y NOMBRES CIENTÍFICOS PROHIBIDOS (ni el mismo nombre, ni sinónimos, ni el mismo género botánico):
{bloque_flores}

2. SIGNIFICADOS FLORALES YA USADOS (PROHIBIDO repetir o parafrasear):
{bloque_significados}

3. DESCRIPCIONES FLORALES YA USADAS (PROHIBIDO reutilizar frases, aperturas o explicaciones similares):
{bloque_descripciones}

4. MENSAJES SECRETOS YA USADOS (PROHIBIDO repetir versos, estructuras o ideas similares):
{bloque_secretos}

=== ESTRUCTURA OBLIGATORIA DE LA CARTA ===
- ADELANTE: Nombre común y nombre científico de la planta.
- ATRÁS (ZONA PRINCIPAL — "descripcionFloral"): Un párrafo claro, elegante y evocador (45 a 65 palabras) que describa las características de la planta y explique su significado tradicional en el lenguaje de las flores (floriografía).
- ATRÁS (ZONA INFERIOR — "mensajeSecreto"): Un poema breve y cercano de aproximadamente 10 palabras (estrictamente entre 8 y 12 palabras) que una el significado de esa flor con un sentimiento cálido hacia ella. NO incluyas "P.D." al inicio.

=== REGLAS ESTRICTAS E INQUEBRANTABLES ===
1. UNICIDAD ABSOLUTA: La especie, su significado, su descripción en floriografía y su mensaje secreto deben ser 100 % inéditos.
2. Devuelve ÚNICAMENTE un objeto JSON válido (sin bloques markdown ni texto adicional) con esta estructura exacta:
{{
  "nombre": "Nombre común en español de la planta o flor",
  "nombreCientifico": "Nombre científico exacto en latín (Género especie)",
  "significado": "Resumen poético breve (6 a 10 palabras) de su significado en el lenguaje de las flores",
  "descripcionFloral": "Descripción botánica y significado tradicional de la planta en el lenguaje de las flores (45 a 65 palabras).",
  "mensajeSecreto": "Poema breve de aproximadamente 10 palabras uniendo la flor con un sentimiento cercano.",
  "colorAcento": "#C084FC"
}}
3. Para "colorAcento", elige un tono hexadecimal armonioso (#C084FC, #A855F7, #D8B4FE, #E879F9, #F0ABFC).
4. Mantén un tono íntimo, sereno, elegante y natural.
"""

        payload = {
            "contents": [{"parts": [{"text": prompt}]}],
            "generationConfig": {"temperature": min(1.0, 0.88 + (intento - 1) * 0.03)},
        }

        data = None
        for modelo in modelos:
            print(f"[INFO] Consultando modelo {modelo} (intento de unicidad {intento}/{MAX_INTENTOS_UNICIDAD})...")
            url = f"{base_api}/{modelo}:generateContent?key={GEMINI_API_KEY}"
            try:
                resp = hacer_peticion_con_reintentos(
                    "POST",
                    url,
                    json=payload,
                    descripcion=f"Gemini ({modelo})",
                )
            except RuntimeError as exc:
                print(f"[AVISO] {modelo} falló tras reintentos ({exc}). Probando siguiente modelo...")
                continue

            if resp.status_code in (400, 403, 404, 429, 500, 502, 503, 504):
                print(f"[AVISO] {modelo} devolvió HTTP {resp.status_code}. Probando siguiente modelo...")
                continue

            resp.raise_for_status()
            data = resp.json()
            break

        if data is None:
            raise RuntimeError("Todos los modelos de Gemini fallaron o superaron el tiempo de espera.")

        try:
            texto_crudo = data["candidates"][0]["content"]["parts"][0]["text"].strip()
        except (KeyError, IndexError, TypeError) as exc:
            print(f"[AVISO] Respuesta inesperada de Gemini en intento {intento}: {exc}")
            continue

        coincidencia = re.search(r"\{[\s\S]*\}", texto_crudo)
        if not coincidencia:
            print(f"[AVISO] No se encontró JSON válido en el intento {intento}. Regenerando...")
            continue

        try:
            resultado_crudo = json.loads(coincidencia.group(0))
        except json.JSONDecodeError as exc:
            print(f"[AVISO] Error al parsear JSON en intento {intento}: {exc}. Regenerando...")
            continue

        resultado = _validar_y_normalizar_carta(resultado_crudo)
        if resultado is None:
            print(f"[AVISO] Respuesta incompleta o fuera de longitud en intento {intento}. Regenerando...")
            continue

        es_inedito, motivo = validar_unicidad_absoluta(resultado, cartas_existentes)
        if es_inedito:
            print(f"[OK] Carta 100 % inédita validada: {resultado['nombre']} ({resultado['nombreCientifico']}).")
            return resultado

        print(f"[AVISO] Candidato descartado en intento {intento}: {motivo} Regenerando...")
        flores_prohibidas.append(f"{resultado['nombre']} ({resultado['nombreCientifico']})")
        significados_prohibidos.append(resultado["significado"])
        descripciones_prohibidas.append(resultado["descripcionFloral"])
        secretos_prohibidos.append(resultado["mensajeSecreto"])

    raise RuntimeError(f"No se pudo obtener una flor inédita tras {MAX_INTENTOS_UNICIDAD} intentos.")


# =============================================================================
# 5. FLUJO PRINCIPAL DIARIO
# =============================================================================

def main() -> None:
    historial = cargar_historial()
    cartas = historial.get("cartas", [])
    historial_modificado = False

    cartas_bienvenida = [c for c in cartas if es_carta_bienvenida(c)]
    cartas_flores = [c for c in cartas if not es_carta_bienvenida(c)]

    # 0. Completar imágenes faltantes de cartas ya existentes (incluyendo Carta #0)
    for carta in cartas:
        ruta_img = carta.get("flor", {}).get("imagen", "")
        if ruta_img and not os.path.exists(ruta_img):
            print(f"[INFO] Generando ilustración pendiente para {carta['id']}...")
            nueva_ruta = generar_imagen_flor(
                carta["flor"]["nombre"],
                carta["flor"]["nombreCientifico"],
                ruta_img,
            )
            if nueva_ruta != ruta_img:
                carta["flor"]["imagen"] = nueva_ruta
                historial_modificado = True

    # 1. Candado estricto: máximo 1 flor diaria según fecha de Lima, Perú
    fechas_existentes = {c.get("fecha") for c in cartas_flores}
    if HOY_STR in fechas_existentes:
        if historial_modificado:
            historial["cartas"] = cartas_bienvenida + cartas_flores
            guardar_historial(historial)
        print(f"[CANDADO ACTIVO] Ya existe una carta floral para hoy ({HOY_STR}). No se genera duplicado.")
        return

    # 2. Calcular nuevo día e ID correlativo
    nuevo_dia = max((c.get("dia", 0) for c in cartas_flores), default=0) + 1
    nuevo_id = f"flor-{nuevo_dia:03d}"
    ruta_imagen = f"{FLORES_DIR}/{nuevo_id}.png"
    es_hito = (nuevo_dia % 7 == 0) or (nuevo_dia == 1)

    print(f"[INFO] Generando Día {nuevo_dia} ({HOY_STR}) -> {nuevo_id}...")

    contenido = generar_texto_carta(cartas, nuevo_dia, es_hito)
    ruta_imagen_final = generar_imagen_flor(
        contenido["nombre"],
        contenido["nombreCientifico"],
        ruta_imagen,
    )

    nombre_planta = contenido["nombre"].strip()
    significado_floral = contenido["significado"].strip()
    descripcion_floral = contenido["descripcionFloral"].strip()
    mensaje_secreto = contenido["mensajeSecreto"].strip()
    if not all([nombre_planta, significado_floral, descripcion_floral, mensaje_secreto]):
        raise RuntimeError("Falta algún campo obligatorio de la carta antes de guardar.")

    musica_flor = seleccionar_musica_flor(cartas_flores)

    nueva_carta = {
        "id": nuevo_id,
        "dia": nuevo_dia,
        "fecha": HOY_STR,
        "tipo": "sello_dorado" if es_hito else "normal",
        "selloEmblema": "sinsajo" if es_hito else "pluma",
        "flor": {
            "nombre": nombre_planta,
            "nombreCientifico": contenido["nombreCientifico"],
            "significado": significado_floral,
            "imagen": ruta_imagen_final,
            "colorAcento": contenido["colorAcento"],
        },
        "carta": {
            "descripcionFloral": descripcion_floral,
            "mensajeSecreto": mensaje_secreto,
            "musica": musica_flor,
            "dedicatoria": descripcion_floral,
            "notaSecreta": mensaje_secreto,
            "audioVoz": "",
        },
        "estado": {
            "abierta": False,
            "favorita": False,
        },
    }

    cartas_flores.append(nueva_carta)
    historial["config"]["ultimoDia"] = nuevo_dia
    historial["cartas"] = cartas_bienvenida + cartas_flores

    guardar_historial(historial)
    print(f"[ÉXITO] Día {nuevo_dia} ({nombre_planta} — \"{mensaje_secreto}\") añadido al Invernadero Amatista.")


if __name__ == "__main__":
    main()
