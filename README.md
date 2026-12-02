# Grimorio

Hojas de personaje de **Dungeons & Dragons 5e** con reglas **2014 y 2024** separadas.
Funciona en el navegador, se puede instalar como app en el teléfono o la computadora y **funciona sin internet**.

> Herramienta personal, gratuita y no oficial. No está afiliada ni respaldada por Wizards of the Coast.

## Qué hace

- Personajes de reglas 2014 o 2024, sin mezclarlas.
- Catálogo del SRD: clases, especies, trasfondos, dotes y hechizos.
- Combate: PG, salvaciones contra muerte, condiciones, agotamiento, dados de golpe y descansos.
- Inventario con carga, armaduras y CA automática.
- Libro de hechizos con espacios, preparación y concentración; hechizos personalizados.
- Experiencia o hitos, y asistente para subir de nivel (PG, mejoras, dotes, subclase y multiclase).
- Copias de seguridad: exportar e importar personajes en archivos `.json`.
- Todo se guarda en el dispositivo (IndexedDB). No hay cuentas ni servidor.

## Usarla

Versión publicada: **https://jorgeyamata.github.io/grimorio/**

Para instalarla, ábrela y usa "Instalar" en **Ajustes**, o la opción del navegador
("Instalar app" / "Agregar a pantalla de inicio").

## Desarrollo

Requiere Node.js 22 o más reciente.

```bash
npm install        # instala las dependencias (solo la primera vez)
npm run dev        # servidor de desarrollo en http://localhost:5173
npm test -- --run  # pruebas
npm run lint       # revisión de estilo y errores comunes
npm run build      # versión final en la carpeta dist/
npm run preview    # prueba la versión final (y el modo sin internet) en http://localhost:4173
```

Cada vez que se sube un cambio a la rama `main`, GitHub Actions corre las pruebas y el lint
y, si todo pasa, publica la app en GitHub Pages (`.github/workflows/deploy.yml`).

### Estructura

| Carpeta        | Qué contiene                                                         |
| -------------- | -------------------------------------------------------------------- |
| `src/models/`  | Forma de los datos (Zod), migraciones y funciones puras de edición   |
| `src/rules/`   | Cálculos de reglas; `characterStats.ts` reúne todo lo derivado       |
| `src/content/` | Contenido del SRD (clases, especies, trasfondos, dotes, hechizos)    |
| `src/db/`      | Base de datos local (Dexie) y repositorios                           |
| `src/ui/`      | Pantallas y componentes de React                                     |

Tecnologías: React, TypeScript, Vite, React Router, Dexie (IndexedDB), Zod, Vitest y vite-plugin-pwa.

## Contenido y licencias

Esta versión incluye solo contenido del SRD, que se puede compartir libremente.
El contenido de otros libros no se incluye.

This work includes material from the System Reference Document 5.1 ("SRD 5.1") and the System
Reference Document 5.2.1 ("SRD 5.2.1") by Wizards of the Coast LLC, available at
https://www.dndbeyond.com/srd. The SRD 5.1 and SRD 5.2.1 are licensed under the Creative Commons
Attribution 4.0 International License, available at https://creativecommons.org/licenses/by/4.0/legalcode.
