# Notas del proyecto Grimorio

Archivo de referencia para retomar el trabajo sin perder contexto (decisiones, plan y pendientes).
Se actualiza al terminar cada etapa.

## Qué es

PWA de hojas de personaje de D&D 5e con reglas 2014 y 2024, para jugar con amigos y, más adelante, para vender.

- Publicada en https://jorgeyamata.github.io/grimorio/ (GitHub Pages, repo `JorgeYamata/grimorio`).
- Funciona sin internet, se puede instalar y sincroniza con la nube (Supabase) si inicias sesión.
- Mesas: un DM y sus jugadores; tiradas compartidas, experiencia otorgada por el DM y ediciones mixtas.

## Tecnología

- React 19 + TypeScript, Vite 8, react-router 7 (HashRouter), Dexie 4 (IndexedDB), Zod 4.
- Pruebas: Vitest + fake-indexeddb. Lint: ESLint (reglas de react-hooks).
- PWA: vite-plugin-pwa (actualización con aviso).
- Nube: Supabase (proyecto `ncimubzdpkcasjtdvcjh`, plan gratis). La clave publicable es pública; la secreta y la contraseña de la base NUNCA se comparten ni se suben.
- `.env.local` no se sube (está en .gitignore). En GitHub las variables están en Settings → Variables.
- SQL en `supabase/` (schema, mesas, recompensas, tiradas, dm-mejoras): se corre una vez en el editor SQL de Supabase, en ese orden.

## Cómo trabajamos

- Claude prepara y prueba cada cambio en su copia, lo escribe en la carpeta del proyecto y explica qué hizo.
- Jorge prueba en `npm run dev` (recargar con Ctrl + Shift + R) y, en OTRA terminal:
  ```
  npm test -- --run
  npm run lint
  git add .
  git commit -m "..."
  git push
  ```
- Claude no corre git en la PC de Jorge.
- La carpeta `.github` está protegida para Claude: los archivos de ahí se dejan en la raíz y Jorge los mueve.
- Antes de que Claude escriba archivos, cerrar las pestañas de VS Code sin guardar.

## Decisiones tomadas

- Ataques: daño = dado del arma + modificador de la característica del ataque (FUE, o DES en armas sutiles y a distancia).
- Críticos: dos opciones por personaje: "doble de dados" (manual) o "un dado al máximo + uno tirado" (regla de casa).
- Recursos de clase y espacios de conjuro: se gastan con botones (o tocando un espacio disponible) y solo se recuperan con descansos o con rasgos que lo permiten (Recuperación arcana, Fuente de magia, Astucia mágica, Maestro sobrenatural); "Deshacer" disponible 15 segundos para un toque por error (contra trampas).
- Hechizos preparados: no se puede preparar más del límite; en 2014, las clases de hechizos conocidos no pueden aprender más del límite (en multiclase mixta solo se informa).
- PG extra de dotes y especie: se suman y restan solos a los PG máximos (campo hpBonusApplied guarda lo ya sumado).
- Hechizos de otras listas (dotes como Iniciado en la magia, permiso del DM): se permiten con "Ver todos" y se marcan "Otra lista"; lo normal es ponerlos "Siempre preparado".
- Subir de nivel sin experiencia no se permite; en una mesa el DM controla el modo de nivel y la experiencia.
- Mejora de característica al subir de nivel: sin opción elegida por defecto (no todos la quieren).
- Bandeja de dados: columna fija a la derecha en pantallas anchas; hoja inferior deslizable en el teléfono.
- Play Store: solo contenido SRD. El contenido de libros propios va en paquetes privados (etapa 15): el usuario los escribe y los importa; la app no los trae.
- Diseños por clase, imagen de perfil con IA e inglés van al final (versión Pro).

## Plan de etapas

Hechas (1 a 12.4):

- 1–6: base de la hoja, catálogo SRD, conjuros, inventario y dotes.
- 7: subir de nivel y migraciones de la base de datos.
- 8: respaldo e importación en JSON.
- 9: PWA instalable y sin internet.
- 10: publicación en GitHub Pages.
- 11: cuentas, sincronización, mesas, experiencia del DM y tiradas compartidas.
- 12.1: crear con dados (4d6, compra de puntos, conjunto estándar, manual; tirada en mesa).
- 12.2: ataques con armas, daño y críticos (con regla de casa opcional).
- 12.3: lanzar conjuros (ataque o CD, daño o curación con escalado, trucos que mejoran, efectos en hechizos personalizados).
- 12.4: rasgos de clase por nivel (12 clases, 2014 y 2024), recursos de clase con botones de uso y recuperación por descanso.
- 12.4b: espacios de conjuro que solo se recuperan con descanso o rasgos (Recuperación arcana, Fuente de magia, Astucia mágica).
- 12.5: límite de hechizos preparados (2024 por tabla; 2014 modificador + nivel o hechizos conocidos) y PG extra de dotes ("PG máximos" y "PG por nivel") y Dureza enana, sumados solos.
- 13: el DM da inspiración y elige si su mesa sube por experiencia o por hitos; con hitos otorga "Subir de nivel" y al jugador se le desbloquea el asistente (SQL: supabase/dm-mejoras.sql).
- 14: dados 3D con three.js (se cargan aparte; interruptor en Ajustes → Dados). Buscador de hechizos: muestra los de tus clases, casilla "Ver todos" y etiqueta "Otra lista".
- 15: paquetes de contenido: hechizos de tus libros desde un CSV (hoja de cálculo) o JSON privado; Ajustes → Paquetes de contenido (plantillas, revisar errores por fila, actualizar, quitar). Se guardan como hechizos "pack:" y se sincronizan con tu cuenta.
- 16.1: estilo del boceto (paleta morado noche/oro/pergamino/vino, Cinzel + Alegreya Sans, filigrana en paneles), barra inferior en el teléfono, retratos (subir imagen; si no, inicial), lista de personajes con PG y buscador, ilustraciones de "vacío". Originales en arte/, versiones ligeras en public/arte/.
- 16.2: hoja del personaje como el boceto (CA en escudo, iniciativa en rombo, PG en rojo vino, características con modificador en círculo que tira, menú ⋯, pestañas en Cinzel).
- 16.3: bienvenida con la ilustración (cuando no hay personajes), iconos nuevos de la app (pwa, maskable, apple, favicon) desde arte/icono.jpg, pestaña activa centrada en el teléfono.

Pendientes:

- **Siguiente — 17:** lanzamiento: borrar cuenta, política de privacidad, términos, reporte de errores, TWA para Play Store, prueba cerrada, lanzar gratis.
- 18: Pro e internacional: Google Play Billing, diseños por clase, imagen de perfil con IA (de pago, en servidor), inglés.

## Pendientes pequeños

- Ampliar el catálogo de hechizos: hoy solo hay 11 del SRD; agregar el resto con sus tiradas (posible etapa propia o junto con la 15).
- Rasgos de subclase: hoy solo aparece "Tu subclase te da un rasgo nuevo".
- Instalar Node 22 LTS en la PC de Jorge.
- Vientoalto: ligarlo al Brujo del catálogo y repartir los bonos del trasfondo.
- Revisar los textos del SRD en español.
- Limitación conocida: la CON del trasfondo 2024 no se suma a los PG iniciales.
