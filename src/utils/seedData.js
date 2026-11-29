export const INITIAL_FOLDERS = [
  { name: 'Programación', icon: '💻' },
  { name: 'Bases de Datos', icon: '🗄️' },
  { name: 'Sistemas Informáticos', icon: '🖥️' },
  { name: 'Entornos de Desarrollo', icon: '⚙️' },
  { name: 'Lenguajes de Marcas', icon: '🌐' },
];

export const WELCOME_NOTE = {
  title: '👋 Bienvenido a tus Apuntes de 1º DAW',
  content: `# 📚 Guía rápida de Mis Apuntes DAW

Bienvenido a tu espacio personal de estudio estilo Notion, sincronizado en tiempo real con **Supabase**.

> 💡 **Consejo:** Todo lo que escribas se guarda automáticamente 1 segundo después de dejar de escribir. Si estudias desde el móvil, activa el modo **Solo lectura** desde la barra superior.

---

## 📋 Módulos creados automáticamente

| Módulo | Enfoque principal | Estado |
| :--- | :--- | :---: |
| 💻 Programación | Lógica, POO en C# / Java, estructuras | ✅ Listo |
| 🗄️ Bases de Datos | Modelo E/R, SQL, normalización | ✅ Listo |
| 🖥️ Sistemas Informáticos | Redes, Linux, Bash y hardware | ✅ Listo |
| ⚙️ Entornos de Desarrollo | Git, depuración, diagramas UML | ✅ Listo |
| 🌐 Lenguajes de Marcas | HTML5, CSS3, XML, JSON, XPath | ✅ Listo |

---

## ✍️ Checklist de estudio

- [x] Crear cuenta y sincronizar carpetas iniciales
- [ ] Organizar apuntes por temas dentro de cada carpeta
- [ ] Probar el buscador instantáneo y la descarga en \`.md\`

### Listas anidadas
1. Repasar teoría antes de clase
   - Leer resumen en modo **Solo lectura**
   - Anotar dudas en un bloque de cita
2. Practicar ejercicios de código

---

## 🧮 Soporte para fórmulas matemáticas (LaTeX)

Puedes escribir expresiones en línea como la complejidad temporal $O(n \\log n)$ o la fórmula del teorema de Bayes $P(A|B) = \\frac{P(B|A)P(A)}{P(B)}$.

Y también en bloque para tus apuntes de sistemas o algoritmos:

$$
x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}
$$

---

## 💻 Bloques de código con resaltado y botón Copiar

### C# (Programación)
\`\`\`csharp
using System;

class Program
{
    static void Main()
    {
        string modulo = "1º DAW";
        Console.WriteLine($"¡Listo para programar en {modulo}!");
    }
}
\`\`\`

### SQL (Bases de Datos)
\`\`\`sql
SELECT f.name AS carpeta, COUNT(n.id) AS total_apuntes
FROM folders f
LEFT JOIN notes n ON n.folder_id = f.id
GROUP BY f.name
ORDER BY total_apuntes DESC;
\`\`\`

### Bash (Sistemas Informáticos)
\`\`\`bash
#!/bin/bash
ls -la ~/apuntes-daw | grep ".md"
\`\`\`

### XML (Lenguajes de Marcas)
\`\`\`xml
<?xml version="1.0" encoding="UTF-8"?>
<ciclo nombre="DAW" curso="1">
  <modulo>Lenguajes de Marcas</modulo>
</ciclo>
\`\`\`

### CSV (Datos de ejemplo)
\`\`\`csv
id,asignatura,horas_semanales
1,Programacion,8
2,Bases de Datos,6
3,Sistemas Informaticos,6
\`\`\`
`,
};
