const F = '```';

const WELCOME_ES = `# 📚 Guía rápida de Mis Apuntes

Bienvenido/a a tu espacio de estudio estilo Notion, sincronizado en la nube con **Supabase**.

> 💡 **Consejo:** todo lo que escribas se guarda solo 1 segundo después de dejar de escribir. Para estudiar desde el móvil usa el modo **Solo lectura**.

---

## ✨ Qué puedes hacer

| Función | Cómo se usa |
| :--- | :--- |
| 🎴 Flashcards | Cualquier bloque \`csv\` se convierte en un mazo |
| 📝 Examen | Una sección "Simulador de Examen" activa el test |
| 📷 Escáner | Convierte fotos de tus apuntes en Markdown con IA |
| 🌍 Idioma | Cambia entre ES / EN arriba a la derecha |

---

## ✍️ Checklist de estudio

- [x] Crear cuenta y configurar mis asignaturas
- [ ] Probar el mazo de flashcards y el simulacro de examen
- [ ] Descargar este apunte en \`.md\`

### Listas anidadas
1. Repasar teoría antes de clase
   - Leer el resumen en modo **Solo lectura**
   - Anotar dudas en una cita
2. Practicar ejercicios de código

---

## 🧮 Fórmulas (LaTeX)

Complejidad temporal $O(n \\log n)$ o Bayes $P(A|B) = \\frac{P(B|A)P(A)}{P(B)}$. En bloque:

$$
x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}
$$

---

## 💻 Código con resaltado y botón Copiar

${F}csharp
using System;

class Program
{
    static void Main() => Console.WriteLine("¡Hola, DAW!");
}
${F}

${F}sql
SELECT f.name AS carpeta, COUNT(n.id) AS total_apuntes
FROM folders f
LEFT JOIN notes n ON n.folder_id = f.id
GROUP BY f.name;
${F}

${F}bash
#!/bin/bash
ls -la ~/apuntes | grep ".md"
${F}

${F}xml
<?xml version="1.0" encoding="UTF-8"?>
<ciclo nombre="DAW" curso="1" />
${F}

---

## 🎴 Flashcards

${F}csv
Concepto/Sintaxis,Qué hace
SELECT DISTINCT,Elimina filas duplicadas del resultado
"GROUP BY col","Agrupa filas con el mismo valor, para usar funciones de agregado"
git commit -m "msg",Guarda los cambios en el repositorio local
ls -la,"Lista archivos, incluidos los ocultos, con detalle"
Console.WriteLine(),Escribe una línea de texto en la consola
${F}

---

## 📝 Simulador de Examen

**Pregunta 1.** ¿Qué cláusula de SQL filtra filas antes de agrupar?

A) GROUP BY
B) WHERE
C) ORDER BY
D) HAVING

**Pregunta 2.** ¿Qué hace el siguiente comando?

${F}bash
ls -la
${F}

A) Borra los archivos ocultos
B) Muestra solo carpetas
C) Lista todos los archivos con detalle
D) Cambia los permisos

**Pregunta 3.** ¿Qué método imprime una línea en la consola en C#?

A) Console.Print()
B) System.out.println()
C) Console.WriteLine()
D) echo()

### ✅ Respuestas Correctas

- Pregunta 1: B. \`WHERE\` filtra filas antes de agrupar; \`HAVING\` filtra después.
- Pregunta 2: C. La opción \`-a\` incluye ocultos y \`-l\` el formato detallado.
- Pregunta 3: C. \`Console.WriteLine()\` escribe una línea seguida de salto de línea.
`;

