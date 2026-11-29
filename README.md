# 📚 Mis Apuntes / StudyNotes

Aplicación web estilo Notion, bilingüe (**ES / EN**) y responsive, para organizar, redactar, importar y estudiar apuntes con sincronización en la nube mediante **Supabase**, **100 % local en el navegador** (sin claves ni APIs externas de IA).

## ✨ Características principales

- **Autenticación privada y Onboarding flexible**:
  - Registro e inicio de sesión con `supabase.auth`.
  - Asistente inicial con 3 opciones: **Plantilla 1º DAW**, **Crear mis propias asignaturas** (con selector de emoji) o **Empezar en blanco** (`General`).
- **Organización tipo Notion y Vista "Hoy"**:
  - Pantalla de inicio **Hoy toca repasar** con tarjetas pendientes (`nextReview <= hoy`), tiempo estimado, resumen por asignatura e indicador de **constancia semanal** (`L–D`).
  - Barra lateral colapsable en escritorio y drawer en móvil, fecha editable por apunte (`note_date`), ordenación por fecha o manual y búsqueda instantánea (`Ctrl+K` / `Cmd+K`).
- **Lectura cómoda, Editor sin fricción y Modo Enfoque**:
  - Apertura en modo lectura por defecto con ancho de lectura cómodo (`max-w-3xl`), tema claro y modo oscuro pizarra suave (`#111318` / `#181B22`) e iconos uniformes de `lucide-react`.
  - **Modo Enfoque** (`Ctrl+Shift+F` para alternar, `Esc` para salir) que oculta barra lateral y barra superior.
  - Barra de formato encima del editor (Título, Subtítulo, Negrita, Cursiva, Lista, Separador y Bloque de código), soporte GFM, LaTeX (`KaTeX`), resaltado de código (`highlight.js`) con botón **Copiar** y exportación a `.md`.
- **Flashcards con Repetición Espaciada (Leitner en 4 cajas)**:
  - Intervalos automáticos de **1, 3, 7 y 21 días** persistidos de forma retrocompatible en `notes.flashcard_stats` (con normalización estable de IDs).
  - Dos modos de estudio: **Voltear tarjetas** (flip 3D, atajos `Espacio` / `←` / `→` y gestos táctiles *swipe* en móvil) y **Escribir respuesta** (*Active Recall* con comparación tolerante de tildes, mayúsculas, espacios y puntuación).
  - Botón **Anverso ↔ Reverso**, micro-rondas de 10 tarjetas en mazos grandes y **Gestor visual de tarjetas** (para editar, añadir o eliminar tarjetas sin tocar sintaxis CSV).
- **Simulador de Examen inteligente**:
  - Detecta secciones manuales de `Simulador de Examen` / `Exam Simulator` (incluyendo bloques de código multilínea y soluciones) con prioridad estricta sobre el generador automático.
  - Si un apunte o carpeta sin examen manual tiene 4 o más tarjetas, genera un test A/B/C/D automáticamente seleccionando distractores con longitud similar.
  - Control **"Lo acerté dudando · Repasar"** tras acertar una pregunta (para reforzar en la ronda final y bajar a Caja 1 en flashcards SRS) y registro de mejores puntuaciones en `notes.exam_stats`.
  - **Modo estricto por carpeta** en el menú `⋮` (activado por defecto en la plantilla 1º DAW) para trabajar solo con bloques `csv` y exámenes explícitos.
- **Importar desde el móvil u OCR 100 % offline**:
  - Pestaña principal para pegar texto copiado desde Google Lens / Texto en Vivo (botón rápido desde portapapeles y botón flotante `+ Importar / Pegar` en móvil).
  - **Modo "pasar tal cual"**: si el texto pegado ya es un apunte estructurado (`csv` o `Simulador de Examen`), conserva todo el documento intacto sin reescribir ni extraer definiciones del texto libre.
  - En apuntes libres, `autoStructure.js` limpia saltos OCR y detecta definiciones (`:`, `-`, `—`, `=`, `->`, `=>`, `/`).
  - Pestaña secundaria de OCR offline con `Tesseract.js` (`spa` / `eng`) para páginas impresas con barra de progreso `0%–100%`.

## 🛠️ Stack

- React 19 + Vite + React Router
- Tailwind CSS v4
- Supabase (`@supabase/supabase-js`)
- `tesseract.js`
- `react-markdown`, `remark-gfm`, `remark-math`, `rehype-katex`, `rehype-highlight`, `lucide-react`

## 🚀 Puesta en marcha en local

1. Instalar dependencias:
   ```bash
   npm install
   ```

2. Copiar `.env.example` a `.env.local` y rellenar con tus claves de Supabase:
   ```bash
   cp .env.example .env.local
   ```

3. Arrancar el servidor de desarrollo:
   ```bash
   npm run dev
   ```

4. Otros scripts:
   ```bash
   npm run lint
   npm run build
   ```

## 🗄️ Esquema SQL de Supabase

```sql
CREATE TABLE folders (
  id         UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id    UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  name       TEXT NOT NULL,
  icon       TEXT DEFAULT '📁',
  created_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE folders ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage own folders"
  ON folders FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE TABLE notes (
  id              UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  folder_id       UUID REFERENCES folders(id) ON DELETE CASCADE NOT NULL,
  user_id         UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  title           TEXT NOT NULL DEFAULT 'Sin título',
  content         TEXT DEFAULT '',
  note_date       DATE DEFAULT CURRENT_DATE,
  flashcard_stats JSONB DEFAULT '{}'::jsonb,
  exam_stats      JSONB DEFAULT '{}'::jsonb,
  created_at      TIMESTAMPTZ DEFAULT now(),
  updated_at      TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE notes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage own notes"
  ON notes FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE INDEX idx_folders_user_id ON folders(user_id);
CREATE INDEX idx_notes_user_id ON notes(user_id);
CREATE INDEX idx_notes_folder_id ON notes(folder_id);
```

Si ya tenías las tablas de una versión anterior sin `note_date` ni `exam_stats`, puedes añadirlas sin perder datos con:

```sql
ALTER TABLE notes
  ADD COLUMN IF NOT EXISTS note_date DATE DEFAULT CURRENT_DATE,
  ADD COLUMN IF NOT EXISTS exam_stats JSONB DEFAULT '{}'::jsonb;
```
