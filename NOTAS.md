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
- Una sola app (no versión privada aparte): la pública trae el SRD completo; el contenido de los libros comprados viaja en paquetes privados (cuenta o mesa). Nunca se mete texto de los libros en el código, porque el repositorio y la página son públicos.
- Play Store: solo contenido SRD. El contenido de libros propios va en paquetes privados (etapa 15): el usuario los escribe y los importa; la app no los trae.
- Diseños por clase, imagen de perfil con IA e inglés van al final (versión Pro).
- Descripciones de hechizos: las oficiales. 2014 = texto del SRD 5.1 oficial en español (PDF de Wizards en fuentes/, fuera de Git); 2024 = traducción fiel del SRD 5.2.1 en inglés, con los términos del SRD 5.1 en español. Ambos son CC-BY-4.0: la app lleva una pantalla de Créditos con la atribución.
- DM: una sola cuenta con "Modo DM" (cambia entre Jugador y DM; cada modo con su inicio y su barra). No hay cuentas de DM separadas.
- Unidades: Ajustes → Unidades (pies o metros, por defecto pies). Se guarda en el navegador; la velocidad se guarda siempre en pies y los textos se convierten al mostrarlos (1,5 m = 5 pies), en los dos sentidos (src/ui/units.ts).
- Videollamada: no va dentro de la app; botón "Unirse a la llamada" con un enlace de llamada de WhatsApp que pega el DM. El video propio queda como idea para Pro.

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