const WELCOME_EN = `# 📚 My Notes quick guide

Welcome to your Notion-style study space, synced to the cloud with **Supabase**.

> 💡 **Tip:** everything you type is saved automatically 1 second after you stop typing. To study on your phone, use **Read only** mode.

---

## ✨ What you can do

| Feature | How it works |
| :--- | :--- |
| 🎴 Flashcards | Any \`csv\` block becomes a deck |
| 📝 Exam | An "Exam Simulator" section enables the quiz |
| 📷 Scanner | Turns photos of your notes into Markdown with AI |
| 🌍 Language | Switch between ES / EN at the top right |

---

## ✍️ Study checklist

- [x] Create an account and set up my subjects
- [ ] Try the flashcard deck and the mock exam
- [ ] Download this note as \`.md\`

### Nested lists
1. Review theory before class
   - Read the summary in **Read only** mode
   - Write down questions in a quote
2. Practice coding exercises

---

## 🧮 Formulas (LaTeX)

Time complexity $O(n \\log n)$ or Bayes $P(A|B) = \\frac{P(B|A)P(A)}{P(B)}$. As a block:

$$
x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}
$$

---

## 💻 Highlighted code with Copy button

${F}csharp
using System;

class Program
{
    static void Main() => Console.WriteLine("Hello, DAW!");
}
${F}

${F}sql
SELECT f.name AS folder, COUNT(n.id) AS total_notes
FROM folders f
LEFT JOIN notes n ON n.folder_id = f.id
GROUP BY f.name;
${F}

${F}bash
#!/bin/bash
ls -la ~/notes | grep ".md"
${F}

${F}xml
<?xml version="1.0" encoding="UTF-8"?>
<course name="DAW" year="1" />
${F}

---

## 🎴 Flashcards

${F}csv
Concept/Syntax,What it does
SELECT DISTINCT,Removes duplicate rows from the result
"GROUP BY col","Groups rows with the same value, to use aggregate functions"
git commit -m "msg",Saves the changes to the local repository
ls -la,"Lists all files, including hidden ones, in detail"
Console.WriteLine(),Writes a line of text to the console
${F}

---

## 📝 Exam Simulator

**Question 1.** Which SQL clause filters rows before grouping?

A) GROUP BY
B) WHERE
C) ORDER BY
D) HAVING

**Question 2.** What does the following command do?

${F}bash
ls -la
${F}

A) Deletes hidden files
B) Shows folders only
C) Lists all files in detail
D) Changes permissions

**Question 3.** Which method prints a line to the console in C#?

A) Console.Print()
B) System.out.println()
C) Console.WriteLine()
D) echo()

### ✅ Correct Answers

- Question 1: B. \`WHERE\` filters rows before grouping; \`HAVING\` filters after.
- Question 2: C. The \`-a\` option includes hidden files and \`-l\` gives the detailed format.
- Question 3: C. \`Console.WriteLine()\` writes a line followed by a line break.
`;

const TEMPLATES = {
  es: {
    course: { name: '1º DAW', icon: '🎓' },
    folders: [
      { name: 'Programación', icon: '💻' },
      { name: 'Bases de Datos', icon: '🗄️' },
      { name: 'Sistemas Informáticos', icon: '🖥️' },
      { name: 'Entornos de Desarrollo', icon: '⚙️' },
      { name: 'Lenguajes de Marcas', icon: '🌐' },
    ],
    welcome: { title: '👋 Bienvenido/a a tus apuntes', content: WELCOME_ES },
  },
  en: {
    course: { name: '1º DAW', icon: '🎓' },
    folders: [
      { name: 'Programming', icon: '💻' },
      { name: 'Databases', icon: '🗄️' },
      { name: 'Computer Systems', icon: '🖥️' },
      { name: 'Development Environments', icon: '⚙️' },
      { name: 'Markup Languages', icon: '🌐' },
    ],
    welcome: { title: '👋 Welcome to your notes', content: WELCOME_EN },
  },
};

/**
 * Plantilla de 1º DAW (carpetas + apunte de bienvenida) en el idioma indicado.
 */
export function getDawTemplate(lang) {
  return TEMPLATES[lang] || TEMPLATES.es;
}

/**
 * Emojis sugeridos para elegir icono de asignatura.
 */
export const SUBJECT_EMOJIS = [
  '📘', '📗', '📙', '📕', '📚', '🧮', '🔬', '🧪', '🧬', '🌍',
  '🏛️', '🎨', '🎵', '💻', '🗄️', '🖥️', '⚙️', '🌐', '📐', '⚖️',
  '💼', '🩺', '🧠', '🗣️', '✍️', '📊', '🏃', '📁',
];
