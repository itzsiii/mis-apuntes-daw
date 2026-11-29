# 📚 Mis Apuntes DAW

Aplicación web estilo Notion (minimalista, responsive, modo claro/oscuro) para organizar, redactar y estudiar apuntes de **1º de DAW** en Markdown avanzado con sincronización en la nube mediante **Supabase** y sistema nativo de **Flashcards**.

## ✨ Características principales

- **Autenticación privada** con `supabase.auth` (registro, inicio y cierre de sesión).
- **Seed automático inicial**: al iniciar sesión por primera vez crea 5 carpetas de 1º DAW (`Programación`, `Bases de Datos`, `Sistemas Informáticos`, `Entornos de Desarrollo`, `Lenguajes de Marcas`) y un apunte de bienvenida.
- **Gestión estilo Notion**: barra lateral colapsable en escritorio y drawer hamburguesa en móvil, CRUD completo en tiempo real sobre carpetas y apuntes, título editable inline y buscador instantáneo (`Ctrl+K` / `Cmd+K`).
- **Editor Markdown avanzado**:
  - Modos **Dividida**, **Editar** y **Solo lectura**.
  - Autoguardado con debounce de 1 segundo (`Guardando...` / `Guardado en la nube ✓`).
  - Soporte GFM (`remark-gfm`), fórmulas matemáticas LaTeX (`remark-math` + `rehype-katex`), resaltado de sintaxis (`rehype-highlight`) para `csharp`, `sql`, `bash`, `xml`, `csv` y lenguajes web con botón **Copiar**.
  - Descarga directa del apunte en `.md`.
- **Sistema nativo de Flashcards desde bloques CSV**:
  - Extrae tarjetas automáticamente de cualquier bloque ```` ```csv ```` del apunte.
  - Estudio interactivo con tarjeta 3D (`Espacio` para voltear, `←` para repasar otra vez, `→` para marcar como dominada), barra de progreso, barajado, reinicio y creación rápida de nuevas tarjetas directamente en el CSV.
  - Repaso por bloque `csv`, por apunte completo o por carpeta entera, con progreso persistido en `notes.flashcard_stats` en Supabase.

## 🛠️ Stack

- React 19 + Vite + React Router
- Tailwind CSS v4
- Supabase (`@supabase/supabase-js`)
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
  flashcard_stats JSONB DEFAULT '{}'::jsonb,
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