- **Siguiente — 16.5: catálogo SRD completo** (antes del lanzamiento), por lotes:
  - Hecho: lote 1, trucos (24 de 2014 y 27 de 2024); lote 2, nivel 1 (49 de 2014 y 57 de 2024); lote 3, nivel 2 (54 de 2014 y 57 de 2024); lote 4, nivel 3 (42 y 42); lote 5, nivel 4 (31 y 34); lote 6, nivel 5 (37 y 38); lote 7, nivel 6 (31 y 31); lote 8, niveles 7 y 8 (36 y 37); lote 9, nivel 9 (15 y 16). Catálogo de hechizos completo: 319 de 2014 y 339 de 2024. Todos con descripción oficial.
  - Cómo se genera: `python3 scripts/srd/build_spells.py fuentes/SRD_CC_v5.1_ES.pdf /tmp/srd-db` (necesita `pip install pymupdf` y clonar 5e-bits/5e-database en /tmp/srd-db). Escribe src/content/srd/data/hechizos-srd.json.
  - 2014: el script lee el PDF oficial en español (scripts/srd/parse_srd51_es.py). 2024: traducciones en scripts/srd/hechizos-2024/*.json. Nombres: scripts/srd/nombres.json (solo entran los hechizos que tengan nombre ahí). Tiradas: src/content/srd/spellEffects.ts.
  - Los hechizos escritos a mano en spells.ts se reemplazan solos cuando su versión oficial entra al JSON.
  - Hecho: subclases del SRD (12 por edición) con texto oficial. Script: `python3 scripts/srd/build_subclasses.py fuentes/SRD_CC_v5.1_ES.pdf` → src/content/srd/data/subclases-srd.json (2024: scripts/srd/subclases-2024.json). Si la subclase escrita en la hoja coincide (o un alias) con la del SRD, en Rasgos salen sus rasgos con texto oficial y en Subir de nivel sus nombres.
  - Hecho: dotes del SRD (7 de 2014, 19 de 2024) con texto completo en src/content/srd/feats.ts (campo `text`; 2014 oficial, 2024 nuestra traducción). Se ve en Rasgos ("Texto completo del SRD"), al elegir del catálogo y en Subir de nivel. El texto se lee del catálogo, no se copia al personaje.
  - Catálogo SRD de la etapa 16.5 completo. Siguiente: etapa "Jugar a distancia y Modo DM".
  - Pendiente menor: el JSON de hechizos subió el paquete principal a ~1,6 MB (410 KB comprimido). Si se nota lento al abrir en teléfonos, cargarlo aparte.
  - Pendiente menor: curaciones con número fijo (Curar 70, Curar en masa 700) no tiran solas; el efecto solo admite dados.
  - Tablas del PDF que salen como un solo párrafo: se separan en scripts/srd/correcciones-2014.json (solo saltos de línea, sin cambiar palabras). Después: rasgos de subclase del SRD y dotes del SRD 2024.
- **Jugar a distancia y Modo DM** (antes del lanzamiento):
  - Hecho (parte 3, requiere supabase/sala-en-vivo.sql): sala en vivo. Presencia (puntito verde, canal sala:<mesa>), panel "El grupo" del DM con PG (barra de color), CA, percepción pasiva, inspiración y estados; la mesa se recarga sola al cambiar jugadores, la mesa o los personajes (src/cloud/tableLive.ts); la tirada más reciente se ve en grande.
  - Hecho (parte 4, requiere supabase/iniciativa.sql): orden de iniciativa. El d20 lo tira el servidor (roll_initiative → roll_for_table, sale en el historial; las del DM son ocultas). Un jugador tira una sola vez (para repetir, el DM lo quita). El DM agrega enemigos (con "Cuántos" se numeran), corrige valores, empieza el combate, pasa turnos (Anterior/Siguiente, cuenta rondas) y lo termina. Al jugador le sale "¡Es tu turno!". Orden: mayor a menor, desempata el bonificador.
  - Mejoras de iniciativa (requiere supabase/iniciativa-2.sql): en la hoja (pestaña Combate) sale "Combate en <mesa>" con Tirar iniciativa y el turno, si el personaje está enlazado a una mesa con combate; el DM puede "Agregar jugador" (tirar por él o poner su valor) para quien juega sin teléfono.
  - Etapa "Jugar a distancia y Modo DM" completa. Siguiente: paquetes compartidos en la mesa.
  - Hecho (parte 2): Modo DM. Interruptor Jugador/DM en la barra de arriba (src/ui/appMode.ts, se guarda en el navegador). En DM el inicio es "Tus mesas" (solo las que diriges, con crear mesa) y la barra es Mis mesas · Catálogo · Ajustes.
  - Hecho (parte 1, requiere supabase/distancia.sql): enlace de invitación …/#/unirse/CODIGO (botón "Invitar por WhatsApp"; si no hay sesión, el código se guarda y aparece escrito en Mesas), vista previa de la mesa antes de unirse (función peek_game_table) y botón "Unirse a la llamada" con el enlace que pega el DM (columna call_link).
  - Modo DM: interruptor Jugador/DM; en DM, inicio con sus mesas y sin sus personajes.
  - Invitación con enlace: el DM la comparte por WhatsApp; al abrirla se entra directo a la mesa (sin escribir el código).
  - Sala de la mesa: quién está conectado (presencia en tiempo real), historial de tiradas en grande y, para el DM, PG y CA de todos.
  - Orden de iniciativa: todos tiran, la app ordena y el DM marca el turno actual (visible para todos).
  - Botón "Unirse a la llamada": el DM pega el enlace de llamada de WhatsApp y todos entran con un toque.
- Hecho: efecto de crítico y pifia (src/ui/dice/CritEffect.tsx). Cuando TU d20 saca 20 natural: estallido dorado "¡Crítico!" con chispas y vibración; 1 natural: viñeta roja, grieta, "Pifia" que cae y sacudida de pantalla. Espera a que termine la animación del dado; con "menos movimiento" del sistema solo sale el texto.
- **Bestiario del SRD** (antes del lanzamiento): monstruos del SRD 5.1 (texto oficial en español del PDF) y del SRD 5.2.1 (nuestra traducción), CC-BY-4.0. Solo los del SRD (no hay contemplador, azotamentes, etc.).
  - Hecho (lote 1): los 317 monstruos de 2014 con texto oficial. Página /bestiario (en Modo DM está en la barra; en Jugador, botón en Catálogo), se descarga aparte (~90 KB comprimido). Buscar sin acentos, filtrar por tipo y desafío, ficha estilo manual con botones para tirar ataques, daños, PG, pruebas e iniciativa (tiradas locales), y "Agregar a la iniciativa" (con "Cuántos") en las mesas que diriges.
  - Cómo se genera: `python3 scripts/srd/build_monsters.py fuentes/SRD_CC_v5.1_ES.pdf /tmp/srd-db` → src/content/srd/data/monstruos-srd.json (parser: scripts/srd/parse_monstruos_srd51_es.py; ids en inglés emparejados con 5e-bits por características y PG).
  - Hecho (requiere supabase/iniciativa-3.sql): enemigos del bestiario en la iniciativa. Guardan su monstruo (monster_id) y sus PG en table_initiative_hp (solo los ve el DM). En la mesa: chip "PG 4/7" con Daño/Curar, barra roja, "Derrotado" tachado en 0, botón "Ficha" que abre la ficha completa (se carga aparte) y tira sus ataques en la mesa; interruptor "Tiradas de los enemigos: Ocultas / A la vista" (se recuerda en el navegador). "Agregar enemigos" a mano también acepta PG. Arreglo: alcances "24/96 m" ↔ "80/320 pies".
  - Hecho: a quién ataca cada enemigo (src/models/targeting.ts). En la ficha del enemigo: "Ataca a" (jugadores del orden, con su CA) o "Al azar" con un dado repartido parejo (4 jugadores → 1d8: 1–2, 3–4, 5–6, 7–8; 2 → 1d6 nones/pares; sin dado parejo, 1dN). La tirada respeta Ocultas/A la vista. Los ataques llevan "→ objetivo" en la etiqueta y dicen si impactan contra su CA (20 natural siempre, 1 nunca).
  - Hecho (requiere supabase/danio.sql): daño automático. El DM manda daño (tabla table_damage) desde la ficha del enemigo (tras tirar daño con objetivo: Completo / Mitad / Nada) o desde "El grupo" (botón Daño, para trampas o hechizos). La app del jugador lo recibe en vivo o al abrirse (src/ui/damage/damageFeed.ts), lo "reclama" (para no aplicarlo dos veces si tiene dos aparatos), lo resta de la hoja con applyDamage (PG temporales primero, salvaciones de muerte si ya estaba en 0) y muestra un aviso con Ver hoja / Deshacer. Si el personaje no está en ese aparato, lo aplica el aparato que sí lo tenga.
  - Hecho (requiere supabase/danio-enemigos.sql): los jugadores dañan a las criaturas del DM sin ver sus PG. "Dañar a una criatura" en la iniciativa de la mesa y en la hoja (Combate) durante el combate, con "Usar mi último daño" (src/ui/damage/lastDamage.ts). La función player_damage_enemy baja los PG en el servidor y deja un registro (table_enemy_hits) que solo ve el DM, en vivo: "Valerius le hizo 9 a Goblin 1 · PG 7 → 0 ¡Derrotado!".
  - Hecho (requiere supabase/hechizos-combate.sql) — fase "Combate automático", partes 1 y 2:
    - Hechizos en combate: al lanzar un hechizo con daño o curación, si el personaje está en una mesa con combate, sale "¿A quién le cae? / ¿A quién curas?" (src/ui/combat/SpellTargets.tsx, con useLinkedCombat). Sin salvación: daño directo a una o varias criaturas (player_damage_enemy). Curación: a ti (se aplica en tu hoja) o a compañeros (player_heal_ally → table_damage con kind 'healing'; su app la suma sola).
    - Salvaciones de las criaturas: si el hechizo pide salvación, el jugador "pide la salvación al DM" (table_save_requests). Al DM le aparece en la iniciativa "Salvaciones que piden tus jugadores" con el bonificador de cada criatura (del bestiario, editable); "Tirar salvaciones" tira con el modo Ocultas/A la vista, aplica completo/mitad/nada a los PG y le manda al jugador solo quién pasó y quién no (sin PG).
  - Hecho (requiere supabase/salvaciones-jugadores.sql) — parte 3: el DM pide salvaciones a los jugadores (table_player_saves). Desde la Ficha de una criatura, cada acción que pide salvación tiene "Pedir salvación (DES CD 21)" con la CD, la mitad y el daño ("Tirar daño 18d6") ya puestos (parseActionSave); para trampas, "Pedir salvación a jugadores" en la iniciativa. Al jugador le aparece encima de todo "¡Tira salvación de Destreza! CD 21" (src/ui/damage/SavePrompts.tsx) con Normal/Ventaja/Desventaja y su bonificador; la app calcula si la superó, resta el daño (completo/mitad/nada) con aviso y Deshacer, y el DM ve el resultado en vivo en "Salvaciones de tus jugadores".
  - Hecho (requiere supabase/estados-y-xp.sql) — partes 4 y 5, con lo que termina la fase de combate automático:
    - Concentración automática (src/ui/damage/concentration.ts): si el personaje se concentra y recibe daño (del DM, de una salvación o escrito a mano en Combate), le sale "¡Mantén la concentración! CD X" (10 o la mitad del daño; en 2024, máximo 30). Si falla, cae a 0 PG o queda incapacitado/aturdido/paralizado/petrificado/inconsciente, pierde el hechizo (con Deshacer). En la iniciativa, el DM ve la etiqueta "Concentración".
    - Estados: botón "Estados" del DM en cada fila de la iniciativa. A una criatura se le guardan en table_initiative.conditions (los ve toda la mesa); a un jugador se le mandan por table_damage (kind condition_add/condition_remove) y su app los pone en su hoja, con aviso y Deshacer. "Pedir salvación" tiene "Si falla, queda" (se llena solo desde el texto de la acción con conditionFromText, p. ej. Mordisco de araña → Envenenado).
    - XP: "Terminar combate" abre EndCombatPanel (lazy, trae el bestiario): suma la XP de las criaturas marcadas (las de 0 PG ya vienen marcadas), la reparte en partes iguales y la da como recompensa (table_awards) antes de borrar la iniciativa.
  - SIGUIENTE FASE: "Pulido del combate" (acordada el 20 dic 2026, en este orden):
    - Paso 1 (hecho el 22 dic 2026): la causa era el orden: las salvaciones se pidieron antes de tirar el daño (la tirada de daño quedó después en el registro), así que salieron sin daño. Ahora "Tirar daño y pedir salvación" tira el daño solo si falta (una tirada para todos los objetivos) y lo borra después de pedirla. Si una salvación ya salió sin daño, en "Salvaciones de tus jugadores" (src/ui/pages/tables/PlayerSaveResults.tsx, agrupadas por petición) el DM escribe el daño y "Aplicar" manda completo a quien falló y la mitad o nada a quien la superó. Las 3 tiradas de Ullr eran 3 peticiones distintas (el panel quedó abierto), no un error del reclamo. Si algo falla al tirar, el jugador ve un aviso.
    - Paso 2, primera parte (hecho el 22 dic 2026): la mesa del DM tiene pestañas "Combate" (el grupo, la iniciativa y las tiradas) y "Mesa" (llamada, invitar, jugadores, recompensas, ajustes); se recuerda con ?vista=combate|mesa y sin jugadores abre en Mesa. Dentro de la iniciativa: "Agregar criaturas del bestiario" (src/ui/pages/tables/MonsterPicker.tsx, lazy) con buscador y filtros (tipo, tamaño, se mueve: vuela/nada/trepa/excava, desafío desde-hasta), la ficha completa, "Cuántos" (los nombres siguen la numeración: Goblin 3 si ya hay 2) y "Una sola iniciativa para todos". Medidor de dificultad (src/models/encounter.ts): 2014 con umbrales por nivel y multiplicador por cantidad; 2024 con presupuesto por personaje; mesas "mixtas" usan 2014. Muestra cómo quedaría el encuentro antes de agregar. 
    - Paso 2, segunda parte (hecho el 24 dic 2026; requiere supabase/encuentros.sql): "Encuentros preparados" en la pestaña Combate (src/ui/pages/tables/EncountersPanel.tsx, lazy; tabla table_encounters solo del DM). El DM arma encuentros con nombre, notas privadas y criaturas (el mismo buscador en modo "Agregar al encuentro", con −/+ por criatura y medidor de dificultad), los guarda y "Correr" los mete a todos a la iniciativa (cada grupo con una sola iniciativa; helper addMonstersToInitiative en initiativeApi). "Reanudar" no hace falta: la iniciativa ya vive en Supabase y sigue ahí hasta "Terminar combate". Pendiente menor: registro único de combate (hoy las tiradas ya salen en "Tiradas de la mesa" con su desglose).
    - Limpiar historial (requiere supabase/limpiar-historial.sql): botón "Limpiar" en "Salvaciones de tus jugadores" y en "Golpes de los jugadores"; también se limpia solo al terminar el combate. Borra en la nube las salvaciones ya tiradas o canceladas (las pendientes se quedan) y los golpes; sin el SQL solo se esconden hasta recargar.
    - Paso 3 (hecho el 24 dic 2026): la pestaña Combate del jugador ya tenía iniciativa, "Golpear a una criatura", PG, estados, salvaciones contra la muerte, ataques y recursos; ahora también "Hechizos" (src/ui/components/CombatSpellsPanel.tsx): espacios que quedan por nivel y de pacto, "Concentrado en X · Terminar", y los hechizos listos para lanzar (trucos, preparados y siempre preparados; si ninguna clase prepara, todos los conocidos), con "Solo los que tiran dados". "Lanzar" gasta el espacio, permite deshacer y abre las tiradas con "¿A quién le cae?" igual que en Hechizos. slotOptions se movió a src/ui/spells/slotOptions.ts para compartirlo.
    - Paso 4 (hecho el 24 dic 2026): velocidad. Antes, lo que el DM veía de un jugador pasaba por: cambio → esperar 3 s → sincronizar todo → base de datos → aviso a la mesa → esperar 0.8 s → recargar todos los personajes (5–7 s en total). Ahora: (1) atajo en tiempo real (src/cloud/combatLive.ts): cuando cambian los PG, PG temporales, estados, salvaciones contra la muerte o la concentración de un personaje ligado a una mesa (dmTable), su app manda un mensaje directo (broadcast de Supabase Realtime, canal combate-vivo:<mesa>) y la mesa del DM lo aplica al momento en PartyPanel e iniciativa; la sincronización normal confirma después; (2) la sincronización espera 1.5 s en vez de 3 s; (3) la mesa del DM recarga a los 0.3 s en vez de 0.8 s. Nota: los mensajes directos no pasan por las reglas de la base de datos (solo llevan PG y estados); lo que manda sigue siendo lo guardado. Con esto termina la fase "Pulido del combate".
    1. Errores: (a) una salvación pedida por el DM no restó daño ni calculó la mitad (Alce gigante, Carga 2d6 = 9, CD 14 FUE; Ullr pasó con 16/14/19 y debía recibir 4). Lo más probable: se tocó "Pedir salvación" antes de "Tirar daño" y la petición salió sin daño; revisar amount/damage_taken en table_player_saves. Arreglo: al pedir la salvación, tirar el daño solo si aún no está tirado. También revisar que el jugador tenga la versión nueva y que el personaje esté en ese aparato. (b) La misma salvación se tiró 3 veces: cada petición debe tirarse una sola vez.
    2. Pestaña "Combate" del DM: elegir la mesa una vez y tener todo junto (iniciativa y turno, buscador del bestiario para agregar criaturas sin salir, fichas con PG/ataques/salvaciones, estado de cada jugador con PG/estados/concentración, peticiones de jugadores, golpes y terminar combate con XP).
    3. Sección "Combate" del jugador: todo en un lugar (PG, estados, concentración, salvaciones contra la muerte, iniciativa y su turno, ataques, golpear criatura y, si es lanzador, hechizos con espacios de conjuro y objetivos).
    4. Velocidad jugador ↔ DM: hoy lo que el DM ve del jugador depende de subir la hoja completa a la nube (con espera antes de subir). Usar mensajes directos en tiempo real de Supabase (broadcast) en paralelo al guardado y mostrar los cambios al instante en el propio aparato; meta: menos de un segundo.
  - Lo que sigue está ordenado en "Plan en 8 fases" (más abajo).
  - Pendiente: bestiario 2024 (341 monstruos por traducir, por lotes).
  - Idea pendiente: imágenes en el bestiario (Midjourney): primero 14 por tipo de criatura, luego 40–60 de los monstruos más usados; cargadas solo al abrir la ficha.
  - Siguiente: 2024 por lotes (341 monstruos del SRD 5.2.1, traducidos en scripts/srd/monstruos-2024/*.json con los campos de src/content/srd/monsters.ts; en 2024 la iniciativa viene escrita y hay "Acciones adicionales").
- **Paquetes compartidos en la mesa** (antes del lanzamiento): el DM importa un paquete en la mesa y todos sus miembros ven esos hechizos (y dotes) mientras pertenezcan a ella; se guarda en Supabase con reglas de mesa. Los paquetes también deben poder traer dotes.
- 17: lanzamiento: borrar cuenta, política de privacidad, términos, reporte de errores, TWA para Play Store, prueba cerrada, lanzar gratis.
  - Va al final del plan (pedido por Jorge el 18 dic 2026), después de todo lo demás.
  - Dos versiones (decidido el 18 dic 2026): pública en Play Store con solo SRD (CC-BY); privada para Jorge y sus amigos con el contenido de sus manuales en paquetes privados en Supabase (solo los ve su grupo, por reglas de acceso), nunca en el código ni en el repo público. Es la misma app: no se mantienen dos códigos.
  - Antes de lanzar: revisar el diseño con Unslop (skill de Claude, github.com/heydamir/unslop) para que las pantallas no se vean "hechas por IA". Ojo: el estilo morado/negro con dorado es elegido a propósito; se conserva.
- 18: Pro e internacional: Google Play Billing, diseños por clase, imagen de perfil con IA (de pago, en servidor), inglés.
  - (Movido a la fase 6, Rediseño visual) Antes del rediseño: instalar en Claude Code las skills Modern Web Guidance (github.com/GoogleChrome/modern-web-guidance) y Unslop (github.com/heydamir/unslop). Pedírselo a Jorge en ese momento y explicarle paso a paso cómo instalarlas.
  - Dados Pro (pedido por Jorge el 18 dic 2026): diseños diferentes para los dados (materiales como metal, cristal, piedra o hueso; dados a juego con la clase; cada jugador elige los suyos y la mesa los ve).
  - Diseños por clase (idea de Jorge, con arte de Midjourney): encabezado ilustrado por clase, paleta de colores por clase, adornos en esquinas y separadores con motivos de la clase, emblema en la tarjeta. Unas 4 imágenes por clase (~50), cargadas solo al abrir un personaje de esa clase. Además, botón "Hoja para imprimir": PDF ilustrado por clase con los datos llenos (estilo hoja ilustrada). Arte original: no copiar hojas de otros ilustradores ni poner nombres de artistas en los prompts.

## Plan en 8 fases (acordado el 22 dic 2026)

1. **Pulido del combate** (la siguiente; detalle en "SIGUIENTE FASE" arriba).
   - Pestaña Combate del DM con ideas de D&D Beyond: preparar encuentros antes de jugar y luego "Correr"/"Reanudar"; dificultad del encuentro según el grupo (fácil/medio/difícil/mortal con la XP de los monstruos); filtros del bestiario (tamaño, tipo, desafío desde-hasta, vuela/nada); iniciativa de monstruos en grupo (opcional); un solo registro de combate con desglose por dado, plegable.
2. **Bestiario completo**: bestiario 2024 (341 criaturas del SRD 5.2.1, por lotes) e imágenes del bestiario con Midjourney (14 por tipo de criatura, luego 40–60 de los más usados; se cargan solo al abrir la ficha).
   - Bestiario 2024, terminado (26 dic 2026): scripts/srd/build_monsters_2024.py lee /tmp/srd-db (5e-bits, src/2024/en/5e-SRD-Monsters.json; clonar https://github.com/5e-bits/5e-database.git) y junta los 2024 con los 2014 en monstruos-srd.json (no hace falta el PDF). Traduce solo con plantillas lo de formato fijo (tamaño, tipo, CA, PG, velocidad, sentidos, idiomas comunes, "Tirada de ataque…: +X a impactar", "Impacto:", "Tirada de salvación de X CD N: …", "Fallo:", "Éxito: la mitad del daño.", "{X} realiza N ataques de Y", lista de conjuros con nombres del catálogo 2024) y pasa pies a metros. Lo demás va en scripts/srd/monstruos-2024-traducciones/lote-NN.json (nombres [nombre, referencia], referencias "el dragón", textos inglés→español con {X} en lugar de "the dragon"). Un monstruo entra solo cuando todo su texto está traducido. Lote 1 (aboleth, dragones adultos y ancestrales, elemental de aire, alosaurio, armadura/espada/alfombra animadas, ankheg, anquilosaurio, simio, arquelón, archimago, asesino): 52 de 341 listos. Lotes 2 y 3 (26 dic 2026, de "Awakened Shrub" a "Giant Seahorse"): 143 de 341. Lote 4 (hasta "Kraken"): 193 de 341. Lotes 5, 6 y 7 (26 dic 2026, de "Lamia" a "Zombie"): 341 de 341, bestiario 2024 completo. La mula de 5e-bits traía rasgos de pulpo: se corrige con FIXES dentro del script. Para comprobar que no falta nada: python3 scripts/srd/build_monsters_2024.py /tmp/srd-db --pendientes 30 (escribe /tmp/pendientes-2024.json). Siguiente: imágenes del bestiario (Midjourney).
3. **Pendientes chicos** (ver "Pendientes pequeños") + **menú de subclases**: lista con las subclases disponibles para la clase, al tocar una se ve su descripción y rasgos por nivel, botón "Elegir esta subclase"; en la hoja y en el asistente de subir de nivel. El SRD trae una sola subclase por clase: también salen las de los paquetes, y queda "Otra (escribir a mano)" (solo etiqueta, sin cálculos).
   - Menú de subclases, hecho (26 dic 2026): src/ui/components/SubclassPicker.tsx en Detalles (botón "Elegir"/"Cambiar" junto a Subclase, y "Quitar la subclase") y en el asistente de subir de nivel. Al tocar una se ven su descripción y sus rasgos por nivel. Las opciones salen de src/content/subclassOptions.ts (la del SRD primero y luego las de los paquetes, misma clase y edición). Los paquetes JSON aceptan "subclases": [{clave, nombre, clase, edicion, descripcion, otros_nombres, rasgos: [{nivel, nombre, descripcion}]}] (la plantilla JSON trae un ejemplo; el CSV sigue siendo solo de hechizos). Se guardan en la tabla local "subclasses" (Dexie versión 10) y se sincronizan con custom_subclasses: hay que correr supabase/subclases.sql (si falta, lo demás se sincroniza igual y sale el aviso "Subclases: …"). Los rasgos de la subclase de un paquete salen completos en Rasgos y sustituyen el aviso genérico de su nivel.
4. **Paquetes compartidos en la mesa** (ver arriba) + **subclases personalizadas con cálculos**: asistente paso a paso con orden fijo (datos básicos y clase; rasgos por nivel; qué hace cada rasgo elegido de listas: competencias, bonos a CA/ataque/daño/salvación, daño extra con dados y tipo, recursos con usos y descanso, hechizos siempre preparados, PG extra por nivel, "otro efecto" solo texto con botón de tirar; vista previa). Se guardan igual que las del SRD y van en paquetes privados. Después: plantilla en hoja de cálculo y el mismo formato para dotes, trasfondos y especies.
5. **Mapas**: (1) mapa de batalla compartido: imagen subida o generada, cuadrícula de 5 pies, fichas de jugadores y criaturas ligadas a la iniciativa (PG, estados, turno), movimiento en tiempo real; (2) generador automático con semilla (mazmorras, cuevas, exteriores) dibujado con el estilo de Grimorio, sin IA y sin internet; (3) niebla de guerra, marcador y medir distancias/áreas de hechizos. Comprimir imágenes (Supabase gratis: 1 GB).
6. **Rediseño visual**: que la app no parezca hecha con IA. Primero instalar Modern Web Guidance y Unslop (explicarle a Jorge paso a paso), luego revisar pantalla por pantalla y agregar detalles con personalidad (ilustraciones, adornos de fantasía, textos como habla un DM). Se conserva el morado/negro con dorado.
7. **Pro** (ver etapa 18): diseños de hoja por clase, hoja ilustrada en PDF, dados Pro, pagos, imagen de perfil con IA, inglés.
   - Modelo acordado: lo gratis sirve para jugar completo (hojas 2014/2024, dados 3D, SRD, bestiario, mesas con combate automático; límite razonable, p. ej. 5 personajes y 1 mesa como DM). Pro = lo que luce (hojas por clase, dados Pro, PDF ilustrado) y lo que ahorra trabajo (sin límites, encuentros guardados y dificultad, mapas avanzados, paquetes compartidos). El DM con Pro beneficia a toda su mesa. Lo Pro se ve en la mesa (dados y hojas que ven los amigos). Prueba gratis (p. ej. 7 días) y vista previa. Compras sueltas además de la suscripción. Sin anuncios. Imagen con IA por créditos. Precios de ejemplo: 39–49 MXN/mes, ~349 MXN/año, dados sueltos 15–29 MXN. La Pro queda lista aquí y se activa en el lanzamiento (los pagos solo funcionan en Play Store).
8. **Lanzamiento** (etapa 17, al final de todo). Términos: cada usuario es responsable de lo que escribe o importa, forma de quitar contenido si lo reclaman; la app se presenta como "compatible con la 5.ª edición" (sin usar la marca D&D) con el crédito del SRD; los paquetes siempre privados (nada de mercado público).

## Pendientes pequeños

- Instalar Node 22 LTS en la PC de Jorge.
- Vientoalto: ligarlo al Brujo del catálogo y repartir los bonos del trasfondo.
- Revisar los textos del SRD en español.
- Limitación conocida: la CON del trasfondo 2024 no se suma a los PG iniciales.
