/* ══════════════════════════════════════════════════════════════
   i18n — hand-written Spanish for the APP SHELL (chrome that's on
   screen every session: header, nav rail, tool popups, the skills
   checklist, buttons/footer). Long-form module/lesson CONTENT is
   NOT in this table, but it is hand-translated too — Google
   Translate is gone. Module content carries `_es` twins read
   through tf() in app.js, the Song Journey pages carry data-es
   attributes swapped by tabs/journey.js, and the games arcade and
   Listening Coach use the t() keys below. All of it is
   hand-written Spanish.

   Self-contained, no dependency on app.js — loaded before app.js,
   fab-tools.js, and tuner.js on every page that uses it (index.html
   and every tabs/*.html Song Journey page, for the shared tool
   popups). Exposes: t(key, params), setLang(lang), getLang(),
   tSetLabel(label), applyI18n(root).

   ── HOW TO ADD A NEW SHELL STRING (read this before adding one) ──
   1. Add the key to I18N below, in BOTH en and es, in the same edit.
      Never leave a string English-only "to translate later" — that's
      exactly how the two languages drift out of sync.
   2. Reuse a GLOSSARY term if the string uses one of the recurring
      pedagogy words (module/set/station/skill/etc.) — don't invent a
      second Spanish word for a concept that already has one.
   3. Static HTML: add data-i18n="your.key" to the element (or a child
      <span> if the element has other non-text children, e.g. an
      icon, so applyI18n's textContent swap can't clobber them). For
      an attribute (aria-label/title/placeholder), use
      data-i18n-attr="attr:key;attr2:key2" on the same element. For a
      value containing markup (e.g. an inline <strong>), use
      data-i18n-html="your.key" instead of data-i18n.
   4. Dynamic strings built in app.js/fab-tools.js/tuner.js: call
      t('your.key', {param: value}) and wrap the result the same way
      (data-i18n + optionally data-i18n-params='{"param":value}' as a
      JSON attribute) so a later language switch can recompute it in
      place — most shell HTML is built once and never rebuilt, so
      without this tagging a switch to Spanish would leave it stuck
      in whatever language it was first drawn in.
   5. translate="no" is added AUTOMATICALLY by applyI18n to anything
      it touches — you never need to write it by hand. The site no
      longer runs Google Translate (every layer is hand-translated);
      the marker only stops a browser's own built-in page translator
      from re-translating text that is already in Spanish.
   6. There is no human bilingual reviewer, and no generated EN/ES
      review sheet — translations-review.md was deleted 2026-07-23
      and stays gone (it drifted out of date the moment a key was
      added). The QA gate is a careful pass against the glossary
      below at write time. This file IS the final Spanish.
   ══════════════════════════════════════════════════════════════ */
(function(){

  /* ── GLOSSARY — one fixed Spanish term per recurring pedagogy word.
     If a new string uses one of these concepts, reuse the term here
     rather than picking a fresh synonym.
       module              → módulo
       set (a practice set) → unidad
       station              → estación
       skill                → destreza
       chord                → acorde
       strum (noun/verb)    → rasgueo / rasguear
       fret                 → traste
       pick (plectrum)      → púa
       lap (one full pass)  → vuelta
       "Level up"           → "Sube de nivel"
       "You've got it when" → "Lo tienes cuando"
       "I've got it!"       → "¡Ya lo tengo!"
       BPM / Auto           → kept as-is (already the common usage)
       riff (short repeated musical phrase) → riff (kept — common loanword
                                               in Spanish guitar teaching)
       drill (a short exercise you repeat)  → ejercicio
       Song Journey (the tabs/*.html pages) → Recorrido de la canción
       layer (of a Song Journey song)       → capa
       Stuck?  (hint fold)                  → "¿Atascado?"
       body (of the guitar)                 → cuerpo
       neck                                 → mástil
       headstock                            → clavijero
       tuning peg                           → clavija
       nut (top of the neck, not a capo)    → cejuela
       saddle                               → selleta
       bridge                               → puente
       fretting hand                        → mano de trastear
       picking hand                         → mano de pulsar
       sight-read / sight-reading           → leer a primera vista / lectura
                                               a primera vista
       root (of a chord)                    → raíz
       home note (of a key, i.e. tonic)     → nota base
       vamp (short repeated chord pattern)  → vamp (kept — no clean one-word
                                               Spanish equivalent, same
                                               treatment as "riff")
       chug (short muted punchy strum)      → chug (kept, same reasoning)
       boom-chick (split-strum counting mnemonic) → boom-chick (kept as-is,
                                               it's onomatopoeia, not a word)
       beat                                 → tiempo
       bar / measure                        → compás
       barre (guitar technique)             → cejilla
       resolve / resolution (dominant→tonic pull) → resolver / resolución
       backbeat / offbeat ("+", or accenting beats 2&4) → contratiempo
       chop (muted punchy reggae upstroke)  → picoteo (noun) / picar (verb)
       groove (steady rhythmic feel)        → groove (kept — same loanword
                                               treatment as riff/vamp/chug)
       double-stop (two notes played together) → doble nota / dobles notas
       sub-barre (ring-finger mini-barre inside a → sub-cejilla
         full barre shape, e.g. the D·G·B strings)
       fingerpicking / fingerstyle          → fingerpicking / fingerstyle
                                               (kept — same loanword
                                               treatment as riff/vamp/chug)
       Travis picking (named technique)     → Travis picking (kept as-is)
       pinch (thumb+finger plucked together) → pellizco / pellizcar
       alternating bass                     → bajo alternante
       rest stroke / free stroke (classical → apoyando (toque de apoyo) /
         plucking technique)                  tirando (toque libre) — the
                                               authentic Spanish-origin terms
       capo (the physical device)           → capo (kept — distinct from
                                               "cejilla", the barre TECHNIQUE)
       octave shape (fretboard-mapping shortcut) → forma de octava
       B-string bump (the half-step tuning offset when → el desfase de la
         an octave shape crosses onto the B/high-e string) cuerda Si
       whole step / half step               → tono / semitono
       transpose / transposing              → transponer / transposición
       relative minor / relative major (relative key) → relativa menor /
                                               relativa mayor (la relativa)
       parallel minor                       → la paralela menor
       slash chord (G/B)                    → acorde con barra diagonal
                                               (site-wide; NOT "bajo alterno",
                                               which reads as alternating bass)
       thread song (core song threaded      → canción hilo (coined course
         through the whole course)             term, deliberate — mirrors
                                               the coined English; only
                                               where the English says
                                               "thread song")
       core song (Core, vs. Choice)         → canción principal / Principal
       power chord                          → acorde de potencia (never the
                                               English "power chord" inside
                                               Spanish — checks.mjs 1bp)
       top N strings (the N highest-pitched) → las N cuerdas más agudas
                                               (not "superiores" — "top" on a
                                               guitar is ambiguous)
       note names next to a string name     → note names stay letters, even
                                               beside a solfège string name:
                                               "F en la cuerda Mi grave"
       lick (short solo phrase)             → lick (kept — same loanword
                                               treatment as riff/vamp/chug)
       key (musical key, e.g. "key of C")   → tonalidad
       triad                                → tríada
       home chord (the tonic chord, e.g. the I) → acorde base (pairs with
                                               "home note" → "nota base")
       E-shape / A-shape (barre chord)      → forma de E / forma de A
       quick change (12-bar blues variant)  → cambio rápido
       comp / comping (backing chords while another solos) → acompañar /
                                               acompañamiento
       chorus (blues: one full 12-bar cycle) → ronda
       shuffle (rhythmic feel)              → shuffle (kept — same loanword
                                               treatment as groove/chug/vamp)
       chord family                         → familia de acordes
       diatonic                             → diatónico/a
       waltz (named 3/4 style/feel)         → vals
       downbeat (first/strongest beat of a bar) → tiempo fuerte
       fill (short extra run between main parts) → relleno
       roll (fingerpicked ascending run through a chord) → floreo
       performance song (the piece a student  → canción de interpretación
         prepares and plays start to finish)    (site-wide, Jonathan 2026-08-07.
                                               "showcase song" / "canción de
                                               presentación" and "la muestra"
                                               are both RETIRED — Module 12 was
                                               the last holdout. Module 4 does
                                               not name a performance song at
                                               all; choosing one is Module 12's
                                               job. Module 4 also drops the
                                               "performance practice" framing
                                               (2026-08-07) — it names the
                                               assessment, and a full-run
                                               mistake is "a full run" /
                                               "una pasada completa".)
  */
  const I18N = {
    // ── Header ──
    'header.title':    { en: 'Sequoia High School – Beginning Guitar', es: 'Sequoia High School – Guitarra para principiantes' },
    'header.find':     { en: 'Find', es: 'Buscar' },
    'header.signIn':   { en: 'Sign in with Google', es: 'Iniciar sesión con Google' },
    'header.signOut':  { en: 'Sign out', es: 'Cerrar sesión' },

    /* Teacher-set hold (teacher.js Manage view → app.js showPausedScreen).
       Deliberately says the work is safe: a student who reads "paused" as
       "deleted" panics, and the usual next move is a second Google account,
       which splits their progress across two docs for good. */
    'paused.title': { en: 'Your access is paused',
                      es: 'Tu acceso está en pausa' },
    'paused.body':  { en: 'Mr. Hoffman has put your account on hold. Talk to him in class and he can turn it back on.',
                      es: 'El Sr. Hoffman puso tu cuenta en pausa. Habla con él en clase y puede volver a activarla.' },
    'paused.safe':  { en: 'Nothing you have done is lost — all of your progress is saved and will be right where you left it.',
                      es: 'No se ha perdido nada de lo que hiciste — todo tu progreso está guardado y estará justo donde lo dejaste.' },
    /* An account the database does not let in (not @seq.org and not allowed
       by the teacher, 2026-11-13; app/boot.js showAccessScreen). One screen
       instead of the site. The student can ask once; the teacher answers in
       the console (Manage). */
    'access.title':     { en: 'This site is for Mr. Hoffman\'s guitar class',
                          es: 'Este sitio es para la clase de guitarra del Sr. Hoffman' },
    'access.body':      { en: 'This account is not a school account (@seq.org). Sign in with your school account, or ask your teacher to let this account in.',
                          es: 'Esta cuenta no es una cuenta de la escuela (@seq.org). Inicia sesión con tu cuenta de la escuela o pide a tu maestro que deje entrar a esta cuenta.' },
    'access.ask':       { en: 'Ask your teacher to let me in', es: 'Pedir a mi maestro que me deje entrar' },
    'access.asked':     { en: 'Your teacher has been asked. Check back later.',
                          es: 'Ya le pediste permiso a tu maestro. Vuelve a revisar más tarde.' },
    'access.checkAgain':{ en: 'Check again', es: 'Revisar otra vez' },
    'access.stillWaiting': { en: 'Not yet. Your teacher has not let this account in.',
                          es: 'Todavía no. Tu maestro no ha dejado entrar a esta cuenta.' },
    'access.declined':  { en: 'Your teacher did not let this account in. Sign out and use your school account.',
                          es: 'Tu maestro no dejó entrar a esta cuenta. Cierra sesión y usa tu cuenta de la escuela.' },
    'access.failed':    { en: 'That did not send. Check your connection and try again.',
                          es: 'No se envió. Revisa tu conexión e inténtalo otra vez.' },
    'access.signOut':   { en: 'Sign out or use another account', es: 'Cerrar sesión o usar otra cuenta' },
    'access.offline':   { en: 'You are offline. Connect to the internet, then press Check again.',
                          es: 'No tienes conexión. Conéctate a internet y luego presiona Revisar otra vez.' },
    'access.cantCheck': { en: 'Could not check right now. Press Check again in a moment.',
                          es: 'No se pudo revisar ahora. Presiona Revisar otra vez en un momento.' },
    'access.cantAsk':   { en: 'This account cannot send a request. Sign in with your school account.',
                          es: 'Esta cuenta no puede enviar una solicitud. Inicia sesión con tu cuenta de la escuela.' },
    /* The guest preview link (app/guest.js): a look-only visit by a secret link, no Google sign-in. */
    'guest.opening':    { en: 'Opening guest view…', es: 'Abriendo la vista de invitado…' },
    'guest.name':       { en: 'Guest', es: 'Invitado' },
    // The header's round letter: the first letter of guest.name, so a language switch changes it.
    'guest.initial':    { en: 'G', es: 'I' },
    'guest.bar':        { en: 'Guest view. Nothing you do here is saved.',
                          es: 'Vista de invitado. Nada de lo que hagas aquí se guarda.' },
    'guest.leave':      { en: 'Leave guest view', es: 'Salir de la vista de invitado' },
    'guest.retry':      { en: 'Try again', es: 'Intentar de nuevo' },
    'guest.closedTitle':{ en: 'This guest link is not open', es: 'Este enlace de invitado no está abierto' },
    'guest.closedBody': { en: 'It was turned off, it has ended, or it was copied wrong. Ask the person who sent it for a new link.',
                          es: 'Se apagó, ya terminó o se copió mal. Pide un enlace nuevo a la persona que te lo envió.' },
    'guest.offlineTitle':{ en: 'No internet connection', es: 'No hay conexión a internet' },
    'guest.slowTitle':  { en: 'The site did not answer', es: 'El sitio no respondió' },
    'guest.offline':    { en: 'Try again when you are back online.',
                          es: 'Inténtalo de nuevo cuando vuelvas a tener conexión.' },
    'guest.slowBody':   { en: 'Wait a moment, then try again.',
                          es: 'Espera un momento y vuelve a intentarlo.' },
    /* "Which class are you in?" — the one-time period tag (app.js
       maybeShowPeriodPicker). Periods 4 and 7 are the only two classes, so
       the two buttons are the whole question. The body line promises it is
       fixable, because the modal blocks the app and a student who thinks a
       wrong tap is permanent will tap nothing at all. */
    'period.title':        { en: 'Which class are you in?',
                             es: '¿En cuál clase estás?' },
    'period.body':         { en: 'Pick your class period. Your teacher can fix this later if you tap the wrong one.',
                             es: 'Elige tu periodo de clase. Tu maestro puede corregirlo después si tocas el que no es.' },
    'period.p4':           { en: 'Period 4', es: 'Periodo 4' },
    'period.p7':           { en: 'Period 7', es: 'Periodo 7' },
    'period.pCAS':         { en: 'CAS', es: 'CAS' },
    'period.wrongAccount': { en: 'Not you? Sign out', es: '¿No eres tú? Cierra sesión' },
    'period.failed':       { en: 'Could not save that. Check the internet connection and try again.',
                             es: 'No se pudo guardar. Revisa la conexión a internet e intenta de nuevo.' },

    'header.railToggleAria': { en: 'Open navigation menu', es: 'Abrir el menú de navegación' },
    'header.searchAria':     { en: 'Find it — search the whole site', es: 'Buscar — busca en todo el sitio' },
    // Tooltip on the Español button — it always names what the click DOES,
    // so in Spanish it offers the trip back to English.
    'header.translateTitle': { en: 'Translate to Spanish', es: 'Cambiar a inglés' },

    // ── Auth wall ──
    'auth.checking':      { en: 'Checking your sign-in…', es: 'Comprobando tu inicio de sesión…' },
    // Shown between "signed in" and the app appearing, in place of the sign-in
    // button — see setAuthWallChecking() in app.js.
    'auth.loading':       { en: 'Signed in — loading your progress…', es: 'Sesión iniciada: cargando tu progreso…' },
    // Shown instead of the two lines above when the page reloaded itself to pick
    // up a new version (service worker, app.js) — otherwise a routine update
    // replays the sign-in screens and reads as being signed in twice.
    'auth.updating':      { en: 'Updating to the newest version…', es: 'Actualizando a la versión más reciente…' },
    // The 20 s escape hatch under that line — there is no sign-in button during
    // the load, so this is the student's only way out of a stalled network.
    'auth.stalled':       { en: 'This is taking longer than usual — the network may be slow. Your work is safe.',
                             es: 'Esto está tardando más de lo normal — la red puede estar lenta. Tu trabajo está guardado.' },
    'auth.title':         { en: 'Welcome to Guitar Class', es: 'Bienvenido a la clase de guitarra' },
    'auth.body':          { en: 'Sign in with your school Google account to use the class site.',
                             es: 'Inicia sesión con tu cuenta de Google de la escuela para usar el sitio de la clase.' },
    'auth.fallbackTitle': { en: "Can't reach the sign-in service", es: 'No se pudo conectar con el servicio de inicio de sesión' },
    'auth.fallbackBody':  { en: "The sign-in service couldn't load on this network — a Wi-Fi or content filter may be blocking it. Try again or switch to a different network.",
                             es: 'El servicio de inicio de sesión no se pudo cargar en esta red — un filtro de Wi-Fi o de contenido podría estar bloqueándolo. Intenta de nuevo o cambia de red.' },
    'auth.tryAgain':      { en: 'Try again', es: 'Intentar de nuevo' },
    'auth.signInFailed':  { en: "Sign-in didn't work — make sure pop-ups are allowed and you're using your school Google account, then try again.",
                             es: 'El inicio de sesión no funcionó — asegúrate de permitir ventanas emergentes y de usar tu cuenta de Google de la escuela, luego intenta de nuevo.' },

    // ── Nav rail ──
    'nav.module':         { en: 'Module', es: 'Módulo' },
    'nav.thisSet':        { en: 'This set', es: 'Esta unidad' },
    'nav.prevSet':        { en: 'the previous set', es: 'unidad anterior' },
    'set.about':          { en: 'About this set', es: 'Sobre esta unidad' },
    'nav.comingSoonHtml': { en: 'This set\'s content will appear here when it\'s ready.<br>Check back soon!',
      es: 'El contenido de esta unidad aparecerá aquí cuando esté listo.<br>¡Vuelve pronto!' },
    // Shown via gateToast() when a module-N.js file never arrives (offline and
    // not precached, or blocked by a school content filter) — app.js bails back
    // to the module still on screen, and without this the click looked broken.
    'module.loadFailed':  { en: 'Couldn\'t load that module — check the internet connection and try again.',
      es: 'No se pudo cargar ese módulo — revisa la conexión a internet e inténtalo de nuevo.' },
    'nav.explore':        { en: 'Explore', es: 'Explorar' },
    // Renamed from "Practice" 2026-09-20 (left rail nav cleanup) — the label
    // wasn't saying what pressing it does (open the module picker, headed
    // "MODULE" right below). Only used here, so the value change is the
    // whole rename: id, onclick, routing all untouched.
    'nav.practice':       { en: 'Modules', es: 'Módulos' },
    'nav.games':          { en: 'Games', es: 'Juegos' },
    'nav.songs':          { en: 'Songs', es: 'Canciones' },
    // Kept: still the section heading atop My progress's Keep practicing
    // block (index.html) even though the standalone nav button retired
    // 2026-09-12 (Today-first work order, Phase 2, nav collapse).
    'nav.keepPracticing': { en: 'Keep practicing', es: 'Sigue practicando' },
    'nav.myProgress':     { en: 'My progress', es: 'Mi progreso' },
    // Renamed to "Today" 2026-09-11 (Today-first work order, Phase 1), then
    // back to "In-Class Activities" 2026-09-17 (Jonathan's call) — the key
    // stays the same both times, so the hash/deep-link/console-link wiring
    // built on it never moves.
    'nav.classActivities':{ en: 'In-Class Activities', es: 'Actividades de clase' },
    // Nav-row-only short label (2026-09-20, left rail nav cleanup) — the
    // rail button's text and title, so a 5-row single-column nav never
    // wraps. nav.classActivities above is unchanged everywhere else (the
    // page's own heading/aria-label, the console, the video-panel
    // breadcrumb) — this is deliberately a second key, not a value change
    // to the first, so those keep the fuller phrase.
    'nav.classActivitiesNav': { en: 'In class', es: 'En clase' },
    'nav.moduleReview':   { en: 'Module review', es: 'Repaso del módulo' },
    'nav.setN':           { en: 'Set {n}', es: 'Unidad {n}' },
    // The room's B/C station rotation retired in 2026-08: one group is with the
    // teacher, one is on the site, so a set is a single linear work block. These
    // two label the one rail button that opens it. nav.lessonSub is only the
    // fallback — lessonSubLabel() normally mirrors the set's own wording.
    'nav.lessonTitle':    { en: 'The lesson', es: 'La lección' },
    'nav.lessonSub':      { en: 'Watch · Listen · Practice', es: 'Mira · Escucha · Practica' },
    'nav.checklistTitle': { en: 'My skills checklist', es: 'Mi lista de destrezas' },
    'nav.checklistSub':   { en: 'Track what you can do', es: 'Lleva el registro de lo que ya sabes hacer' },
    'nav.previewNoteHtml':{ en: '<strong>Preview mode</strong> — set locks are off for you. Students still see them.',
                             es: '<strong>Modo de vista previa</strong> — los bloqueos de unidades están desactivados para ti. Los estudiantes todavía los ven.' },
    // Rail landmarks, tooltips and screen-reader-only labels (index.html)
    'nav.railAria':       { en: 'Course navigation', es: 'Navegación del curso' },
    // Rail collapse control — the label says what pressing it DOES, and
    // flips with the button (toggleRailCollapsed in app.js re-points the
    // data-i18n-attr as well, so a later language switch still resolves).
    'nav.railCollapse':   { en: 'Narrow the menu', es: 'Angostar el menú' },
    'nav.railExpand':     { en: 'Widen the menu', es: 'Ensanchar el menú' },
    'nav.chooseModule':   { en: 'Choose module', es: 'Elige un módulo' },
    'nav.moduleGoalTitle':{ en: 'Finish all skills to complete this module',
                             es: 'Termina todas las destrezas para completar este módulo' },
    // Rail module-goal tooltip once every skill is got-it — {n} is the module number.
    'nav.moduleComplete': { en: 'Module {n} complete!', es: '¡Módulo {n} completo!' },
    'nav.moduleProgAria': { en: 'Module skills progress', es: 'Progreso de destrezas del módulo' },
    // aria-valuetext on the rail module progress bar — {done}/{total} skills got-it.
    'nav.moduleProgValue':{ en: '{done} of {total} skills', es: '{done} de {total} destrezas' },
    'nav.setsGroupAria':  { en: 'Sets in this module', es: 'Unidades de este módulo' },
    'nav.gamesScreenAria':{ en: 'Guitar games', es: 'Juegos de guitarra' },
    // The arcade's own title in its top bar (index.html .games-logo).
    'nav.gamesLogo':      { en: 'Guitar Games', es: 'Juegos de guitarra' },

    // ── Skill status / checklist ──
    'skill.stillWorking':      { en: 'Still working on it', es: 'Todavía lo estoy practicando' },
    'skill.gotIt':             { en: "I've got it!", es: '¡Ya lo tengo!' },
    'skill.stillLearning':     { en: 'Still learning', es: 'Todavía aprendiendo' },

    // ── Listening Coach check-off gate (soft: student can always override) ──
    'gate.title':              { en: 'Let the Coach hear it first', es: 'Deja que el Entrenador lo escuche primero' },
    'gate.body':               { en: 'The Listening Coach hasn\'t passed you on this one yet. The top line of its report needs to show 💪 or 🌟. Play it into the mic first — it only takes a minute.',
                                 es: 'El Entrenador de Escucha todavía no te ha aprobado en esto. La primera línea de su reporte tiene que mostrar 💪 o 🌟. Tócalo al micrófono primero — solo toma un minuto.' },
    'gate.practice':           { en: 'Practice it now', es: 'Practicarlo ahora' },
    'gate.markAnyway':         { en: 'Mark it anyway', es: 'Marcarlo de todos modos' },
    'gate.closeAria':          { en: 'Close', es: 'Cerrar' },

    // ── Activity gate (Today-first work order, Phase 1) — toast shown when a
    // gated student's hash is rewritten back to Today (routeExploreHash). ──
    'gate.activityFirst':      { en: 'Finish today\'s activity first.',
                                 es: 'Primero termina la actividad de hoy.' },

    // ── Shuffle-deck check-off gate (soft: student can always override) ──
    'dgate.title':             { en: 'Prove it with the deck', es: 'Demuéstralo con el mazo' },
    'dgate.body':              { en: 'This skill has its own shuffle deck. Get 9 of 10 within the time limit, then press Check this skill off. Run the deck first; it takes less than a minute.',
                                 es: 'Esta destreza tiene su propio mazo de cartas. Saca 9 de 10 dentro del límite de tiempo y luego pulsa «Marcar esta destreza». Corre el mazo primero; toma menos de un minuto.' },
    'dgate.goto':              { en: 'Take me to the deck', es: 'Llévame al mazo' },

    // ── In-Class Activities (teacher-curated, day-specific work) ──
    'ca.empty':                { en: 'Nothing here yet — activities will appear when your class does them.',
                                 es: 'Todavía no hay nada aquí — las actividades aparecerán cuando tu clase las haga.' },
    // The link a teacher posts ('#class-activities/ca-15') pointed at
    // something not published yet, or was mistyped — the page opened anyway,
    // so this heads the archive rather than replacing it.
    'ca.linkMissing':          { en: 'That link points to an activity that isn’t posted yet. Everything your class has done is below.',
                                 es: 'Ese enlace apunta a una actividad que todavía no está publicada. Abajo está todo lo que tu clase ya hizo.' },
    // The teacher's account only (caPeekNoteHtml): a direct link opened a
    // card students can't see, and this says why. A student following the
    // same link gets ca.linkMissing instead.
    'ca.peekArchived':         { en: 'Not published (archived): students can’t see this.',
                                 es: 'No publicada (archivada): los estudiantes no la pueden ver.' },
    'ca.peekUnplaced':         { en: 'Not published (not on the board yet): students can’t see this.',
                                 es: 'No publicada (todavía no está en el tablero): los estudiantes no la pueden ver.' },
    'ca.peekHidden':           { en: 'Not published (Hidden): students can’t see this.',
                                 es: 'No publicada (oculta): los estudiantes no la pueden ver.' },
    'ca.peekSomeStudents':     { en: 'Given to some students only: the rest of the class can’t see this.',
                                 es: 'Solo para algunos estudiantes: el resto de la clase no la puede ver.' },
    'ca.peekLater':            { en: 'Not published until {date}: students can’t see this yet.',
                                 es: 'No publicada hasta {date}: los estudiantes todavía no la pueden ver.' },
    'ca.peekNoDate':           { en: 'Not published (no date yet): students can’t see this.',
                                 es: 'No publicada (todavía sin fecha): los estudiantes no la pueden ver.' },
    /* The heading over each module's block of activities on Today
       (renderClassActivities). {mod} is the module's own display name, taken
       from MODULE_MANIFEST and never retyped here — same wording pattern as
       review.doneNext. Cards the teacher hasn't placed in a module yet get
       no heading at all rather than an invented one. */
    'ca.moduleHead':           { en: 'Module {n} — {mod}', es: 'Módulo {n} — {mod}' },
    'ca.markComplete':         { en: 'Mark complete', es: 'Marcar como completado' },
    // Toast after Mark complete — the card closes and the page goes to the
    // top (caToggleComplete, navigability round 2).
    'ca.doneNextToast':        { en: 'Marked complete. Your next activity is at the top.', es: 'Marcada como completada. Tu siguiente actividad está arriba.' },
    'ca.doneAllToast':         { en: 'Marked complete. All activities are done.', es: 'Marcada como completada. Todas las actividades están hechas.' },
    'ca.completed':            { en: 'Completed ✓ — tap to un-mark', es: 'Completado ✓ — toca para desmarcar' },
    /* The page's three groups, named by Jonathan 2026-09-23 (navigability
       round 2): "Today's activity" (the hero tag, ca.startHere), "Unfinished
       activities" and "Completed activities". They replaced Still to do /
       Older / Earlier — near-synonyms (EN "Older" vs "Earlier", ES
       "Anteriores" vs "Antes") that didn't say which one held finished work.
       The group every finished card collapses into (renderClassActivities)
       — closed by default, so the list a student still has to act on isn't
       buried under everything already turned in. */
    'ca.finishedGroup':        { en: 'Completed activities ({n})', es: 'Actividades completadas ({n})' },
    'ca.semester1Group':       { en: 'Semester 1 ({n})', es: 'Semestre 1 ({n})' },
    // The one fold wrapping every pending card except the Today hero
    // (caTodoGroupHtml, item 2f) — closed by default, same as Completed.
    'ca.stillToDoGroup':       { en: 'Unfinished activities ({n})', es: 'Actividades sin terminar ({n})' },
    // The sticky bar while a card is open (item 6).
    'ca.barProgress':          { en: '{done} of {total} done', es: '{done} de {total} hechos' },
    // Sticky-bar button that closes the open card and shows the list again
    // (caCloseOpen / caSyncSolo in app.js).
    'ca.allActivities':        { en: 'All activities', es: 'Todas las actividades' },
    'ca.barTop':               { en: 'Back to the top of this activity', es: 'Volver al inicio de esta actividad' },
    // Sticky-bar Full screen button (caFullBtnHtml in app.js, 2026-10-10).
    // The title is the tooltip before it is pressed; once on, the label says
    // how to leave.
    'ca.fullEnter':            { en: 'Full screen', es: 'Pantalla completa' },
    'ca.fullExit':             { en: 'Exit full screen', es: 'Salir de pantalla completa' },
    'ca.fullTitle':            { en: 'Fill the screen with this activity. Press Esc to go back.', es: 'Llena la pantalla con esta actividad. Pulsa Esc para volver.' },
    // "N of M" beside a module heading's progress bar, inside either fold
    // (caModuleHeadHtml, item 2f).
    'ca.moduleProgress':       { en: '{done} of {total}', es: '{done} de {total}' },
    // Heading over the Today group (caTodayHeadHtml) — Chromebook rail work
    // order, 2026-09-19. Was "Start here" (+ a " · today" variant while
    // gated) until 2026-09-23; now the first of the page's three group
    // names, gated or not.
    'ca.startHere':            { en: "Today's activity", es: 'Actividad de hoy' },
    // "Since your last visit" (caSinceHtml, 2026-11-13): the group under Today
    // for a student back after two or more class days with no saved work.
    // Never "absent": the site keeps no attendance. The date after the
    // heading is the last day with saved work.
    'ca.sinceTitle':           { en: 'Since your last visit', es: 'Desde tu última visita' },
    'ca.sinceNote':            { en: 'The class did these {n} activities. Start with the newest.', es: 'La clase hizo estas {n} actividades. Empieza por la más reciente.' },
    'ca.sinceNote1':           { en: 'The class did this activity.', es: 'La clase hizo esta actividad.' },
    // A card the teacher marked Optional in the console (caOptionalTagHtml)
    // — it shows like any other but never locks the rest of the site.
    'ca.optional':             { en: 'Optional', es: 'Opcional' },
    'ca.optionalTitle':        { en: 'You can skip this one. It does not lock the rest of the site.', es: 'Puedes saltarte esta. No bloquea el resto del sitio.' },
    // The Today hero's own call-to-action (caHeroCardHtml/caHeroCheckHtml)
    // — the arrow is appended in app.js, matching "Go to practice →".
    'ca.heroStart':            { en: 'Start', es: 'Empezar' },
    'ca.heroKeepGoing':        { en: 'Keep going', es: 'Seguir' },
    'ca.heroStartCheck':       { en: 'Start the check', es: 'Empezar la prueba' },
    // ── Chunk-size meta line (practice-chunks work order, 2026-09-19) ──
    // caChunkMetaHtml() shows `minutes` under a card title. The step and
    // done counts left the cards 2026-11-12; ca.stepCount stays for the
    // path heads (caPathHtml). n===1 gets its own key, so neither language
    // reads "1 steps".
    'ca.stepCount1':           { en: '1 step', es: '1 paso' },
    'ca.stepCount':            { en: '{n} steps', es: '{n} pasos' },
    'ca.aboutMin':             { en: 'about {n} min', es: 'unos {n} min' },
    'ca.checkMeta1':           { en: '1 question · one try', es: '1 pregunta · un intento' },
    'ca.checkMeta':            { en: '{n} questions · one try', es: '{n} preguntas · un intento' },
    // ── Rep-counter tap dots (practice-chunks work order, 2026-09-19) —
    // repDotsHtml() in app.js, shared by module lesson steps and class
    // activities.
    'rep.dotAria':             { en: 'Rep {n}', es: 'Repetición {n}' },
    'rep.startOver':           { en: 'Start over', es: 'Empezar de nuevo' },
    // Soft nudge on Mark complete (caMarkRowHtml, app.js) — never a lock,
    // just one extra tap when the student is about to close out a card with
    // steps still unticked this session.
    'ca.nudgeText':            { en: 'You ticked {ticks} of {total} steps. Finish anyway?',
                                 es: 'Marcaste {ticks} de {total} pasos. ¿Terminar de todos modos?' },
    'ca.keepGoing':            { en: 'Keep going', es: 'Seguir' },
    // Free play once nothing is left pending (caFreePlayHeroHtml, app/activities.js) —
    // the Today hero's own caught-up state, item 2f. Games and songs, not a timer (2026-12-19):
    // which sentence shows depends on which rows have anything in them (games off, no song to open).
    'ca.caughtUpTitle':        { en: 'You are caught up.', es: 'Estás al día.' },
    'ca.freePlayText':         { en: 'Your new work is all marked complete. Pick a game or a song.',
                                 es: 'Todo lo nuevo está marcado como completo. Elige un juego o una canción.' },
    'ca.freePlayTextSongs':    { en: 'Your new work is all marked complete. Pick a song.',
                                 es: 'Todo lo nuevo está marcado como completo. Elige una canción.' },
    'ca.freePlayTextGames':    { en: 'Your new work is all marked complete. Pick a game.',
                                 es: 'Todo lo nuevo está marcado como completo. Elige un juego.' },
    'ca.freePlayTextNone':     { en: 'Your new work is all marked complete.',
                                 es: 'Todo lo nuevo está marcado como completo.' },
    'ca.freePlayGamesPage':    { en: 'Open the Games page', es: 'Abrir la página de Juegos' },
    'ca.freePlayAllSongs':     { en: 'All songs', es: 'Todas las canciones' },
    // Button under an activity's steps when it names a Song Journey page
    // (`journey` in class-activities.js) — opens that page in a new tab.
    // Quoted, not bare — SONG_JOURNEYS' name for "the cure" is lowercase with
    // no leading article, so the unquoted template read "Open the the cure
    // Song Journey page" (Jonathan/Claude, 2026-09-12, found live).
    'ca.openCard':             { en: 'Open {title}', es: 'Abrir {title}' },
    // The row of teacher-pinned cards above Today's activity (caPinRowHtml,
    // config/class.activityPins). Same words as nav.keepPracticing on
    // purpose (Jonathan's name for it), but its own key so the two can part.
    // pinDone is the check's accessible name on a pin already completed.
    'ca.pinsTitle':            { en: 'Keep practicing', es: 'Sigue practicando' },
    'ca.pinDone':              { en: 'Done', es: 'Terminada' },
    'ca.openJourney':          { en: 'Open the "{song}" Song Journey page', es: 'Abrir la página de Recorrido de la canción de "{song}"' },
    // Shown above the Today hero only while the activity gate (below) is on
    // — names how many things are actually blocking (item 2f), from
    // caBlockers(), the same predicate the gate itself runs on. n===1 gets
    // its own key, same pattern as sr.daysAgo1.
    'today.gateIntro1':        { en: '1 activity is blocking the rest of the site. Finish it to open everything else.',
                                 es: '1 actividad está bloqueando el resto del sitio. Termínala para abrir todo lo demás.' },
    'today.gateIntro':         { en: '{n} activities are blocking the rest of the site. Finish them to open everything else.',
                                 es: '{n} actividades están bloqueando el resto del sitio. Termínalas para abrir todo lo demás.' },
    // window.__forceGate (localhost only) forces the gate on for a gate
    // PREVIEWER, whose own caBlockers() always reads empty — a real student
    // never reaches this branch (see the comment in renderClassActivities).
    'today.gateIntroForced':   { en: 'Finish these before anything else opens.',
                                 es: 'Termina estas actividades antes de que se abra lo demás.' },
    'ca.watchVideo':           { en: 'Watch video', es: 'Ver video' },
    'ca.stepLabel':            { en: 'Step {n}', es: 'Paso {n}' },
    // Focus view (`view: 'focus'` — see caIsFocus in app.js): one step on
    // screen, numbered step buttons above it, "Got it" under it.
    'ca.focusStepOf':          { en: 'Step {n} of {total}', es: 'Paso {n} de {total}' },
    'ca.focusNext':            { en: 'Got it — next step', es: 'Lo tengo — siguiente paso' },
    'ca.focusLast':            { en: 'Got it', es: 'Lo tengo' },
    'ca.focusGoNext':          { en: 'Next step', es: 'Siguiente paso' },
    'ca.focusDone':            { en: 'Done', es: 'Hecho' },
    'ca.focusDotsAria':        { en: 'Steps', es: 'Pasos' },
    // A card a quiz opens (needsPass, app/activities.js caLockedBodyHtml).
    'ca.needsPass':            { en: 'Pass the quiz in “{name}” to open this activity.', es: 'Pasa la prueba de «{name}» para abrir esta actividad.' },
    'ca.needsPassAsk':         { en: 'This activity opens after you pass the quiz in “{name}”. Ask your teacher for it.', es: 'Esta actividad se abre cuando pasas la prueba de «{name}». Pídesela a tu maestro.' },
    'ca.needsPassOpen':        { en: 'Go to Part 1', es: 'Ir a la parte 1' },
    'ca.focusLocked':          { en: 'Finish the step before this one first.', es: 'Primero termina el paso anterior.' },
    // Paths (`paths` on a Focus-view activity — caPathChooserHtml / caPathRowHtml
    // in app.js, 2026-11-04): the student picks a way through the first steps.
    'ca.pathPick':             { en: 'Pick your path', es: 'Elige tu camino' },
    'ca.pathStart':            { en: 'Start this path', es: 'Empezar este camino' },
    'ca.pathCurrent':          { en: 'Path: {name}', es: 'Camino: {name}' },
    'ca.pathChange':           { en: 'Change path', es: 'Cambiar de camino' },
    'ca.print':                { en: 'Print this activity', es: 'Imprimir esta actividad' },
    'ca.printTitle':           { en: 'Print this activity as a handout', es: 'Imprimir esta actividad como hoja de trabajo' },

    // ── Backing-track snippets (a step's `snippet` — see SNIPPET_TRACKS in
    // app.js). "Pista" alone for the card's kind pill, matching the TAB
    // card's one-word "Tab"/"Tablatura"; the full "pista de acompañamiento"
    // of journey.playalongTitle is too long for a pill. "Compás" for bar,
    // per the glossary at the top of this file.
    'ca.snipKind':             { en: 'Track', es: 'Pista' },
    'ca.snipPlay':             { en: 'Play with the band', es: 'Toca con la banda' },
    'ca.snipStop':             { en: 'Stop', es: 'Detener' },
    'ca.snipLoadFailed':       { en: 'The track didn\u2019t load. Check the internet connection and press play again.',
                                 es: 'La pista no se cargó. Revisa la conexión a internet y vuelve a darle play.' },
    'ca.snipDefaultTitle':     { en: 'Play with the band', es: 'Toca con la banda' },
    'ca.snipLoopNote':         { en: '{n} bars of the record, looping — the same bars as the tab. Stop it when you want.',
                                 es: '{n} compases del disco, en bucle — los mismos compases que la tablatura. Detenlo cuando quieras.' },
    'ca.snipLoopNoteNoTab':    { en: '{n} bars of the record, looping. Stop it when you want.',
                                 es: '{n} compases del disco, en bucle. Detenlo cuando quieras.' },
    // SONG FILES (app/songfiles.js, 2026-11-14): a song kept behind the sign-in. One line in the card while it
    // downloads to this Chromebook (once), or instead of playing. {pct} is 0 to 99.
    'sf.loading':              { en: 'Loading the song\u2026 {pct}%', es: 'Cargando la canci\u00f3n\u2026 {pct}%' },
    'sf.signIn':               { en: 'Sign in to hear this song.', es: 'Inicia sesi\u00f3n para escuchar esta canci\u00f3n.' },
    'sf.notAllowed':           { en: 'Sign in with your school account to hear this song.',
                                 es: 'Inicia sesi\u00f3n con tu cuenta de la escuela para escuchar esta canci\u00f3n.' },
    'sf.limit':                { en: 'This song can\u2019t load until next month: the class has used this month\u2019s song downloads.',
                                 es: 'Esta canci\u00f3n no se puede cargar hasta el pr\u00f3ximo mes: la clase ya us\u00f3 las descargas de canciones de este mes.' },
    'sf.offline':              { en: 'This song isn\u2019t on this Chromebook yet. Connect to the internet and press play again.',
                                 es: 'Esta canci\u00f3n todav\u00eda no est\u00e1 en esta Chromebook. Con\u00e9ctate a internet y vuelve a darle play.' },
    'sf.notReady':             { en: 'This song isn\u2019t ready on the site yet.', es: 'Esta canci\u00f3n todav\u00eda no est\u00e1 lista en el sitio.' },
    'sf.clock':                { en: 'This song couldn\u2019t load. Check that this Chromebook\u2019s date is right, then press play again.',
                                 es: 'Esta canci\u00f3n no se pudo cargar. Revisa que la fecha de esta Chromebook sea correcta y vuelve a darle play.' },
    'sf.failed':               { en: 'This song didn\u2019t load. Press play again in a minute.',
                                 es: 'Esta canci\u00f3n no se carg\u00f3. Vuelve a darle play en un minuto.' },
    // Firestore answered with an error of its own (sfFirestoreCode 'server': a quota, a timeout, an internal error):
    // "in a minute" can be untrue (a daily quota), so "later"; the song help pop-up stays shut.
    'sf.server':               { en: 'This song didn\u2019t load. Press play again later, and tell your teacher if it keeps happening.',
                                 es: 'Esta canci\u00f3n no se carg\u00f3. Vuelve a darle play m\u00e1s tarde y dile a tu maestro si sigue pasando.' },
    // SONG HELP (app/songhelp.js, 2026-11-25): the pop-up when a song does not load. 'full' when the page knows this
    // Chromebook is full (songHelp.full heads it), else the steps in order of effort (songHelp.title heads it).
    // A web page cannot see free space or the Downloads folder, so no number is shown: the Files app steps instead.
    'songHelp.title':          { en: 'This song didn\u2019t load.', es: 'Esta canci\u00f3n no se carg\u00f3.' },
    'songHelp.full':           { en: 'This Chromebook is full.', es: 'Esta Chromebook est\u00e1 llena.' },
    'songHelp.tryOrder':       { en: 'Try these steps in order:', es: 'Prueba estos pasos en orden:' },
    'songHelp.play':           { en: 'Press play again.', es: 'Vuelve a darle play.' },
    'songHelp.clearBtn':       { en: 'Clear saved songs and reload', es: 'Borrar canciones guardadas y recargar' },
    'songHelp.clearing':       { en: 'Clearing\u2026', es: 'Borrando\u2026' },
    'songHelp.keeps':          { en: 'Your progress stays saved.', es: 'Tu progreso sigue guardado.' },
    'songHelp.downloads':      { en: 'Empty the Downloads folder:', es: 'Vac\u00eda la carpeta Descargas:' },
    'songHelp.dl1':            { en: 'Open the Files app.', es: 'Abre la app Archivos.' },
    'songHelp.dl2':            { en: 'Open Downloads.', es: 'Abre Descargas.' },
    'songHelp.dl3':            { en: 'Press Ctrl + A to select everything.', es: 'Presiona Ctrl + A para seleccionar todo.' },
    'songHelp.dl4':            { en: 'Click the trash can button to delete it all.', es: 'Haz clic en el bot\u00f3n de la papelera para borrarlo todo.' },
    'songHelp.dl5':            { en: 'Open Trash and empty it.', es: 'Abre la Papelera y vac\u00edala.' },
    'songHelp.then':           { en: 'Then:', es: 'Despu\u00e9s:' },
    'songHelp.restart':        { en: 'Restart the Chromebook.', es: 'Reinicia la Chromebook.' },
    'songHelp.teacher':        { en: 'Tell your teacher.', es: 'Dile a tu maestro.' },
    'songHelp.close':          { en: 'Close', es: 'Cerrar' },
    'songHelp.help':           { en: 'Help', es: 'Ayuda' },
    // Under the main button when the work could not be saved and the browser is ONLINE (a refused write, a write that
    // never answered): the connection is not the cause. Offline, save.notSavedYet says to reconnect. The saved songs
    // were already cleared at that point; only the reload was held back.
    'songHelp.notSaved':       { en: 'Not saved yet, so the page didn\u2019t reload. Try again in a moment.',
                                 es: 'Todavía no se guardó, así que la página no se recargó. Inténtalo otra vez en un momento.' },
    // BUILT SONGS (app/builtsongs.js, 2026-11-14): a Play Along song the teacher adds in the console. Its card's
    // title ending, caption, directions line and section names come from here (the title, the artist and the
    // lyric lines are the teacher's own). bs.intro must stay one line at 1366x657 with its chords filled in:
    // builtSongCheck refuses a card whose line passes 105 characters and bs.introShort is used instead.
    'bs.titleEnd':             { en: 'Play Along', es: 'Toca con la canci\u00f3n' },
    'bs.caption':              { en: 'The song in order', es: 'La canci\u00f3n en orden' },
    'bs.intro':                { en: 'Play along with the band: {chords}.', es: 'Toca con la banda: {chords}.' },
    'bs.introShort':           { en: 'Play along with the band, one part at a time.', es: 'Toca con la banda, una parte a la vez.' },
    'bs.and':                  { en: ' and ', es: ' y ' },
    'bs.introCapo':            { en: 'Put a capo on fret {capo} and play along with the band: {chords}.', es: 'Pon el capo en el traste {capo} y toca con la banda: {chords}.' },
    'bs.introShortCapo':       { en: 'Put a capo on fret {capo} and play along, one part at a time.', es: 'Pon el capo en el traste {capo} y toca una parte a la vez.' },
    'bs.sec.intro':            { en: 'Intro', es: 'Intro' },
    'bs.sec.verse':            { en: 'Verse', es: 'Estrofa' },
    'bs.sec.prechorus':        { en: 'Pre-chorus', es: 'Pre-coro' },
    'bs.sec.chorus':           { en: 'Chorus', es: 'Coro' },
    'bs.sec.refrain':          { en: 'Refrain', es: 'Estribillo' },
    'bs.sec.bridge':           { en: 'Bridge', es: 'Puente' },
    'bs.sec.interlude':        { en: 'Interlude', es: 'Interludio' },
    'bs.sec.solo':             { en: 'Solo', es: 'Solo' },
    'bs.sec.riff':             { en: 'Riff', es: 'Riff' },
    'bs.sec.requinto':         { en: 'Requinto', es: 'Requinto' },
    'bs.sec.outro':            { en: 'Outro', es: 'Final' },
    'bs.sec.ending':           { en: 'Ending', es: 'Final' },
    // QUICK SONGS (app/quicksongs.js, 2026-12-09): a chord sheet typed as text, with its recording when it has one.
    // qs.intro / qs.introNoRec are the song's one directions line: at most 105 characters (BS_CAP; quickSongCheck
    // refuses a longer one). Plain words: no praise, nothing about the site listening.
    'qs.titleEnd':             { en: 'Chords and lyrics', es: 'Acordes y letra' },
    'qs.intro':                { en: 'Play the song with the recording, changing chords on the word under each chord name.',
                                 es: 'Toca la canci\u00f3n con la grabaci\u00f3n y cambia de acorde en la palabra que est\u00e1 debajo de cada acorde.' },
    'qs.introNoRec':           { en: 'Play the song from the sheet, changing chords on the word under each chord name.',
                                 es: 'Toca la canci\u00f3n leyendo la hoja y cambia de acorde en la palabra que est\u00e1 debajo de cada acorde.' },
    'qs.pause':                { en: 'Pause', es: 'Pausa' },
    'qs.back':                 { en: 'Back 10 s', es: 'Atr\u00e1s 10 s' },
    'qs.backAria':             { en: 'Back 10 seconds', es: 'Atr\u00e1s 10 segundos' },
    'qs.posAria':              { en: 'Place in the song', es: 'Lugar en la canci\u00f3n' },
    'qs.timeOf':               { en: '{at} of {dur}', es: '{at} de {dur}' },
    'qs.tapToPlay':            { en: 'Tap to play from here', es: 'Toca para empezar desde aqu\u00ed' },
    // The Guitar toggle only appears where a full mix has been exported (see
    // SNIPPET_TRACKS in app.js). On = the record plays the part the student
    // is learning, so they can hear whether they've got it; off = the
    // rhythm-down mix and they carry it.
    // The label says WHO IS PLAYING THE PART, and flips with the button,
    // because the off state is the rhythm-down mix — where the guitar is
    // turned DOWN, not removed. A button called "Guitar" reads as a mute,
    // and a student who presses it and still hears guitar concludes the site
    // is broken (Jonathan, 2026-09-18, from the room).
    'ca.snipGuitarOn':         { en: 'Record plays it', es: 'Lo toca el disco' },
    'ca.snipGuitarOff':        { en: 'You play it',     es: 'Lo tocas tú' },
    'ca.snipGuitarTitle':      { en: 'Press it and the record\u2019s guitar gets quieter (not silent), so you play the part.',
                                 es: 'Presiónalo y la guitarra del disco se hace más suave (no desaparece), para que tú toques la parte.' },

    // ── Practice card (`view: 'card'` — see caCardBodyHtml in app.js). One
    // Play song button drives the tab; a Slower / Normal switch picks the
    // slow or full-speed file. No checklist since 2026-11-10: the card ends
    // in Mark complete. Button names in the Spanish directions are quoted
    // with «» like every other button name on the site (checks.mjs 1bc).
    'ca.cardPlay':             { en: 'Play song', es: 'Tocar la canción' },
    'ca.cardSlower':           { en: 'Slower', es: 'Más lento' },
    'ca.cardNormal':           { en: 'Normal', es: 'Normal' },
    'ca.snipSlowest':          { en: 'Slowest ({bpm} BPM)', es: 'Muy lento ({bpm} BPM)' },
    'ca.cardSlowest':          { en: 'Slowest', es: 'Muy lento' },
    'ca.cardSlow':             { en: 'Slow', es: 'Lento' },
    'ca.cardSpeed4Aria':       { en: 'Speed: slowest, slower, slow or normal', es: 'Velocidad: muy lenta, más lenta, lenta o normal' },
    'ca.cardSpeedLabel':       { en: 'Speed', es: 'Velocidad' },
    'ca.cardCounts':           { en: 'Counts', es: 'Conteo' },
    'ca.cardCountsAria':       { en: 'Show the count under each chord', es: 'Mostrar el conteo debajo de cada acorde' },
    // A card with chord-grid sections (card.chordGrid, 2026-10-26): those sections always show the beats, so the switch is for the other sections.
    'ca.cardCountsAriaGrid':   { en: 'Show the beat count under each note', es: 'Mostrar el conteo de tiempos debajo de cada nota' },
    'ca.cardGuitarAria':       { en: 'Guitar', es: 'Guitarra' },
    'ca.cardGuitarOn':         { en: 'Guitar on', es: 'Con guitarra' },
    'ca.cardGuitarTitle':      { en: 'Guitar off makes the record\u2019s guitar quieter, not silent, so you can play the part.',
                                 es: 'Sin guitarra baja la guitarra del disco, pero no la quita, para que tú toques la parte.' },
    'ca.cardGuitarOff':        { en: 'Guitar off', es: 'Sin guitarra' },
    'ca.cardSpeedAria':        { en: 'Speed: slower or normal', es: 'Velocidad: más lenta o normal' },
    'ca.cardDirections':       { en: 'Press Play song and play along until you can do it.',
                                 es: 'Pulsa «Tocar la canción» y toca con ella hasta que lo logres.' },
    // Chord-grid cards (card.chordGrid, 2026-10-26): the cursor moves on the beats and each chord name appears once.
    'ca.cardChordDirections':  { en: 'Strum the way the recording does and change chords where each chord name starts.',
                                 es: 'Rasguea como la grabación y cambia de acorde donde empieza cada nombre de acorde.' },
    // A chord-grid card with card.everyStrum (ca-29, both recordings): every strum has its own chord name, so "shown once" would be false.
    'ca.cardStrumDirections':  { en: 'Strum along with the recording; every strum shows its chord name.',
                                 es: 'Rasguea con la grabación; cada rasgueo muestra el nombre de su acorde.' },
    // A card with chord-grid sections AND single-note sections (ca-35's solo, ca-41's verses).
    'ca.cardChordMixedDirections': { en: 'Strum the way the recording does, change where each chord name starts, and play single notes as they light up.',
                                 es: 'Rasguea como la grabación, cambia donde empieza cada nombre de acorde y toca las notas sueltas al iluminarse.' },
    'ca.cardSectionHint':      { en: 'Tap a section to start the song there.',
                                 es: 'Pulsa una sección para empezar la canción ahí.' },
    'ca.cardSectionOf':        { en: 'Section {a} of {n}', es: 'Sección {a} de {n}' },
    'ca.cardCountIn':          { en: 'Count in: {n}', es: 'Cuenta: {n}' },
    'ca.cardSongEnd':           { en: 'End of the song. Press Play song to go again.', es: 'Fin de la canción. Presiona «Tocar la canción» para empezar otra vez.' },
    'ca.cardPlayingFrom':      { en: 'Playing from: {section}', es: 'Tocando desde: {section}' },
    'ca.cardRepOf':            { en: '{what} {n} of {total}', es: '{what} {n} de {total}' },
    // Practice-card keys (pcKeydown in app/cards.js, 2026-11-13): each control's tooltip names its key.
    'pc.keys.play':            { en: 'Play or stop (space bar or K)', es: 'Tocar o detener (barra espaciadora o K)' },
    'pc.keys.prev':            { en: 'Previous section (← key)', es: 'Sección anterior (tecla ←)' },
    'pc.keys.next':            { en: 'Next section (→ key)', es: 'Sección siguiente (tecla →)' },
    'pc.keys.section':         { en: 'Start here (while the song plays, the ← and → keys move between sections)', es: 'Empieza aquí (mientras suena la canción, las teclas ← y → cambian de sección)' },
    'pc.keys.speed':           { en: 'Speed (< slower, > faster)', es: 'Velocidad (< más lenta, > más rápida)' },
    'pc.keys.loop':            { en: 'Repeat the section playing until you stop it (L key)', es: 'Repite la sección que suena hasta que la detengas (tecla L)' },
    // Loop this part / Build up speed (app/cards-loop.js, 2026-11-14): switches at the end of the section buttons, and the status line while they run.
    'pc.loop':                 { en: 'Loop this part', es: 'Repetir esta parte' },
    'pc.showControls':         { en: 'Show controls', es: 'Mostrar controles' },
    'pc.hideControls':         { en: 'Hide controls', es: 'Ocultar controles' },
    'pc.build':                { en: 'Build up speed', es: 'Subir la velocidad' },
    'pc.buildTitle':           { en: 'Start at the slowest speed and go one step faster every 2 rounds, up to Normal.',
                                 es: 'Empieza en la velocidad más lenta y sube un paso cada 2 rondas, hasta Normal.' },
    'pc.hold':                 { en: 'Stay at this speed', es: 'Mantener esta velocidad' },
    'pc.holdTitle':            { en: 'Keep looping at this speed until you turn this off.', es: 'Sigue repitiendo a esta velocidad hasta que apagues esto.' },
    'pc.looping':              { en: 'Looping: {section}', es: 'Repitiendo: {section}' },
    'pc.lapOf':                { en: 'Round {n} of {total} at {speed}', es: 'Ronda {n} de {total} en {speed}' },
    'pc.lapAt':                { en: 'Round {n} at {speed}', es: 'Ronda {n} en {speed}' },
    // Rounds (card.rounds, ca-54 the speed ladder, 2026-11-24): the round buttons' hint and directions, and the status line ("Verse at 90 BPM").
    'pc.roundAt':              { en: '{what} at {bpm} BPM', es: '{what} a {bpm} BPM' },
    'ca.roundHint':            { en: 'Tap a round to start it.',
                                 es: 'Pulsa una ronda para empezarla.' },
    'ca.roundDirections':      { en: 'Play once through; when you feel you’ve got it, click Got it to go to the next speed.',
                                 es: 'Tócalo una vez; cuando sientas que lo tienes, pulsa «Lo tengo» para pasar a la siguiente velocidad.' },
    // The prompt after each time through (pcLadderAsk, app/cards-loop.js; 2026-11-24): the card stops and asks.
    'pc.askGot':               { en: 'Got it', es: 'Lo tengo' },
    'pc.askAgain':             { en: 'Practice again', es: 'Practicar otra vez' },
    'pc.askNext':              { en: 'That was {bpm} BPM. When you feel you’ve got it, click “Got it” to play it faster. If not, click “Practice again”.',
                                 es: 'Eso fue a {bpm} BPM. Cuando sientas que lo tienes, pulsa «Lo tengo» para tocarlo más rápido. Si no, pulsa «Practicar otra vez».' },
    'pc.askLast':              { en: 'That was {bpm} BPM, record speed. Click “Got it” to finish or “Practice again” to play it once more.',
                                 es: 'Eso fue a {bpm} BPM, la velocidad de la grabación. Pulsa «Lo tengo» para terminar o «Practicar otra vez» para tocarlo una vez más.' },
    // The speed ladder's pop-up title and staircase (pcLadderAskShow / pcLadderRungsHtml, app/cards-loop.js; Jonathan, 2026-12-01: plain words, no exclamation points, no praise: the card is not listening).
    'pc.askHeadNext':          { en: 'Next speed: {next} BPM', es: 'Siguiente velocidad: {next} BPM' },
    'pc.askHeadTop':           { en: 'Record speed: {bpm} BPM', es: 'Velocidad de la grabación: {bpm} BPM' },
    'pc.ladderDone':           { en: 'Top of the ladder: {bpm} BPM, record speed.', es: 'Arriba de la escalera: {bpm} BPM, la velocidad de la grabación.' },
    'pc.ladderAria':           { en: 'Speed ladder', es: 'Escalera de velocidad' },
    'pc.rungAria':             { en: 'Play at {bpm} BPM', es: 'Tocar a {bpm} BPM' },
    'pc.rungTopAria':          { en: 'Play at {bpm} BPM, record speed', es: 'Tocar a {bpm} BPM, la velocidad de la grabación' },
    // Record and compare (card.recordCompare, ca-18 and ca-54, app/cards-rec.js; 2026-11-27): the row under the player.
    'pc.recGroup':             { en: 'Record yourself and compare', es: 'Grábate y compara' },
    'pc.recMine':              { en: 'Record mine', es: 'Grabarme' },
    'pc.recPlayMine':          { en: 'Play mine', es: 'Escucharme' },
    'pc.recModel':             { en: 'Play the model', es: 'Escuchar el modelo' },
    'pc.recLive':              { en: 'Recording', es: 'Grabando' },
    'pc.recHint':              { en: 'Records “{part}” once at the speed shown, then stops.',
                                 es: 'Graba «{part}» una vez a la velocidad que se ve y se detiene.' },
    'pc.recHintPick':          { en: 'Records “{part}” once at the speed shown, then stops; tap a section to pick another.',
                                 es: 'Graba «{part}» una vez a la velocidad que se ve y se detiene; pulsa una sección para elegir otra.' },
    // Memory fade (card.fade, app/fade.js; 2026-11-26, was ca-56, deleted 2026-12-01; fade.climb is ca-54's): the directions line, the pass counter, Show it, the end.
    'ca.fadeDirections':       { en: 'Play with the band {n} times through as the chord names fade, and keep your place on the beat.',
                                 es: 'Toca con la banda {n} veces mientras se borran los acordes y sigue el pulso sin perderte.' },
    'fade.pass':               { en: 'Time {n} of {total}', es: 'Vez {n} de {total}' },
    'fade.climb':              { en: 'Fewer chord names at each speed.', es: 'Menos nombres de acordes en cada velocidad.' },
    'fade.show':               { en: 'Show it', es: 'Mostrar' },
    'fade.showTitle':          { en: 'Show the chord names again until the next time through.', es: 'Muestra los acordes otra vez hasta la próxima vez.' },
    'fade.done':               { en: 'Done: you played it from memory. Press Play song to start again.', es: 'Listo: la tocaste de memoria. Presiona «Tocar la canción» para empezar otra vez.' },
    // Lyric-sheet practice card (card.sheet: ca-54 and a card's Lyrics view — 2026-10-19)
    'ca.sheetDirections':      { en: 'Press Play song, strum the way the recording does and change chords on the word under each name.',
                                 es: 'Presiona «Tocar la canción», rasguea como la grabación y cambia de acorde en la palabra bajo cada nombre.' },
    'ca.sheetTapHint':         { en: 'Tap a section, or any chord on the sheet, to start the song there.',
                                 es: 'Toca una sección, o cualquier acorde de la hoja, para empezar la canción ahí.' },
    'ca.sheetThisBar':         { en: 'This bar', es: 'Este compás' },
    'ca.sheetLoading':         { en: 'Loading the chord sheet\u2026', es: 'Cargando la hoja de acordes\u2026' },
    'ca.sheetFailed':          { en: 'The chord sheet did not load. Check the internet connection, then close the activity and open it again.',
                                 es: 'La hoja de acordes no se cargó. Revisa la conexión a internet. Luego cierra la actividad y ábrela otra vez.' },
    // A private song's chord sheet (app/cards-sheet.js PC_SHEET_FILE_LINES, 2026-11-18): the song-file loader's lines, for a sheet.
    'ca.sheetSignIn':          { en: 'Sign in to see this chord sheet.', es: 'Inicia sesi\u00f3n para ver esta hoja de acordes.' },
    'ca.sheetNotAllowed':      { en: 'Sign in with your school account to see this chord sheet.',
                                 es: 'Inicia sesi\u00f3n con tu cuenta de la escuela para ver esta hoja de acordes.' },
    'ca.sheetLimit':           { en: 'This chord sheet can\u2019t load until next month: the class has used this month\u2019s song downloads.',
                                 es: 'Esta hoja de acordes no se puede cargar hasta el pr\u00f3ximo mes: la clase ya us\u00f3 las descargas de canciones de este mes.' },
    'ca.sheetOffline':         { en: 'This chord sheet isn\u2019t on this Chromebook yet. Connect to the internet, then close the activity and open it again.',
                                 es: 'Esta hoja de acordes todav\u00eda no est\u00e1 en esta Chromebook. Con\u00e9ctate a internet. Luego cierra la actividad y \u00e1brela otra vez.' },
    'ca.sheetNotReady':        { en: 'This chord sheet isn\u2019t ready on the site yet.', es: 'Esta hoja de acordes todav\u00eda no est\u00e1 lista en el sitio.' },
    'ca.sheetClock':           { en: 'This chord sheet couldn\u2019t load. Check that this Chromebook\u2019s date is right, then close the activity and open it again.',
                                 es: 'Esta hoja de acordes no se pudo cargar. Revisa que la fecha de esta Chromebook sea correcta. Luego cierra la actividad y \u00e1brela otra vez.' },
    'ca.sheetAlt':             { en: 'Chord sheet with the lyrics and chords', es: 'Hoja de acordes con la letra y los acordes' },
    'ca.sheetStartAt':         { en: 'Start at this {chord} ({section})', es: 'Empezar en este {chord} ({section})' },
    'ca.sheetMismatch':        { en: 'The sheet has {sheet} chord names and the card plays {card} chord changes (first difference: chord {at}). The dot stays off until they match.',
                                 es: 'La hoja tiene {sheet} acordes y la tarjeta toca {card} cambios de acorde (primera diferencia: acorde {at}). El punto no aparece hasta que coincidan.' },
    'ca.cardHelp':             { en: 'More practice help', es: 'Más ayuda para practicar' },
    // The Chords row's name, on screen and as its group's label (THE CHORDS ROW, app/activities.js; Jonathan, 2026-12-12).
    'ca.chordVersion':         { en: 'Chords', es: 'Acordes' },
    'ca.chordFull':            { en: 'Full chords', es: 'Acordes completos' },
    'ca.chordPower':           { en: 'Power chords', es: 'Acordes de potencia' },
    'ca.bassVersion':          { en: 'Bass notes', es: 'Notas de bajo' },
    'ca.bassOff':              { en: 'Strum only', es: 'Solo rasgueo' },
    'ca.bassOn':               { en: 'Alternating bass', es: 'Bajo alternante' },
    'ca.keyVersion':           { en: 'Key', es: 'Tonalidad' },
    'ca.keyOf':                { en: 'Key of {key}', es: 'Tonalidad de {key}' },
    'ca.recordingVersion':     { en: 'Recording', es: 'Grabación' },
    // Chords / Tab / Lyrics on a card with otherViews (CARD VIEWS, app/cards-views.js): what the card shows, the song keeps playing.
    'ca.viewSwitch':           { en: 'Show the song as', es: 'Mostrar la canción como' },
    'ca.viewChordTab':         { en: 'Chord tab', es: 'Tab de acordes' },
    'ca.viewTab':              { en: 'Tab', es: 'Tab' },
    'ca.viewLyrics':           { en: 'Lyrics/Chords', es: 'Letra/Acordes' },
    'ca.partSwitch':           { en: 'Part', es: 'Parte' },
    'ca.viewRhythm':           { en: 'Rhythm', es: 'Ritmo' },
    'ca.viewAdvanced':         { en: 'Advanced rhythm', es: 'Ritmo avanzado' },
    'ca.viewLead':             { en: 'Lead', es: 'Punteo' },
    'ca.cardHelpNote':         { en: 'The step-by-step help. Open any step.', es: 'La ayuda paso a paso. Abre cualquier paso.' },

    // ── Exit checks (kind:'check' class activities — see class-activities.js) ──
    // "Boleto de salida" is the everyday classroom term; "comprobación de
    // salida" reads like a technical manual. Song titles stay English in both
    // languages, as they do everywhere else on the site.
    'check.prefix':            { en: 'Exit check', es: 'Boleto de salida' },
    'check.start':             { en: 'Start the check', es: 'Empezar la prueba' },
    'check.oneTry':            { en: 'One try. Listen as many times as you need before you pick.',
                                 es: 'Un solo intento. Escucha todas las veces que necesites antes de elegir.' },
    'check.retakeOk':          { en: 'You can try this one as many times as you like.',
                                 es: 'Puedes intentar este todas las veces que quieras.' },
    'check.q':                 { en: 'Question {n} of {total}', es: 'Pregunta {n} de {total}' },
    'check.whatNext':          { en: 'What note comes next?', es: '¿Qué nota sigue?' },
    'check.whatNote':          { en: 'What note is this?', es: '¿Qué nota es esta?' },
    'check.playNote':          { en: 'Play the note', es: 'Tocar la nota' },
    'check.choiceFret':        { en: 'fret {fret} · {note}', es: 'traste {fret} · {note}' },
    'check.choiceOpen':        { en: 'open · {note}', es: 'al aire · {note}' },
    'check.score':             { en: 'You got {score} of {total}.', es: 'Acertaste {score} de {total}.' },
    'check.turnedIn':          { en: 'Turned in', es: 'Entregado' },
    'check.right':             { en: 'Right', es: 'Correcto' },
    'check.wrong':             { en: 'You picked {pick} — the answer is {answer}.',
                                 es: 'Elegiste {pick} — la respuesta es {answer}.' },
    'check.retake':            { en: 'Try again', es: 'Intentar otra vez' },
    'check.notSaved':          { en: 'Your score could not be saved. Tell your teacher what you got.',
                                 es: 'No se pudo guardar tu puntaje. Dile a tu maestro cuánto sacaste.' },
    'check.previewNote':       { en: 'Preview — picks here are not saved.',
                                 es: 'Vista previa — lo que elijas aquí no se guarda.' },

    'skill.gettingIt':         { en: 'Getting it', es: 'Ya le voy agarrando' },
    'skill.gotItShort':        { en: 'Got it', es: 'Ya lo tengo' },
    'skill.checklistIntro':    { en: 'Check each skill as you practice. Use "Still working on it" while you\'re learning, then mark "I\'ve got it!" once you can do it every time.',
                                 es: 'Marca cada destreza mientras practicas. Usa "Todavía lo estoy practicando" mientras la estás aprendiendo, y marca "¡Ya lo tengo!" cuando ya puedas hacerla cada vez.' },
    'skill.clHeaderSkill':      { en: 'Skill', es: 'Destreza' },
    'skill.clHeaderWorkingHtml':{ en: 'Still<br>working on it', es: 'Todavía<br>lo practico' },
    'skill.clHeaderGotItHtml':  { en: "I've<br>got it!", es: 'Ya<br>lo tengo' },
    'skill.whatDoesThisLookLike':{ en: 'What does this look like?', es: '¿Cómo se ve esto?' },
    'skill.youveGotItWhen':     { en: "You've got it when:", es: 'Lo tienes cuando:' },
    'skill.showMeWhere':        { en: 'Show me where', es: 'Muéstrame dónde' },
    'skill.jumpToSteps':        { en: 'Jump to the steps that teach this', es: 'Ir a los pasos que enseñan esto' },

    // ── Progress strings (parameterized — never concatenate numbers by hand) ──
    'progress.stepsDone':      { en: '{done} of {total} steps done', es: '{done} de {total} pasos completados' },
    /* A set shown in two parts (display only — lessonParts() in app.js)
       counts within the part the student is in, not across the whole set. */
    'progress.partStepsDone':  { en: 'Part {n} · {done} of {total}', es: 'Parte {n} · {done} de {total}' },
    /* The "Next up" strip at the top of In class (renderResumeCard, app/shell.js; it was
       "Pick up where you left off"). The cell labels sit above each name. */
    'resume.title':         { en: 'Next up', es: 'Lo siguiente' },
    'resume.kindLesson':    { en: 'Lesson', es: 'Lección' },
    'resume.moduleSet':     { en: 'Module {n} - {label}', es: 'Módulo {n} - {label}' },
    'resume.kindReview':    { en: 'Review a skill', es: 'Repasa una destreza' },
    'resume.kindSong':      { en: 'Song', es: 'Canción' },
    'resume.continue':      { en: 'Continue', es: 'Continuar' },
    'resume.open':          { en: 'Open', es: 'Abrir' },
    'resume.checklistNext': { en: 'All steps done — next: My skills checklist', es: 'Todos los pasos completados — siguiente: Mi lista de destrezas' },
    'resume.dismiss':       { en: 'Hide this', es: 'Ocultar esto' },
    'progress.skillsMastered': { en: '{done} of {total} skills checked off in all {modules} modules.',
                                 es: '{done} de {total} destrezas marcadas en los {modules} módulos.' },
    // Tooltip on a My progress module name — the name opens that module.
    'progress.openModule':     { en: 'Open Module {n}', es: 'Abrir el módulo {n}' },
    'progress.overall':        { en: 'Overall', es: 'En total' },

    /* ── Practice minutes (practice-minutes.js; shown only when uiOn is true in
       practice-minutes-config.js). "streak" is racha, as everywhere on the site;
       a week streak is "racha de N semanas" (singular: "1 semana"). The pairs
       ending .one / .many are chosen by the count (plural() in the engine). ── */
    'pm.title':           { en: 'Practice minutes', es: 'Minutos de práctica' },
    'pm.min':             { en: 'min', es: 'min' },
    'pm.close':           { en: 'Close', es: 'Cerrar' },
    // The status strip in the main top bar and the Games bar (index.html #pm-header, #pm-games; the tooltip is pm.openProgress).
    'pm.openProgress':    { en: 'Open My progress', es: 'Abrir Mi progreso' },
    // The top bar has to hold the title, Find, Español and a long name on one row in Spanish
    // (Jonathan, 2026-11-03, STOP B): the strip says "12/60 min" with no "this week"; the ring and the My progress tile say the rest.
    'pm.weekMin':         { en: '{done}/{goal} min', es: '{done}/{goal} min' },
    'pm.weekMinBreak':    { en: '{done} min', es: '{done} min' },
    // Streak of 0 and no longest streak yet: the flame's label and the My progress tile say this instead of "0-week streak". After a streak has ended ('pm.streakNoneNow') they say that instead.
    'pm.streakNone':      { en: 'No streak yet', es: 'Aún no tienes racha' },
    // A streak that was lost (longest is above 0): "yet" would be wrong.
    'pm.streakNoneNow':   { en: 'No streak right now', es: 'Ahora no tienes racha' },
    // The goal cannot be reached any more this week: less time is left in the week than it needs (no daily limit since 2026-11-15). My progress tile and the recap card.
    'pm.weekOut':         { en: 'You can’t reach the goal this week. A new week starts Monday.', es: 'Esta semana ya no puedes llegar a la meta. El lunes empieza una semana nueva.' },
    'pm.streak.one':      { en: '{n}-week streak', es: 'racha de {n} semana' },
    'pm.streak.many':     { en: '{n}-week streak', es: 'racha de {n} semanas' },
    // The card that appears after you stop.
    'pm.recapPlus':       { en: '+{n} min', es: '+{n} min' },
    'pm.recapWeek':       { en: 'This week: {done} of {goal} min.', es: 'Esta semana: {done} de {goal} min.' },
    'pm.recapWeekBreak':  { en: 'This week: {done} min.', es: 'Esta semana: {done} min.' },
    'pm.recapMore0':      { en: '{need} more reaches your week goal.', es: 'Con {need} más llegas a la meta de la semana.' },
    'pm.recapMore.one':   { en: '{need} more keeps your {n}-week streak.', es: 'Con {need} más mantienes tu racha de {n} semana.' },
    'pm.recapMore.many':  { en: '{need} more keeps your {n}-week streak.', es: 'Con {need} más mantienes tu racha de {n} semanas.' },
    'pm.recapHit':        { en: 'That makes {n} weeks in a row.', es: 'Ya son {n} semanas seguidas.' },
    'pm.recapHit1':       { en: 'That starts a streak.', es: 'Así empieza una racha.' },
    // The pill when the week goal is reached.
    'pm.toastHit':        { en: 'Week goal hit — {n} weeks in a row', es: 'Meta de la semana lograda — {n} semanas seguidas' },
    'pm.toastHit1':       { en: 'Week goal hit', es: 'Meta de la semana lograda' },
    // My progress.
    'pm.tileWeek':        { en: 'This week', es: 'Esta semana' },
    'pm.tileWeekVal':     { en: '{done} of {goal} min', es: '{done} de {goal} min' },
    'pm.tileWeekValBreak': { en: '{done} min', es: '{done} min' },
    'pm.tileWeekMore':    { en: '{n} more keeps your streak', es: 'Con {n} más mantienes tu racha' },
    'pm.tileWeekMore0':   { en: '{n} more reaches your goal', es: 'Con {n} más llegas a tu meta' },
    'pm.tileWeekHit':     { en: 'Week goal hit', es: 'Meta de la semana lograda' },
    'pm.tileWeekBreak':   { en: 'Break week: no goal', es: 'Semana de descanso: sin meta' },
    'pm.tileStreak':      { en: 'Streak', es: 'Racha' },
    'pm.tileStreakVal.one':  { en: '{n}-week streak', es: 'Racha de {n} semana' },
    'pm.tileStreakVal.many': { en: '{n}-week streak', es: 'Racha de {n} semanas' },
    'pm.tileLongest.one':    { en: 'Longest: {n} week', es: 'La más larga: {n} semana' },
    'pm.tileLongest.many':   { en: 'Longest: {n} weeks', es: 'La más larga: {n} semanas' },
    'pm.tileToday':       { en: 'Today', es: 'Hoy' },
    'pm.tileAll':         { en: 'All time: {n} min', es: 'En total: {n} min' },
    // My progress, under the tiles (2026-11-13; the class rank tile was here): this week against the student's OWN weeks. A lower week is just a number.
    'pm.ownWeeks':        { en: 'This week {now} min · last week {last} min · your best week {best} min', es: 'Esta semana {now} min · la semana pasada {last} min · tu mejor semana {best} min' },
    'pm.ownBest':         { en: 'This week {now} min · last week {last} min · this is your best week', es: 'Esta semana {now} min · la semana pasada {last} min · esta es tu mejor semana' },
    'pm.ownFirst':        { en: 'This week {now} min · no earlier weeks yet', es: 'Esta semana {now} min · aún no tienes semanas anteriores' },
    'pm.top5Label':       { en: 'Top 5 this week', es: 'Top 5 de la semana' },
    'pm.top5Off':         { en: 'Not in the Top 5 yet', es: 'Todavía no estás en el Top 5' },
    'pm.top5You':         { en: '#{n} in {period}', es: '#{n} en {period}' },
    'pm.top5Reset':       { en: 'Starts over every Monday', es: 'Empieza de nuevo cada lunes' },
    'pm.top5Under':       { en: 'Practice {n} min to get ranked', es: 'Practica {n} min para tener un lugar' },
    'pm.top5ToGo':        { en: '{n} min to go', es: 'Faltan {n} min' },
    'pm.top5ToGoOne':     { en: '1 min to go', es: 'Falta 1 min' },
    'pm.top5Toast':       { en: 'Top 5 in {period} this week!', es: '¡Top 5 en {period} esta semana!' },
    'pm.period4':         { en: 'Period 4', es: 'Periodo 4' },
    'pm.period7':         { en: 'Period 7', es: 'Periodo 7' },
    'pm.periodCAS':       { en: 'CAS', es: 'CAS' },
    'pm.byDay':           { en: 'This week by day', es: 'Esta semana, por día' },
    'pm.dayTip':          { en: '{day}: {n} min', es: '{day}: {n} min' },
    'pm.dow1':            { en: 'Mon', es: 'Lun' },
    'pm.dow2':            { en: 'Tue', es: 'Mar' },
    'pm.dow3':            { en: 'Wed', es: 'Mié' },
    'pm.dow4':            { en: 'Thu', es: 'Jue' },
    'pm.dow5':            { en: 'Fri', es: 'Vie' },
    'pm.dow6':            { en: 'Sat', es: 'Sáb' },
    'pm.dow7':            { en: 'Sun', es: 'Dom' },
    'pm.weeks':           { en: 'Weeks', es: 'Semanas' },
    'pm.weekHit':         { en: 'Week of {date}: {n} min, goal hit', es: 'Semana del {date}: {n} min, meta lograda' },
    'pm.weekMissed':      { en: 'Week of {date}: {n} min, goal missed', es: 'Semana del {date}: {n} min, meta no lograda' },
    'pm.weekNow':         { en: 'This week (from {date}): {n} min so far', es: 'Esta semana (desde el {date}): {n} min hasta ahora' },
    'pm.weekNone':        { en: 'Week of {date}: {n} min', es: 'Semana del {date}: {n} min' },
    'pm.weekBreak':       { en: 'Week of {date}: break, {n} min', es: 'Semana del {date}: descanso, {n} min' },
    'pm.caption':         { en: 'Flame = hit the week goal. Breaks don’t count.',
                            es: 'Llama = lograste la meta de la semana. Los descansos no cuentan.' },

    // ── Focus mode (station cards: one step at a time vs. the full list) ──
    'fm.stepOf':               { en: 'Step {n} of {m}', es: 'Paso {n} de {m}' },
    'fm.partStepOf':           { en: 'Part {p} · Step {n} of {m}', es: 'Parte {p} · Paso {n} de {m}' },   // a set with parts: the one counter (2026-12-20)
    'fm.back':                 { en: '← Back', es: '← Atrás' },
    'fm.next':                 { en: 'Next →', es: 'Siguiente →' },
    'fm.listView':             { en: 'All steps', es: 'Todos los pasos' },
    'fm.focusView':            { en: 'One step', es: 'Un paso' },
    'fm.viewAria':             { en: 'How many steps to show', es: 'Cuántos pasos mostrar' },

    // ── Tools: Metronome / Timer / Tuner ──
    'tools.metronome':     { en: 'Metronome', es: 'Metrónomo' },
    'tools.closeMetroAria':{ en: 'Close metronome', es: 'Cerrar el metrónomo' },
    'tools.closeTimerAria':{ en: 'Close timer', es: 'Cerrar el temporizador' },
    'tools.closeTunerAria':{ en: 'Close tuner', es: 'Cerrar el afinador' },
    'tools.bpm':           { en: 'BPM', es: 'BPM' },
    'tools.tempoBpm':      { en: 'Tempo in BPM', es: 'Tempo en BPM' },
    'tools.start':         { en: 'Start', es: 'Iniciar' },
    'tools.stop':          { en: 'Stop', es: 'Detener' },
    'tools.pause':         { en: 'Pause', es: 'Pausa' },
    'tools.reset':         { en: 'Reset', es: 'Reiniciar' },
    'tools.timerTitle':    { en: 'Practice Timer', es: 'Temporizador de práctica' },
    'tools.timer':         { en: 'Timer', es: 'Temporizador' },
    // Group names for the two button rows whose pick used to be a CSS class
    // only (timer presets, tuner string locks) — see index.html.
    'tools.timerLengthAria':{ en: 'Timer length', es: 'Duración del temporizador' },
    'tools.tunerStringAria':{ en: 'Which string to tune', es: 'Qué cuerda afinar' },
    'tools.tuner':         { en: 'Tuner', es: 'Afinador' },
    // Dock labels (navigability work order 2026-09-23, item 8): short words
    // that fit a narrow dock button. The popup titles above stay full. The
    // dock's fourth tool, Record, was removed 2026-11-14 (Jonathan: "we only
    // need metronome and tuner"; the Timer stays), with its strings.
    'tools.dockTuner':         { en: 'Tuner', es: 'Afinar' },
    'tools.dockTimer':         { en: 'Timer', es: 'Tiempo' },
    'tools.dockMetro':         { en: 'Metro', es: 'Metro' },
    'tools.auto':          { en: 'Auto', es: 'Auto' },
    'tools.flat':          { en: 'flat', es: 'bemol' },
    'tools.inTune':        { en: 'in tune', es: 'afinado' },
    'tools.sharp':         { en: 'sharp', es: 'sostenido' },
    'tools.playAString':   { en: 'Play a string…', es: 'Toca una cuerda…' },
    'tools.listening':     { en: 'Listening…', es: 'Escuchando…' },
    'tools.micDenied':     { en: 'Mic access denied. Click the lock icon to the left of the address bar, set Microphone to Allow, then reload.',
                              es: 'Acceso al micrófono denegado. Haz clic en el candado a la izquierda de la barra de direcciones, pon Micrófono en Permitir y recarga.' },
    'tools.micUnavailable': { en: 'No microphone was found, or another app is using it. Close other apps that use the mic, then close the tuner and open it again.',
                              es: 'No se encontró un micrófono, o otra aplicación lo está usando. Cierra las otras aplicaciones que usan el micrófono, luego cierra el afinador y ábrelo otra vez.' },
    'tools.micError':      { en: 'The mic didn’t start. Close the tuner and open it again.',
                              es: 'El micrófono no se inició. Cierra el afinador y ábrelo otra vez.' },
    'tools.inTuneStatus':  { en: 'In tune ✓', es: 'Afinado ✓' },
    'tools.tooHighSharp':  { en: 'Too high — loosen the peg (sharp)', es: 'Muy alta — afloja la clavija (sostenido)' },
    'tools.tooLowFlat':    { en: 'Too low — tighten the peg (flat)', es: 'Muy baja — aprieta la clavija (bemol)' },
    'tools.tunerTip':      { en: 'Noisy room? Pick your string above and play close to the computer.',
                             es: '¿Sala ruidosa? Elige tu cuerda arriba y toca cerca de la computadora.' },
    'tools.metroMuted':    { en: 'Silent while the Listening Coach’s mic is on — the beat still flashes above.',
                             es: 'Silencioso mientras el micrófono del Entrenador de Escucha está activo — el pulso sigue destellando arriba.' },
    'tools.ladder':        { en: 'Tempo ladder', es: 'Escalera de tempo' },
    'tools.ladderHint':    { en: 'Play your part once through, then tap how it went. Two clean laps in a row raise the tempo; a slip brings it back down.',
                             es: 'Toca tu parte una vez completa y marca cómo salió. Dos vueltas limpias seguidas suben el tempo; un fallo lo baja de nuevo.' },
    'tools.ladderStatus':  { en: '{n} of 2 clean laps at {bpm} BPM', es: '{n} de 2 vueltas limpias a {bpm} BPM' },
    'tools.ladderClean':   { en: 'Clean lap', es: 'Vuelta limpia' },
    'tools.ladderMiss':    { en: 'Had mistakes', es: 'Con errores' },
    'tools.ladderUp':      { en: 'Tempo up! Now {bpm} BPM', es: '¡Sube el tempo! Ahora {bpm} BPM' },
    'tools.ladderDown':    { en: 'Back to {bpm} BPM — get it clean here first', es: 'Bajamos a {bpm} BPM — hazlo limpio aquí primero' },
    'tools.ladderMax':     { en: 'Top of the ladder — holding at {bpm} BPM', es: 'Tope de la escalera — nos quedamos en {bpm} BPM' },
    'tools.ladderMin':     { en: 'Bottom of the ladder — steady at {bpm} BPM', es: 'Base de la escalera — seguimos en {bpm} BPM' },

    // ── Buttons & footer ──
    'btn.markDone':          { en: 'Mark done', es: 'Marcar como hecho' },
    'btn.doneWord':          { en: 'Done', es: 'Hecho' },
    'btn.printSet':          { en: 'Print this set', es: 'Imprimir esta unidad' },
    'btn.printSetTitle':     { en: 'Print this set as a one-page handout', es: 'Imprimir esta unidad como hoja de una página' },
    'btn.nextChecklist':     { en: 'Next: My skills checklist', es: 'Siguiente: Mi lista de destrezas' },
    'btn.next':              { en: 'Next:', es: 'Siguiente:' },
    'btn.nextModuleReview':  { en: 'Next: Module Review', es: 'Siguiente: Repaso del módulo' },
    'btn.theNextSet':        { en: 'the next set', es: 'la siguiente unidad' },
    'btn.backToPractice':    { en: 'Back', es: 'Volver' },   // Live quiz overlay only (2026-09-23)
    // In-Class Activities is the site's home page (see CLAUDE.md), so its
    // exit button points forward into practice rather than "back" to it —
    // Chromebook rail work order, 2026-09-19.
    'btn.backToTop':         { en: 'Back to top', es: 'Volver arriba' },
    'btn.top':               { en: 'Top', es: 'Arriba' },
    'btn.reportProblem':     { en: 'Report a problem', es: 'Reportar un problema' },
    // The privacy notice (privacy.html, 2026-11-14): a link on the sign-in
    // screen and beside "Report a problem" at the foot of the rail.
    'btn.privacy':           { en: 'Privacy', es: 'Privacidad' },

    // ── Save indicator (the small "Saving…/Saved ✓" strip under a set or
    // module review — setSaveMsg() in app.js) ──
    'save.saving':           { en: 'Saving…', es: 'Guardando…' },
    'save.saved':            { en: 'Saved ✓', es: 'Guardado ✓' },
    // Say only what save.js does (2026-11-13): save.failed = the work stays in
    // memory and an automatic retry is armed (lost if the tab closes);
    // save.notSaving = the newest work is not sent (a held-back category after
    // a failed load, dev bypass, or out of automatic retries), so no "safe"
    // and no "reload" (a reload drops work still waiting in memory).
    'save.failed':          { en: 'Not saved yet — trying again. Keep this tab open.',
                               es: 'Todavía no se guardó — se intentará otra vez. Deja esta pestaña abierta.' },
    'save.notSaving':        { en: 'Not saving — your newest work is not saved. Check the internet connection.',
                               es: 'No se está guardando — tu trabajo más reciente no está guardado. Revisa la conexión a internet.' },
    // Sign out / the error banner's Refresh with work still unsaved after the
    // bounded wait (showUnsavedNotice / the safety-net banner in app.js).
    'save.notSavedYet':      { en: 'Not saved yet — reconnect to the internet first, then try again.',
                               es: 'Todavía no se guardó — primero vuelve a conectarte a internet y luego inténtalo otra vez.' },
    'save.signOutAnyway':    { en: 'Sign out anyway', es: 'Cerrar sesión de todos modos' },
    // The sign-in read of the student's work failed and is being tried again (progressLoadRetryStart, app/save.js):
    // shown at the top of the screen only while it is retrying; gone when the work loads or the retry stops.
    'save.notLoaded':        { en: 'Your saved work has not loaded yet — still trying.',
                               es: 'Tu trabajo guardado todavía no se cargó — se sigue intentando.' },
    // The teacher's Start over / Delete reached this Chromebook (showProgressResetNotice, app/save.js; teacher-remove.js).
    // True for START_OVER_CLEARS = ['lessons'] (app/save.js): change it with that list.
    'reset.startedOver':     { en: 'Your teacher started you over: your lesson steps are empty, and your In-Class Activities, game scores, streak and practice minutes are kept.',
                               es: 'Tu maestro te hizo empezar de nuevo: tus pasos de las lecciones están vacíos, y se quedan tus actividades de clase, tus puntajes de juegos, tu racha y tus minutos de práctica.' },
    'reset.deleted':         { en: 'Your teacher removed your saved work. You are starting fresh.',
                               es: 'Tu maestro borró tu trabajo guardado. Empiezas de cero.' },
    'save.refreshAnyway':    { en: 'Refresh anyway', es: 'Actualizar de todos modos' },

    // ── Offline banner (app.js, near the top) ──
    'offline.body':          { en: "You're offline — saving waits until you reconnect, so keep this tab open. Practice pages still work; videos do not.",
                                es: 'Estás sin conexión — el guardado espera hasta que vuelvas a conectarte, así que deja esta pestaña abierta. Las páginas de práctica siguen funcionando; los videos no.' },
    'offline.dismiss':       { en: 'Dismiss', es: 'Cerrar' },
    /* The crash safety net (app.js). Separate from offline.* because it says
       something different: not "you're offline" but "something broke and your
       work is safe". It only renders on an error event, long after i18n.js
       has loaded, so t() is always available there. */
    'err.body':              { en: 'Something went wrong. Your saved progress is safe — please refresh the page to keep going. ',
                               es: 'Algo salió mal. Tu progreso guardado está a salvo — actualiza la página para seguir. ' },
    'err.refresh':           { en: 'Refresh', es: 'Actualizar' },

    // ── Chord/string/note link hover popups (onChordLinkHover etc.) ──
    'popup.chordDiagram':    { en: 'Guitar chord diagram', es: 'Diagrama de acorde de guitarra' },
    'popup.openString':      { en: 'Open string', es: 'Cuerda al aire' },
    'popup.singleNote':      { en: 'Single note', es: 'Nota individual' },
    'popup.clickToOpen':     { en: 'Click to open', es: 'Toca para abrir' },

    // ── Resource viewer (loadPanel) — video embed fallback ──
    'panel.embedFallbackHtml':{ en: 'Not playing? Some videos only allow playback on YouTube — {link}',
                                 es: '¿No se reproduce? Algunos videos solo permiten reproducción en YouTube — {link}' },
    'panel.watchThere':      { en: 'watch it there', es: 'míralo ahí' },
    'panel.viewerAria':      { en: 'Resource viewer', es: 'Visor de recursos' },
    'panel.close':           { en: 'Close', es: 'Cerrar' },
    'panel.closeAria':       { en: 'Close viewer', es: 'Cerrar el visor' },
    'panel.openNewTab':      { en: 'Open in new tab', es: 'Abrir en una pestaña nueva' },
    'panel.opensOnYouTube':  { en: 'Opens on YouTube in a new tab', es: 'Se abre en YouTube en una pestaña nueva' },
    'panel.playChord':       { en: 'Play chord', es: 'Tocar el acorde' },
    'panel.strumChord':      { en: 'Strum this chord', es: 'Rasguea este acorde' },
    'panel.noDiagram':       { en: 'No diagram available for "{name}".', es: 'No hay diagrama disponible para "{name}".' },
    // Same fallback, note-lookup path (rpShowPanel's type==='note' branch) — kept as its own key since the param is {note}, not {name}.
    'rp.noDiagram':          { en: 'No diagram for {note}', es: 'No hay diagrama para {note}' },
    'a11y.skipToContent':    { en: 'Skip to content', es: 'Saltar al contenido' },

    // ── Site search ("Find it" panel — toggleSearch/runSearch in app.js) ──
    'search.title':          { en: 'Find it', es: 'Buscar' },
    'search.closeAria':      { en: 'Close search', es: 'Cerrar la búsqueda' },
    'search.placeholder':    { en: 'Try "F chord", "folk strum", "pentatonic"…', es: 'Prueba "acorde F", "rasgueo folk", "pentatónica"…' },
    'search.ariaLabel':      { en: 'Search the whole site', es: 'Buscar en todo el sitio' },
    'search.gettingReady':   { en: 'Getting search ready…', es: 'Preparando la búsqueda…' },
    'search.intro':          { en: 'Search every song, every In-class activity, and every step, skill, and set across all {n} modules.',
                                es: 'Busca en cada canción, en cada actividad de clase y en cada paso, destreza y unidad de los {n} módulos.' },
    'search.whereActivity':  { en: 'In class', es: 'En clase' },
    'search.typeMore':       { en: 'Type at least two letters…', es: 'Escribe al menos dos letras…' },
    'search.noChordSongs':   { en: 'No songs use only {chords} yet — try adding another chord.',
                                es: 'Todavía no hay canciones que usen solo {chords} — intenta agregar otro acorde.' },
    'search.noMatches':      { en: 'No matches for “{q}” — try a shorter word.',
                                es: 'No hay resultados para “{q}” — intenta con una palabra más corta.' },
    'search.count':          { en: 'Matches: {n}', es: 'Resultados: {n}' },
    'search.countCapped':    { en: 'Top {shown} of {n} matches', es: 'Los {shown} mejores de {n} resultados' },
    'search.loose':          { en: 'Nothing matched every word in “{q}” — closest matches:',
                                es: 'Nada coincide con todas las palabras de “{q}” — resultados más cercanos:' },
    'search.whereSet':       { en: 'Module {n} · {label}', es: 'Módulo {n} · {label}' },
    'search.whereSection':   { en: ' · {section}', es: ' · {section}' },
    'search.whereSkill':     { en: ' · Skill', es: ' · Destreza' },

    // ── Step folds & responses (module content phase 2 — chrome around
    // per-step data, not the step data itself, see CLAUDE.md's module-
    // content i18n section) ──
    'step.ariaLabel':        { en: 'Step {n} — {label}', es: 'Paso {n} — {label}' },
    'step.ariaLabelDone':    { en: 'Step {n}, done — {label}', es: 'Paso {n}, listo — {label}' },
    'step.hint':             { en: 'Hint', es: 'Pista' },
    'step.stuck':            { en: 'Stuck?', es: '¿Atascado?' },
    'step.levelUp':          { en: 'Level up', es: 'Sube de nivel' },
    'step.yourResponse':     { en: 'Your response', es: 'Tu respuesta' },
    'step.answerPlaceholder':{ en: 'Type your answer here…', es: 'Escribe tu respuesta aquí…' },
    'step.playAll':          { en: 'Play all', es: 'Reproducir todo' },
    'step.practiceThis':     { en: 'Practice this', es: 'Practica esto' },
    'step.correct':          { en: 'Correct!', es: '¡Correcto!' },
    'step.notQuite':         { en: 'Not quite — try again.', es: 'No es eso — inténtalo otra vez.' },
    // Screen-reader only: a graded step quiz shows the answer the moment you pick.
    'step.mcAnswerIs':       { en: 'Not quite. The answer is: {answer}', es: 'No es eso. La respuesta es: {answer}' },

    // ── Song rows (the Songs hub, and the video overlay it opens) ──
    'songs.original':        { en: 'Original', es: 'Original' },
    'songs.tutorial':        { en: 'Tutorial', es: 'Tutorial' },
    'songs.backingTrackHint':{ en: 'Backing track — it repeats on its own; press play and solo over it',
                                es: 'Pista de acompañamiento — se repite sola; presiona play e improvisa (solo) encima' },
    'songs.songJourney':     { en: 'Song Journey', es: 'Recorrido de la canción' },
    'songs.openLayerTitle':  { en: 'Open this layer on the Song Journey page', es: 'Abrir esta capa en la página del Recorrido de la canción' },
    'songs.opensYoutube':    { en: 'Opens in YouTube', es: 'Se abre en YouTube' },
    // Song Journey pages' own playalong button — different copy from
    // songs.jamTrackTitle above (this one names the layer, not a solo), so it
    // needs its own key rather than a reuse.
    'journey.jamTrackTitle': { en: "Backing track — music to play along with. Play the layer you are working on over it.",
                                es: 'Pista de acompañamiento — música para tocar encima. Toca encima la capa en la que estás trabajando.' },
    'songs.oneSongLayers':   { en: 'One song, five layers', es: 'Una canción, cinco capas' },
    // Song-thread echo — a fresh "I've got it!" in a badged set names the song
    // that just grew. Bonus layers get their own key rather than splicing an
    // untranslated "Bonus " word into the middle of the Spanish sentence.
    'songs.echoLayer':       { en: 'You can now play more of {name} (Layer {layer}).',
                                es: 'Ya puedes tocar más de {name} (Capa {layer}).' },
    'songs.echoLayerBonus':  { en: 'You can now play more of {name} (Bonus Layer {layer}).',
                                es: 'Ya puedes tocar más de {name} (Capa extra {layer}).' },
    'songs.echoPlain':       { en: 'You can now play more of {name}.',
                                es: 'Ya puedes tocar más de {name}.' },

    // ── Module review (self-assessment panel) ──
    'review.tag':            { en: 'Module {n} review', es: 'Repaso del módulo {n}' },
    'review.rateReflect':    { en: "Rate yourself on each skill. Then answer the two questions.",
                                es: 'Califícate en cada destreza. Luego responde las dos preguntas.' },
    'review.whatClicked':    { en: "What can you play now that you couldn't before?", es: '¿Qué puedes tocar ahora que antes no podías?' },
    'review.whatClickedPh':  { en: 'e.g. TAB finally made sense when I slowed it down…',
                                es: 'por ejemplo: el TAB por fin tuvo sentido cuando fui más despacio…' },
    'review.whatsHard':      { en: "What's still hard?", es: '¿Qué sigue siendo difícil?' },
    'review.whatsHardPh':    { en: 'e.g. My ring finger keeps slipping off the fret…',
                                es: 'por ejemplo: mi dedo anular se me resbala del traste…' },
    'review.playRecord':     { en: 'Play it and record it', es: 'Tócala y grábate' },
    'review.playPrompt':     { en: 'Play a song from this module — a core song, or one of your choice that uses these skills. Listen back. Write one thing to fix.',
                                es: 'Toca una canción de este módulo — una canción principal, o una de tu elección que use estas destrezas. Escucha tu grabación. Escribe una cosa para mejorar.' },
    'review.songIPlayed':    { en: 'Song I played', es: 'Canción que toqué' },
    'review.howDidItGo':     { en: 'What will you fix next time?', es: '¿Qué vas a mejorar la próxima vez?' },
    'review.assessBodyItems':{ en: "Do a practice run first: record yourself doing the module assessment, then check the recording against these skills:",
                                es: 'Primero haz un ensayo de práctica: grábate haciendo la evaluación del módulo y luego revisa la grabación contra estas destrezas:' },
    'review.assessBodyDflt': { en: "Do a practice run first: record yourself performing the skills above, then check the recording against them.",
                                es: 'Primero haz un ensayo de práctica: grábate demostrando las destrezas de arriba y luego revisa la grabación con ellas.' },
    'review.assessHead':     { en: 'Module {n} Assessment', es: 'Evaluación del módulo {n}' },
    'review.assessRecTag':   { en: 'Practice run — record yourself', es: 'Ensayo de práctica — grábate' },
    'review.assessSignupHead':{ en: 'Ready? Sign up with Mr. Hoffman.', es: '¿Ya estás listo? Apúntate con el Sr. Hoffman.' },
    'review.assessSignupBody':{ en: 'The assessment itself is done in person. Once your practice recording sounds clean on every skill above, sign up with your teacher to take the Module {n} assessment.',
                                es: 'La evaluación se hace en persona. Cuando tu grabación de práctica suene limpia en todas las destrezas de arriba, apúntate con tu maestro para hacer la evaluación del módulo {n}.' },
    'review.assessPopIntro': { en: "Note: this is what you play for your teacher when you sign up for the Module {n} assessment:",
                                es: 'Nota: esto es lo que tocas para tu maestro cuando te apuntas para la evaluación del módulo {n}:' },
    'review.assessPopIntroDflt':{ en: 'Note: for the Module {n} assessment, you play the skills on this page for your teacher, in person.',
                                es: 'Nota: en la evaluación del módulo {n}, tocas las destrezas de esta página para tu maestro, en persona.' },
    'review.assessPopNote':  { en: "Use the bottom of this page: do a practice run, record it, and check it against the list before you sign up.",
                                es: 'Usa el final de esta página: haz un ensayo de práctica, grábalo y revísalo con la lista antes de apuntarte.' },
    'review.assessPopLater': { en: 'Got it', es: 'Entendido' },
    'review.whyMatters':     { en: 'Coming up', es: 'Lo que sigue' },
    'review.previewOnly':    { en: 'Preview only.', es: 'Solo vista previa.' },
    'review.previewBodyHtml':{ en: 'Mark every skill on every set as &ldquo;I&rsquo;ve got it!&rdquo; to open this review.',
                                es: 'Marca cada destreza de cada unidad como &ldquo;¡Ya lo tengo!&rdquo; para abrir este repaso.' },
    'review.reviewThis':     { en: 'Review this', es: 'Repasar esto' },
    'review.backToLesson':   { en: 'Go back to the lesson for this skill', es: 'Volver a la lección de esta destreza' },

    // ── Module Review finish line ("I've finished this review") ──
    'review.doneTitleTodo':  { en: 'Almost there', es: 'Ya casi' },
    'review.doneTitleReady': { en: "That's everything — ready to close this one out?",
                                es: '¡Eso es todo! ¿Listo para cerrar este repaso?' },
    'review.doneTitleDone':  { en: 'Module {n} review complete', es: 'Repaso del módulo {n} completado' },
    'review.doneLeft':       { en: 'Rate every skill above to finish this review — {n} still to rate.',
                                es: 'Califícate en todas las destrezas de arriba para terminar este repaso — te faltan {n}.' },
    'review.doneNext':       { en: 'Up next: Module {num} — {mod}', es: 'Sigue: Módulo {num} — {mod}' },
    'review.doneLast':       { en: "That is the last module review of the course.",
                                es: 'Este es el último repaso de módulo del curso.' },
    'review.doneBtn':        { en: "I've finished this review", es: 'Terminé este repaso' },
    'review.doneGo':         { en: 'Go to Module {num}', es: 'Ir al Módulo {num}' },
    'review.doneLeftToast':  { en: 'Rate every skill above first — {n} still to rate.',
                                es: 'Primero califícate en todas las destrezas de arriba — te faltan {n}.' },
    'review.doneToast':      { en: 'Module {n} review complete.', es: 'Repaso del módulo {n} completado.' },

    // ── 10-minute practice routine card (module review) ──
    'routine.title':         { en: 'Your 10-minute practice routine', es: 'Tu rutina de práctica de 10 minutos' },
    'routine.print':         { en: 'Print', es: 'Imprimir' },
    'routine.printTitle':    { en: 'Print this routine', es: 'Imprimir esta rutina' },
    'routine.foot':          { en: "Built from this module's sets — short on time? Do steps 1–3.",
                                es: 'Armada con las unidades de este módulo — ¿poco tiempo? Haz los pasos 1–3.' },
    'routine.tuneUp':        { en: 'Tune up', es: 'Afina' },
    'routine.tuneUpBody':    { en: '— open the Tuner (in the tools at the bottom of the left menu) and tune all six strings until the tuner turns green.',
                                es: '— abre el Afinador (en las herramientas al final del menú izquierdo) y afina las seis cuerdas hasta que el afinador se ponga verde.' },
    'routine.fingerGym':     { en: 'Finger Gym', es: 'Gimnasio de Dedos' },
    'routine.skillDrill':    { en: 'Skill drill', es: 'Ejercicio de destreza' },
    'routine.chordScaleWork':{ en: 'Chord / scale work', es: 'Trabajo de acordes / escalas' },
    'routine.song':          { en: 'Song', es: 'Canción' },
    'routine.openThisSet':   { en: 'Open this set', es: 'Abrir esta unidad' },
    'routine.playIt':        { en: 'Play it', es: 'Tócalo' },

    // ── TAB blocks ──
    'tab.label':             { en: 'Tab', es: 'Tab' },
    'tab.playTab':           { en: 'Play tab', es: 'Tocar el tab' },
    'tab.playTabTitle':      { en: 'Play this tab', es: 'Tocar este tab' },
    'tab.playNote':          { en: 'Play {note}', es: 'Tocar {note}' },
    // A rest on a chord grid (card.chordGrid): a word where the chord names go, so a silent bar does not read as a held chord.
    'tab.restStop':          { en: 'Stop', es: 'Para' },
    'tab.playFinger':        { en: 'Finger {n} · play {note}', es: 'Dedo {n} · tocar {note}' },
    'tab.bendFull':          { en: 'full', es: '1' },
    'tab.legendBendAmt':     { en: '{amt} = {n} frets higher', es: '{amt} = {n} trastes más agudo' },
    'tab.legendBendAmt1':    { en: '{amt} = 1 fret higher', es: '{amt} = 1 traste más agudo' },
    'tab.legendBend':        { en: '↗ Bend the string up ({amts}).', es: '↗ Bend: empuja la cuerda hacia arriba ({amts}).' },
    'tab.legendRelease':     { en: '↘ Let it back down.', es: '↘ Vuelve a bajarla.' },
    'tab.legendVibrato':     { en: '〰 Vibrato: shake the string a little.', es: '〰 Vibrato: mueve un poco la cuerda.' },
    'tab.legendHammer':      { en: 'h Hammer-on: press the next note down hard, no pick.', es: 'h Hammer-on: presiona fuerte la siguiente nota, sin púa.' },
    'tab.legendPull':        { en: 'p Pull-off: flick your finger off the string, no pick.', es: 'p Pull-off: suelta el dedo con un tirón, sin púa.' },
    'tab.legendSlide':       { en: '/ Slide: keep pressing and slide to the next number, no pick.', es: '/ Slide: sigue presionando y desliza hasta el siguiente número, sin púa.' },
    'tab.defaultTitle':      { en: 'Tab', es: 'Tab' },
    // A drawn strum pattern (a class-activity step's `strum` field — buildStrum() in app.js).
    'strum.label':           { en: 'Strum', es: 'Rasgueo' },
    'strum.play':            { en: 'Play strum', es: 'Tocar el rasgueo' },
    'strum.playTitle':       { en: 'Play this strum pattern', es: 'Tocar este patrón de rasgueo' },
    'strum.clicks':          { en: 'Play clicks', es: 'Tocar clics' },
    'strum.clicksTitle':     { en: 'Open the metronome at this tempo', es: 'Abrir el metrónomo a este tempo' },
    'strum.down':            { en: 'Down', es: 'Abajo' },
    'strum.up':              { en: 'Up', es: 'Arriba' },
    'strum.miss':            { en: 'Hand moves but misses the strings', es: 'La mano se mueve pero no toca las cuerdas' },
    'strum.stop':            { en: 'Stop and wait', es: 'Para y espera' },
    // The strum-pattern check (coach-strumcheck.js, 2026-11-14): one button and a one-line strip under a drawn strum pattern with `listen: true` (ca-52's eight bars). sc.play: Jonathan's words (2026-11-14).
    'sc.play':               { en: 'Click here and play it to get feedback', es: 'Haz clic aquí y tócalo para recibir comentarios' },
    'sc.rounds':             { en: 'Rounds done: {n} of {total}', es: 'Rondas hechas: {n} de {total}' },
    'sc.headphones':         { en: 'I\'m wearing headphones', es: 'Llevo audífonos' },
    'sc.tooLoud':            { en: 'Too noisy for feedback right now. Keep playing: this round still counts.', es: 'Demasiado ruido para recibir comentarios ahora. Sigue tocando: esta ronda cuenta igual.' },
    'sc.tooLoudCounted':     { en: 'Too noisy for feedback. This round counted.', es: 'Demasiado ruido para recibir comentarios. Esta ronda contó.' },
    'sc.tooLoudStopped':     { en: 'Too noisy for feedback.', es: 'Demasiado ruido para recibir comentarios.' },
    'sc.summary':            { en: 'Pattern: {p} of {n} bars. Chords: {c} of {n}.', es: 'Patrón: {p} de {n} compases. Acordes: {c} de {n}.' },
    'sc.summaryOne':         { en: 'Pattern: {p} of 1 bar. Chord: {c} of 1.', es: 'Patrón: {p} de 1 compás. Acorde: {c} de 1.' },
    'sc.allGood':            { en: 'Every bar: pattern ✓ and chord ✓.', es: 'Cada compás: patrón ✓ y acorde ✓.' },
    'sc.noBars':             { en: 'Stopped before the first bar ended.', es: 'Se detuvo antes de terminar el primer compás.' },
    'sc.nothing':            { en: 'I could not hear any strums. Check that the mic is on and the guitar is close to it.',
                               es: 'No pude oír ningún rasgueo. Revisa que el micrófono esté encendido y la guitarra cerca de él.' },
    'tab.showTabLabel':      { en: 'Show TAB:', es: 'Mostrar TAB:' },
    // Paged tab (a tab spec's `linesPerPage`) — buildPagedTabBody()/tabShowPage() in app.js
    'tab.pageOf':            { en: 'Page {a} of {n}', es: 'Página {a} de {n}' },
    'tab.pagePrev':          { en: 'Previous', es: 'Anterior' },
    'tab.pageNext':          { en: 'Next', es: 'Siguiente' },

    // ── Song-thread lede (Set header — which Song Journey layer this set builds) ──
    'thread.bonusLayer':     { en: 'This set adds a bonus layer for:', es: 'Esta unidad agrega una capa extra para:' },
    'thread.buildsLayer':    { en: 'This set builds Layer {n} of 5 for:', es: 'Esta unidad construye la Capa {n} de 5 para:' },
    'thread.grows':          { en: 'This set grows:', es: 'Esta unidad hace crecer:' },

    // ── "First time on this set?" flex-practice note ──
    /* The B→C seam in the merged lesson ladder. Everything after the em-dash
       is the set's OWN practice-half wording, pulled from the module data at
       render time — this key is only the lead-in. */
    'lesson.nowPractice':    { en: 'Now practice it', es: 'Ahora practícalo' },
    /* The PART marks in a ladder shown as two parts. The part TITLES come
       from the module data (`partOne` on the set, `partBreak` on a
       section, each with its own _es twin); these three are the chrome
       around them — the stop-here line under the Part 2 divider, the
       button that lifts that divider when it stands in as its own screen,
       and the short "Part 1" / "Part 2" the rail jump links and the
       progress pill use. */
    'lesson.partStopHere':   { en: 'Part 1 done? This is a good place to stop for today.',
                               es: '¿Terminaste la Parte 1? Este es un buen lugar para parar por hoy.' },
    'lesson.partKeepGoing':  { en: 'Keep going →', es: 'Seguir →' },
    'lesson.partN':          { en: 'Part {n}', es: 'Parte {n}' },
    'daily5.tuneWarmupHtml': { en: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="width:1em;height:1em;vertical-align:-0.15em"><path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/></svg> <strong>Tune and warm up first:</strong> today’s Daily 5 has tuning, a finger warm-up, and one drill (a short exercise you repeat to build a skill) from this module — five minutes and your hands are ready. {btn}',
                                es: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="width:1em;height:1em;vertical-align:-0.15em"><path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/></svg> <strong>Primero afina y calienta:</strong> el Daily 5 de hoy tiene afinación, un calentamiento de dedos, y un ejercicio de este módulo — cinco minutos y tus manos estarán listas. {btn}' },
    'daily5.openToday':      { en: 'Open today’s Daily 5', es: 'Abrir el Daily 5 de hoy' },
    'skill.noneListed':      { en: 'No skills listed for this set yet.', es: 'Todavía no hay destrezas para esta unidad.' },

    // ── Practice reps (per-skill rep tracking strip) ──
    'rep.today':             { en: 'Reps today: {n} of {goal}', es: 'Repeticiones hoy: {n} de {goal}' },
    'rep.total':             { en: 'Total reps: {n}', es: 'Repeticiones en total: {n}' },
    'rep.lastToday':         { en: 'Last practiced today', es: 'Última práctica: hoy' },
    'rep.lastYesterday':     { en: 'Last practiced yesterday', es: 'Última práctica: ayer' },
    'rep.lastDays':          { en: 'Last practiced {n} days ago', es: 'Última práctica: hace {n} días' },
    'rep.lastNever':         { en: 'Not practiced yet', es: 'Aún sin practicar' },
    'rep.logClean':          { en: 'Log a clean rep', es: 'Registrar una repetición limpia' },
    'rep.goalMet':           { en: 'Daily goal met.', es: 'Meta del día cumplida.' },

    // ── Find-the-Note fretboard game ──
    'fret.introHtml':        { en: 'A round is {total} notes. Click the fret where each note is. There is no timer.',
                               es: 'Una ronda son {total} notas. Haz clic en el traste donde está cada nota. No hay tiempo límite.' },
    'fret.startRound':       { en: 'Start a round', es: 'Empezar una ronda' },
    'fret.playAgain':        { en: 'Play again', es: 'Jugar de nuevo' },
    'fret.findPromptHtml':   { en: 'Find <strong>{note}</strong> on the {string} string', es: 'Encuentra <strong>{note}</strong> en la cuerda {string}' },
    'fret.promptCount':      { en: 'Note {i} of {total}', es: 'Nota {i} de {total}' },
    'fret.notThatOne':       { en: 'Not that one — try again.', es: 'Esa no es — inténtalo de nuevo.' },
    'fret.gotIt':            { en: 'That’s it!', es: '¡Eso es!' },
    'fret.roundScore':       { en: 'Round done: {score}/{total}', es: 'Ronda terminada: {score}/{total}' },
    'fret.praiseHigh':       { en: 'nice!', es: '¡muy bien!' },
    'fret.praiseMid':        { en: 'close — go again.', es: 'casi — inténtalo otra vez.' },
    'fret.praiseLow':        { en: 'go again.', es: 'inténtalo otra vez.' },
    'fret.best':             { en: 'Best: {n}/{total}', es: 'Mejor: {n}/{total}' },
    'fret.fretN':            { en: 'Fret {n}', es: 'Traste {n}' },
    'fret.stringLowE':       { en: 'low E', es: 'Mi grave' },
    'fret.stringA':          { en: 'A', es: 'La' },

    // ── Shuffle Drill (the digital shuffle self-quiz, step.drill) ──
    'drill.head':            { en: 'The {string} string — frets 0–{max}',
                               es: 'La cuerda {string} — trastes 0–{max}' },
    'drill.headMeta':        { en: '{n} rounds · {s}s each', es: '{n} rondas · {s}s cada una' },
    'drill.intro':           { en: 'Say the note out loud, then press the button.',
                               es: 'Di la nota en voz alta y luego presiona el botón.' },
    'drill.pileNaturals':    { en: 'Naturals only', es: 'Solo notas naturales' },
    'drill.pileSharps':      { en: 'With sharps', es: 'Con sostenidos' },
    'drill.start':           { en: 'Deal me a fret', es: 'Repárteme un traste' },
    'drill.best':            { en: 'Best: {n}/{total}', es: 'Mejor: {n}/{total}' },
    'drill.round':           { en: 'Round {n} of {total}', es: 'Ronda {n} de {total}' },
    'drill.fret':            { en: 'Fret', es: 'Traste' },
    'drill.fbHit':           { en: '✓ {note} — {s}s', es: '✓ {note} — {s}s' },
    'drill.fbSlow':          { en: '{note} — right, but {s}s is over the {limit}-second limit',
                               es: '{note} — correcta, pero {s}s pasa del límite de {limit} segundos' },
    'drill.fbMiss':          { en: 'That’s {pick} — fret {fret} is {note}',
                               es: 'Esa es {pick} — el traste {fret} es {note}' },
    'drill.score':           { en: '{n} of {total}', es: '{n} de {total}' },
    'drill.scoreSub':        { en: 'within {s} seconds · {avg}s average',
                               es: 'en menos de {s} segundos · promedio {avg}s' },
    'drill.verdictGood':     { en: 'You know this string — check it off.',
                               es: 'Ya sabes esta cuerda — márcala.' },
    'drill.verdictGoodNoCheck': { en: 'You know this string.', es: 'Ya sabes esta cuerda.' },
    'drill.verdictMid':      { en: 'Close. Drill the frets below, then run it again.',
                               es: 'Casi. Practica los trastes de abajo y repítelo.' },
    'drill.verdictLow':      { en: 'Go back to the chart for these, then deal again.',
                               es: 'Vuelve a la tabla para estos y reparte de nuevo.' },
    'drill.drillTitle':      { en: 'Drill these next', es: 'Practica estos' },
    'drill.rowFret':         { en: 'Fret {fret} — {note}', es: 'Traste {fret} — {note}' },
    'drill.rowMiss':         { en: 'wrong ×{n}', es: 'incorrecta ×{n}' },
    'drill.rowSlow':         { en: 'too slow', es: 'demasiado lento' },

    // ── Call the chord (step.drill 'chordcall' — app.js renderChordCall) ──
    'chc.head':          { en: '{song} · {section}', es: '{song} · {section}' },
    'chc.metaFollow':    { en: 'Follow', es: 'Seguir' },
    'chc.metaCall':      { en: 'Call', es: 'Decir' },
    'chc.speed':         { en: 'Speed', es: 'Velocidad' },
    'chc.slower':        { en: 'Slower', es: 'Más lento' },
    'chc.normal':        { en: 'Normal', es: 'Normal' },
    'chc.introFollow':   { en: 'Tap the next chord, or press the space bar, in the last beat before the band changes to it.',
                           es: 'Toca el siguiente acorde o presiona la barra espaciadora en el último tiempo antes de que la banda cambie.' },
    'chc.introCall':     { en: 'Tap the next chord\'s name in the last beat before the band changes to it.',
                           es: 'Toca el nombre del siguiente acorde en el último tiempo antes de que la banda cambie a ese acorde.' },
    'chc.start':         { en: 'Start', es: 'Empezar' },
    'chc.stop':          { en: 'Stop', es: 'Detener' },
    'chc.again':         { en: 'Go again', es: 'Otra vez' },
    'chc.passFollow':    { en: 'Hit every change, {n} rounds in a row, to finish this step.', es: 'Acierta todos los cambios, {n} rondas seguidas, para terminar este paso.' },
    'chc.passCall':      { en: '{pass} of {total} changes finishes this step.', es: '{pass} de {total} cambios termina este paso.' },
    'chc.streak':        { en: 'Clean rounds in a row: {n} of {total}', es: 'Rondas perfectas seguidas: {n} de {total}' },
    'chc.now':           { en: 'Now', es: 'Ahora' },
    'chc.next':          { en: 'Next', es: 'Sigue' },
    'chc.nextAria':      { en: 'Tap in the last beat before the band changes to this chord', es: 'Tócalo en el último tiempo antes de que la banda cambie a este acorde' },
    'chc.nextAriaCall':  { en: 'The next chord, hidden', es: 'El siguiente acorde, oculto' },
    'chc.pickAria':      { en: 'Pick the next chord', es: 'Elige el siguiente acorde' },
    'chc.keyHint':       { en: 'Space bar = tap', es: 'Barra espaciadora = tocar' },
    'chc.countIn':       { en: 'Count in', es: 'Cuenta' },
    'chc.fbEarly':       { en: 'Too early. Wait for the last beat before the change.', es: 'Muy pronto. Espera el último tiempo antes del cambio.' },
    'chc.fbEarlyMiss':  { en: 'Too early, so {chord} is a miss. Tap in the last beat before the change.', es: 'Muy pronto: {chord} cuenta como fallo. Toca en el último tiempo antes del cambio.' },
    'chc.fbHit':         { en: '✓ {chord}', es: '✓ {chord}' },
    'chc.fbLate':        { en: 'Late. The band was already on {chord}.', es: 'Tarde. La banda ya estaba en {chord}.' },
    'chc.fbWrong':       { en: 'The chord was {chord}, not {pick}.', es: 'El acorde era {chord}, no {pick}.' },
    'chc.fbNone':        { en: 'No tap for {chord}.', es: 'No tocaste {chord}.' },
    'chc.score':         { en: '{n} of {total}', es: '{n} de {total}' },
    'chc.verdictPassCall': { en: '{hits} of {total} changes. Press Got it to finish this step.', es: '{hits} de {total} cambios. Pulsa «Lo tengo» para terminar este paso.' },
    'chc.verdictAgainCall': { en: '{pass} of {total} finishes this step. Go again.', es: '{pass} de {total} termina este paso. Inténtalo otra vez.' },
    'chc.verdictDone':   { en: '{n} clean rounds in a row. Press Got it to finish this step.', es: '{n} rondas perfectas seguidas. Pulsa «Lo tengo» para terminar este paso.' },
    'chc.verdictOne':    { en: 'Every change hit. Clean rounds in a row: {n} of {total}.', es: 'Todos los cambios acertados. Rondas perfectas seguidas: {n} de {total}.' },
    'chc.verdictAgain':  { en: 'Not every change was hit. Go again.', es: 'No acertaste todos los cambios. Inténtalo otra vez.' },
    'chc.missed':        { en: 'Missed', es: 'Fallados' },
    'chc.rowChange':     { en: 'Change {n} · {chord}', es: 'Cambio {n} · {chord}' },
    'chc.moreMissed':    { en: '… and {n} more', es: '… y {n} más' },
    'chc.whyLate':       { en: 'late', es: 'tarde' },
    'chc.whyEarly':      { en: 'early', es: 'pronto' },
    'chc.whyWrong':      { en: 'wrong chord', es: 'acorde equivocado' },
    'chc.whyNone':       { en: 'no tap', es: 'sin toque' },

    // ── Echo (step.drill 'echo' — app/echo.js renderEcho; ca-55, 2026-11-26) ──
    'echo.head':         { en: 'Echo', es: 'Eco' },
    'echo.bpm':          { en: '{bpm} BPM', es: '{bpm} BPM' },
    'echo.intro':        { en: 'Listen to each phrase, then play it back in time and click Got it if it matched.',
                           es: 'Escucha cada frase, tócala a tiempo y pulsa «Lo tengo» si sonó igual.' },
    'echo.phrase':       { en: 'Phrase {n} of {total}', es: 'Frase {n} de {total}' },
    'echo.speed':        { en: 'Speed', es: 'Velocidad' },
    'echo.slower':       { en: 'Slower', es: 'Más lento' },
    'echo.normal':       { en: 'Normal', es: 'Normal' },
    'echo.start':        { en: 'Start', es: 'Empezar' },
    'echo.stop':         { en: 'Stop', es: 'Detener' },
    'echo.countIn':      { en: 'Count in', es: 'Cuenta' },
    'echo.listen':       { en: 'Listen', es: 'Escucha' },
    'echo.yourTurn':     { en: 'Your turn', es: 'Tu turno' },
    'echo.ask':          { en: 'Did yours match what you heard?', es: '¿Sonó igual que lo que escuchaste?' },
    'echo.got':          { en: 'Got it — next phrase', es: 'Lo tengo — siguiente frase' },
    'echo.gotLast':      { en: 'Got it — see my score', es: 'Lo tengo — ver mi resultado' },
    'echo.again':        { en: 'Again', es: 'Otra vez' },
    'echo.next':         { en: 'Next phrase', es: 'Siguiente frase' },
    'echo.finish':       { en: 'Finish', es: 'Terminar' },
    'echo.score':        { en: '{n} of {total} phrases', es: '{n} de {total} frases' },
    'echo.doneAll':      { en: 'You got every phrase. Click Got it to finish this step.', es: 'Te salieron todas las frases. Pulsa «Lo tengo» para terminar este paso.' },
    'echo.doneSome':     { en: 'Click a grey dot to try that phrase again, or start over.', es: 'Pulsa un punto gris para repetir esa frase, o empieza de nuevo.' },
    'echo.over':         { en: 'Start over', es: 'Empezar de nuevo' },
    // The reveal on the last screen (echoRevealText): the record phrases' sections and the song.
    'echo.reveal':       { en: 'The phrases with the band were {parts} of “{song}”.', es: 'Las frases con la banda eran {parts} de «{song}».' },
    'echo.and':          { en: ' and ', es: ' y ' },

    // ── The tuning quiz (step.drill 'tunequiz' — app/tunequiz.js renderTuneQuiz; ca-92, 2026-12-22) ──
    'tq.intro':          { en: 'Answer four questions, then tune all six strings of a guitar on the screen to pass.', es: 'Responde cuatro preguntas y luego afina las seis cuerdas de una guitarra en la pantalla para pasar.' },
    'tq.start':          { en: 'Start the quiz', es: 'Empezar la prueba' },
    'tq.count':          { en: 'Questions: {n} of {total} right', es: 'Preguntas: {n} de {total} correctas' },
    'tq.ask':            { en: 'You are tuning the {s} string. What do you do?', es: 'Estás afinando la cuerda {s}. ¿Qué haces?' },
    'tq.tightenIt':      { en: 'Tighten the string', es: 'Apretar la cuerda' },
    'tq.loosenIt':       { en: 'Loosen the string', es: 'Aflojar la cuerda' },
    'tq.leaveIt':        { en: 'Nothing, it is in tune', es: 'Nada, está afinada' },
    'tq.stopAsk':        { en: 'Stop and ask for help', es: 'Parar y pedir ayuda' },
    'tq.string0':        { en: 'low E', es: 'Mi grave (E)' },
    'tq.string1':        { en: 'A', es: 'La (A)' },
    'tq.string2':        { en: 'D', es: 'Re (D)' },
    'tq.string3':        { en: 'G', es: 'Sol (G)' },
    'tq.string4':        { en: 'B', es: 'Si (B)' },
    'tq.string5':        { en: 'high e', es: 'mi aguda (e)' },
    'tq.flat':           { en: 'flat', es: 'bemol' },
    'tq.mid':            { en: 'in tune', es: 'afinado' },
    'tq.sharp':          { en: 'sharp', es: 'sostenido' },
    'tq.circle':         { en: 'Circle of notes: {notes}', es: 'Círculo de notas: {notes}' },
    'tq.right':          { en: 'Right.', es: 'Correcto.' },
    'tq.wrong':          { en: 'Not this time.', es: 'Esta vez no.' },
    'tq.another':        { en: 'You will get another one like it.', es: 'Vas a recibir otra parecida.' },
    'tq.needleLeft':     { en: 'The needle is left of center', es: 'La aguja está a la izquierda del centro' },
    'tq.needleMid':      { en: 'The needle is in the center', es: 'La aguja está en el centro' },
    'tq.needleRight':    { en: 'The needle is right of center', es: 'La aguja está a la derecha del centro' },
    'tq.whyFlat':        { en: 'The letter is right and the needle is left of center, so the string is too low. Tighten it.', es: 'La letra está bien y la aguja está a la izquierda del centro: la cuerda está muy baja. Apriétala.' },
    'tq.whySharp':       { en: 'The letter is right and the needle is right of center, so the string is too high. Loosen it.', es: 'La letra está bien y la aguja está a la derecha del centro: la cuerda está muy alta. Aflójala.' },
    'tq.whyLow':         { en: 'On the circle, {x} comes just before {y}, so the string is too low. Tighten it.', es: 'En el círculo, {x} está justo antes de {y}: la cuerda está muy baja. Apriétala.' },
    'tq.whyHigh':        { en: 'On the circle, {x} comes just after {y}, so the string is too high. Loosen it.', es: 'En el círculo, {x} está justo después de {y}: la cuerda está muy alta. Aflójala.' },
    'tq.whyFar':         { en: '{x} is far from {y} on the circle. Stop turning and ask your teacher, because strings can break.', es: '{x} está lejos de {y} en el círculo. No gires más y pregunta a tu maestro, porque la cuerda se puede romper.' },
    'tq.next':           { en: 'Next question', es: 'Siguiente pregunta' },
    'tq.toGuitar':       { en: 'Tune the guitar', es: 'Afinar la guitarra' },
    'tq.tune':           { en: 'Tune all six strings, then check your guitar.', es: 'Afina las seis cuerdas y luego revisa tu guitarra.' },
    'tq.hint':           { en: 'This is what you see when you hold the guitar. Tap a peg to pluck its string, then hold Loosen or Tighten.', es: 'Esto es lo que ves al sostener la guitarra. Toca una clavija para pulsar su cuerda y mantén «Aflojar» o «Apretar».' },
    'tq.peg':            { en: 'Peg for the {s} string', es: 'Clavija de la cuerda {s}' },
    'tq.loading':        { en: 'Loading the guitar', es: 'Cargando la guitarra' },
    'tq.noLoad':         { en: 'The guitar did not load. Check your internet, then try again.', es: 'La guitarra no se cargó. Revisa tu internet e intenta otra vez.' },
    'tq.retry':          { en: 'Try again', es: 'Intentar otra vez' },
    'tq.pluck':          { en: 'Pluck again', es: 'Pulsar otra vez' },
    'tq.check':          { en: 'Check my guitar', es: 'Revisar mi guitarra' },
    'tq.tighten':        { en: 'Tighten / higher', es: 'Apretar / más alta' },
    'tq.loosen':         { en: 'Loosen / lower', es: 'Aflojar / más baja' },
    'tq.off':            { en: 'Not in tune yet: {list}. Fix and check again.', es: 'Todavía sin afinar: {list}. Corrige y revisa otra vez.' },
    'tq.snap':           { en: 'The {s} string is too tight and broke. Start again with a new guitar.', es: 'La cuerda {s} quedó muy tensa y se rompió. Empieza otra vez con una guitarra nueva.' },
    'tq.fresh':          { en: 'Start with a new guitar', es: 'Empezar con una guitarra nueva' },
    'tq.pass':           { en: 'You passed. All six strings are in tune.', es: 'Pasaste. Las seis cuerdas están afinadas.' },
    'tq.passNext':       { en: 'Tell your teacher you are ready for a real guitar.', es: 'Dile a tu maestro que estás listo para una guitarra de verdad.' },
    'tq.again':          { en: 'Take the quiz again', es: 'Hacer la prueba otra vez' },

    // ── Spot the mistake (step.drill 'spot' — app/drills-spot.js renderSpot; ca-57, 2026-11-28) ──
    'spot.head':         { en: '{song} · {section}', es: '{song} · {section}' },
    'spot.meta':         { en: '{total} rounds · {bpm} BPM', es: '{total} rondas · {bpm} BPM' },
    'spot.introNotes':   { en: 'Tap the note that sounds wrong; get {pass} of {total}.', es: 'Toca la nota que suena mal; acierta {pass} de {total}.' },
    'spot.introChords':  { en: 'Tap the chord that sounds wrong; get {pass} of {total}.', es: 'Toca el acorde que suena mal; acierta {pass} de {total}.' },
    'spot.pass':         { en: '{pass} of {total} rounds finishes this step.', es: '{pass} de {total} rondas termina este paso.' },
    'spot.start':        { en: 'Start', es: 'Empezar' },
    'spot.stop':         { en: 'Stop', es: 'Detener' },
    'spot.round':        { en: 'Round {n} of {total}', es: 'Ronda {n} de {total}' },
    'spot.streak':       { en: 'Streak {n}', es: 'Racha {n}' },
    'spot.countIn':      { en: 'Count in', es: 'Cuenta' },
    'spot.listen':       { en: 'Listen', es: 'Escucha' },
    'spot.pick':         { en: 'Where did it go wrong?', es: '¿Dónde estuvo el error?' },
    'spot.replay':       { en: 'Play again ({n} left)', es: 'Otra vez ({n} más)' },
    'spot.next':         { en: 'Next round', es: 'Siguiente ronda' },
    'spot.finish':       { en: 'See your score', es: 'Ver tu resultado' },
    'spot.colNote':      { en: 'Note {n}, {name}', es: 'Nota {n}, {name}' },
    'spot.colChord':     { en: 'Chord {n}, {name}', es: 'Acorde {n}, {name}' },
    'spot.fbHitNote':    { en: '✓ Note {n}: it played fret {wrong}, the tab says {right}.', es: '✓ Nota {n}: sonó el traste {wrong}, la tablatura dice {right}.' },
    'spot.fbHitChord':   { en: '✓ Chord {n}: it played {wrong}, the page says {right}.', es: '✓ Acorde {n}: sonó {wrong}, la página dice {right}.' },
    'spot.fbMissNote':   { en: 'Not that one. It was note {n}: fret {wrong}, the tab says {right}.', es: 'No era esa. Era la nota {n}: traste {wrong}, la tablatura dice {right}.' },
    'spot.fbMissChord':  { en: 'Not that one. It was chord {n}: {wrong}, the page says {right}.', es: 'No era ese. Era el acorde {n}: {wrong}, la página dice {right}.' },
    'spot.score':        { en: '{n} of {total}', es: '{n} de {total}' },
    'spot.bestStreak':   { en: 'Longest streak: {n}', es: 'Racha más larga: {n}' },
    'spot.verdictPass':  { en: '{n} of {total} right. Press Got it to finish this step.', es: '{n} de {total} aciertos. Pulsa «Lo tengo» para terminar este paso.' },
    'spot.verdictAgain': { en: '{pass} of {total} finishes this step. Go again.', es: '{pass} de {total} termina este paso. Inténtalo otra vez.' },
    'spot.again':        { en: 'Go again', es: 'Otra vez' },
    'spot.micOn':        { en: 'The mic is on in another card. Turn it off to hear the line.', es: 'El micrófono está encendido en otra tarjeta. Apágalo para escuchar la línea.' },

    // ── Name the power chord (step.drill 'pcname' — app.js renderPowerName) ──
    'pwn.head':          { en: 'Frets {min}–{max} · low E and A strings', es: 'Trastes {min}–{max} · cuerdas Mi grave y La' },
    'pwn.modeName':      { en: 'Fret to name', es: 'Del traste al nombre' },
    'pwn.modeFret':      { en: 'Name to fret', es: 'Del nombre al traste' },
    'pwn.modeBoth':      { en: 'Both ways', es: 'En los dos sentidos' },
    'pwn.introName':     { en: 'Pick the name of the power chord whose root is the dot with the ?.',
                           es: 'Elige el nombre del acorde de potencia cuya raíz es el punto con el ?.' },
    'pwn.introFret':     { en: 'Tap the root of the power chord on the low E or A string.',
                           es: 'Toca la raíz del acorde de potencia en la cuerda Mi grave o en la cuerda La.' },
    'pwn.introBoth':     { en: 'Pick the chord\'s name when a chord lights up, and tap its root when a name comes up.',
                           es: 'Elige el nombre del acorde cuando se ilumina un acorde y toca su raíz cuando aparece un nombre.' },
    'pwn.answer':        { en: 'Show answer', es: 'Mostrar la respuesta' },
    'pwn.on':            { en: 'On', es: 'Sí' },
    'pwn.off':           { en: 'Off', es: 'No' },
    'pwn.start':         { en: 'Start', es: 'Empezar' },
    'pwn.passLine':      { en: '{pass} of {total} with Show answer off finishes this step.', es: '{pass} de {total} con la respuesta apagada termina este paso.' },
    'pwn.pickAria':      { en: 'Pick the chord name', es: 'Elige el nombre del acorde' },
    'pwn.findRoot':      { en: 'Tap the root of', es: 'Toca la raíz de' },
    'pwn.whichChord':    { en: 'Which power chord?', es: '¿Qué acorde de potencia es?' },
    'pwn.metaAnswer':    { en: 'Show answer', es: 'Mostrar la respuesta' },
    'pwn.metaScored':    { en: '10 cards', es: '10 cartas' },
    'pwn.next':          { en: 'Next', es: 'Siguiente' },
    'pwn.stop':          { en: 'Stop', es: 'Detener' },
    'pwn.fbWrongName':   { en: 'Not {pick}. Tap the lit chord.', es: 'No es {pick}. Toca el acorde iluminado.' },
    'pwn.fbWrongFret':   { en: 'That fret is {pick}. Tap the lit root.', es: 'Ese traste es {pick}. Toca la raíz iluminada.' },
    'pwn.fbHitAnswer':   { en: '✓ {chord}', es: '✓ {chord}' },
    'pwn.fbHit':         { en: '✓ {chord} · {where}', es: '✓ {chord} · {where}' },
    'pwn.fbMissName':    { en: 'The chord is {chord}, not {pick}.', es: 'El acorde es {chord}, no {pick}.' },
    'pwn.fbMissFret':    { en: '{chord} is {where}. That fret is {pick}.', es: '{chord} está en {where}. Ese traste es {pick}.' },
    'pwn.spot':          { en: '{string} string, fret {fret}', es: 'cuerda {string}, traste {fret}' },
    'pwn.moreMissed':    { en: '… and {n} more', es: '… y {n} más' },
    'pwn.score':         { en: '{n} of {total}', es: '{n} de {total}' },
    'pwn.verdictPass':   { en: '{pass} of {total} or better. Press Got it to finish this step.', es: '{pass} de {total} o más. Pulsa «Lo tengo» para terminar este paso.' },
    'pwn.verdictAgain':  { en: '{pass} of {total} finishes this step. Go again.', es: '{pass} de {total} termina este paso. Inténtalo otra vez.' },
    'pwn.again':         { en: 'Go again', es: 'Otra vez' },
    'pwn.practiceThese': { en: 'Practice these', es: 'Practica estas' },

    // ── Note Call (step.drill 'notecall' — app.js renderNoteCall) ──
    'nc.head':         { en: 'Frets {min}–{max} · {strings} strings', es: 'Trastes {min}–{max} · cuerdas {strings}' },
    'nc.metaLevel':    { en: 'Level {n} · {bpm} BPM', es: 'Nivel {n} · {bpm} BPM' },
    'nc.intro':        { en: 'Play each note as its name comes up, then tap its fret on the board.',
                         es: 'Toca cada nota cuando aparece su nombre y después toca su traste en el diagrama.' },
    // The same line with the mic on (st.coach): the mic hears the note, so no tap is asked for.
    'nc.introCoach':   { en: 'Play each note as its name comes up; the mic listens for it.',
                         es: 'Toca cada nota cuando aparece su nombre; el micrófono la escucha.' },
    'nc.levelN':       { en: 'Level {n}', es: 'Nivel {n}' },
    'nc.locked':       { en: 'locked', es: 'bloqueado' },
    'nc.descNaturals': { en: 'Natural notes · {bpm} BPM · a new note every {beats} beats',
                         es: 'Notas naturales · {bpm} BPM · una nota nueva cada {beats} tiempos' },
    'nc.descAll':      { en: 'Natural and ♯ notes · {bpm} BPM · a new note every {beats} beats',
                         es: 'Notas naturales y con ♯ · {bpm} BPM · una nota nueva cada {beats} tiempos' },
    'nc.playGuitar':   { en: 'Play it on the guitar', es: 'Tócalo en la guitarra' },
    'nc.on':           { en: 'On', es: 'Sí' },
    'nc.off':          { en: 'Off', es: 'No' },
    'nc.start':        { en: 'Start Level {n}', es: 'Empezar el Nivel {n}' },
    'nc.passLine':     { en: '{pass} of {total} unlocks the next level.', es: '{pass} de {total} desbloquea el siguiente nivel.' },
    'nc.startingMic':  { en: 'Starting the mic…', es: 'Encendiendo el micrófono…' },
    'nc.micDenied':    { en: 'The mic is not available. Tap the frets on the board instead.',
                         es: 'El micrófono no está disponible. Toca los trastes en el diagrama.' },
    'nc.micLost':      { en: 'The mic stopped. Press Start to go again.', es: 'El micrófono se detuvo. Presiona Empezar para intentarlo de nuevo.' },
    'nc.getReady':     { en: 'Count in', es: 'Cuenta' },
    'nc.onString':     { en: '{string} string', es: 'cuerda {string}' },
    'nc.listening':    { en: 'Listening', es: 'Escuchando' },
    'nc.heard':        { en: 'Heard {note}', es: 'Se oyó {note}' },
    'nc.stop':         { en: 'Stop', es: 'Detener' },
    'nc.fbHit':        { en: '✓ {note} · {string} string, fret {fret}', es: '✓ {note} · cuerda {string}, traste {fret}' },
    'nc.fbMiss':       { en: '{note} on the {string} string is fret {fret}.', es: '{note} en la cuerda {string} está en el traste {fret}.' },
    'nc.fbWrong':      { en: 'That fret is {pick}. {note} on the {string} string is fret {fret}.',
                         es: 'Ese traste es {pick}. {note} en la cuerda {string} está en el traste {fret}.' },
    'nc.score':        { en: '{n} of {total}', es: '{n} de {total}' },
    'nc.verdictUnlocked': { en: 'Level {n} is unlocked.', es: 'El Nivel {n} está desbloqueado.' },
    'nc.verdictAgain': { en: '{pass} of {total} unlocks the next level. Play the notes below, then go again.',
                         es: '{pass} de {total} desbloquea el siguiente nivel. Toca las notas de abajo y vuelve a intentarlo.' },
    'nc.verdictFaster': { en: 'Level 5 is now {bpm} BPM.', es: 'El Nivel 5 ahora va a {bpm} BPM.' },
    'nc.verdictTop':   { en: 'Level 5 is at the top speed.', es: 'El Nivel 5 está en la velocidad máxima.' },
    'nc.playAt':       { en: 'Play Level 5 at {bpm} BPM', es: 'Tocar el Nivel 5 a {bpm} BPM' },
    'nc.practiceThese': { en: 'Practice these', es: 'Practica estas' },
    'nc.rowFret':      { en: 'fret {fret}', es: 'traste {fret}' },
    'nc.clean':        { en: 'No misses this round.', es: 'Ningún error en esta ronda.' },
    'nc.again':        { en: 'Same level again', es: 'Repetir el nivel' },
    'nc.levels':       { en: 'Pick a level', es: 'Elegir nivel' },
    'nc.answer':       { en: 'Show answer', es: 'Mostrar la respuesta' },
    'nc.introAnswer':  { en: 'Play each note as its name comes up; then its fret lights up so you can check.',
                         es: 'Toca cada nota cuando aparece su nombre; después se ilumina su traste para que revises.' },
    'nc.pileNaturals': { en: 'Natural notes', es: 'Notas naturales' },
    'nc.pileAll':      { en: 'With ♯ notes', es: 'Con notas ♯' },
    'nc.metaAnswer':   { en: '{bpm} BPM · answer after {s} s', es: '{bpm} BPM · respuesta a los {s} s' },
    'nc.metaPlayAlong': { en: 'Show answer', es: 'Mostrar la respuesta' },
    'nc.startPlain':   { en: 'Start', es: 'Empezar' },
    'nc.slower':       { en: 'Slower', es: 'Más lento' },
    'nc.faster':       { en: 'Faster', es: 'Más rápido' },
    'nc.fbAnswer':     { en: '{note} · {string} string, fret {fret}', es: '{note} · cuerda {string}, traste {fret}' },
    // Power-chord mode of Note Call (drill.power): the call is a chord, the answer is its root fret
    'ncp.intro':        { en: 'Play each power chord as its name comes up, then tap its root fret on the board.',
                          es: 'Toca cada acorde de potencia cuando aparece su nombre y después toca el traste de su raíz en el mástil.' },
    'ncp.introCoach':   { en: 'Play each power chord as its name comes up; the mic listens for the notes of the chord.',
                          es: 'Toca cada acorde de potencia cuando aparece su nombre; el micrófono escucha las notas del acorde.' },
    'ncp.introAnswer':  { en: 'Play each power chord as its name comes up; then its root fret lights up so you can check.',
                          es: 'Toca cada acorde de potencia cuando aparece su nombre; luego se ilumina el traste de su raíz para que revises.' },
    'ncp.descNaturals': { en: 'Natural roots · {bpm} BPM · a new chord every {beats} beats',
                          es: 'Raíces naturales · {bpm} BPM · un acorde nuevo cada {beats} tiempos' },
    'ncp.descAll':      { en: 'Natural and ♯ roots · {bpm} BPM · a new chord every {beats} beats',
                          es: 'Raíces naturales y con ♯ · {bpm} BPM · un acorde nuevo cada {beats} tiempos' },
    'ncp.pileNaturals': { en: 'Natural roots', es: 'Raíces naturales' },
    'ncp.pileAll':      { en: 'With ♯ roots', es: 'Con raíces ♯' },
    'ncp.onString':     { en: 'root on the {string} string', es: 'raíz en la cuerda {string}' },
    'ncp.fbHit':        { en: '✓ {note} · root on the {string} string, fret {fret}', es: '✓ {note} · raíz en la cuerda {string}, traste {fret}' },
    'ncp.fbMiss':       { en: 'The root of {note} is on the {string} string, fret {fret}. The 5th is on the {fifthString} string, fret {fifth}.',
                          es: 'La raíz de {note} está en la cuerda {string}, traste {fret}. La quinta está en la cuerda {fifthString}, traste {fifth}.' },
    'ncp.fbWrong':      { en: 'That fret is {pick}. The root of {note} is on the {string} string, fret {fret}.',
                          es: 'Ese traste es {pick}. La raíz de {note} está en la cuerda {string}, traste {fret}.' },
    'ncp.fbAnswer':     { en: '{note} · root on the {string} string, fret {fret} · 5th on the {fifthString} string, fret {fifth}',
                          es: '{note} · raíz en la cuerda {string}, traste {fret} · quinta en la cuerda {fifthString}, traste {fifth}' },
    'ncp.verdictAgain': { en: '{pass} of {total} unlocks the next level. Play the chords below, then go again.',
                         es: '{pass} de {total} desbloquea el siguiente nivel. Toca los acordes de abajo y vuelve a intentarlo.' },
    'ncp.practiceThese': { en: 'Practice these', es: 'Practica estos' },
    'ncp.rowFret':      { en: 'root at fret {fret}', es: 'raíz en el traste {fret}' },
    'drill.clean':           { en: 'Nothing — clean run.', es: 'Nada — vuelta limpia.' },
    'drill.cleanNext':       { en: 'try the sharps pile', es: 'prueba el montón con sostenidos' },
    'drill.again':           { en: 'Deal again', es: 'Repartir de nuevo' },
    'drill.changePile':      { en: 'Change pile', es: 'Cambiar montón' },
    'drill.checkOff':        { en: 'Check this skill off', es: 'Marcar esta destreza' },
    'drill.checkedOff':      { en: 'Checked off', es: 'Marcada' },

    // ── Card Deck drill (the digital twin of the paper flashcard piles) ──
    'deck.numerals-C':       { en: 'Numeral deck — key of C', es: 'Baraja de números — tonalidad de C' },
    'deck.numerals-letitbe': { en: 'Numeral deck — I · V · vi · IV', es: 'Baraja de números — I · V · vi · IV' },
    'deck.relative-pairs':   { en: 'Relative pairs', es: 'Pares relativos' },
    'deck.minor-keys-box1':  { en: 'Minor keys — box 1', es: 'Tonalidades menores — caja 1' },
    'deck.naturals':         { en: 'Natural note deck', es: 'Baraja de notas naturales' },
    'deck.naturals-lowE':    { en: 'Low E string note deck', es: 'Baraja de notas de la cuerda Mi grave' },
    'deck.naturals-A':       { en: 'A string note deck', es: 'Baraja de notas de la cuerda La' },
    'deck.naturals-plus':    { en: 'Natural + sharp/flat note deck', es: 'Baraja de notas naturales + sostenidos/bemoles' },
    'deck.keys-IIVV':        { en: 'Key deck — I–IV–V', es: 'Baraja de tonalidades — I–IV–V' },
    'deck.key-inventory':    { en: 'Key-detective deck', es: 'Baraja detective de tonalidades' },
    'deck.power-chord-shapes':{ en: 'Power chord shape deck', es: 'Baraja de formas de acorde de potencia' },
    'deck.e5-vs-emajor':     { en: 'Power vs. full chord deck', es: 'Baraja de acorde de potencia vs. completo' },
    'deck.chords-group1':    { en: 'Group 1 chord deck', es: 'Baraja de acordes del grupo 1' },
    'deck.chords-m4':        { en: 'Module 4 chord deck', es: 'Baraja de acordes del módulo 4' },
    'deck.headMeta':         { en: '{n} cards', es: '{n} cartas' },
    'deck.cardOf':           { en: 'Card {n} of {total}', es: 'Carta {n} de {total}' },
    'deck.introOne':         { en: 'Do what each card says; a card you miss comes back later.',
                               es: 'Haz lo que dice cada carta; si fallas una, vuelve más adelante.' },
    'deck.introTwo':         { en: 'Say the answer out loud BEFORE you tap the card.',
                               es: 'Di la respuesta en voz alta ANTES de tocar la carta.' },
    'deck.start':            { en: 'Shuffle and deal', es: 'Barajar y repartir' },
    'deck.check':            { en: 'Check the answer', es: 'Ver la respuesta' },
    'deck.done':             { en: 'Done', es: 'Listo' },
    'deck.hadIt':            { en: 'Had it', es: 'La tenía' },
    'deck.putBack':          { en: 'Put it back', es: 'Devolverla al montón' },
    'deck.best':             { en: 'Best: {n}/{total}', es: 'Mejor: {n}/{total}' },
    'deck.scoreSub':         { en: 'right on the first deal', es: 'correctas al primer reparto' },
    'deck.verdictGood':      { en: 'Clean run — every card first try.', es: 'Vuelta limpia — cada carta al primer intento.' },
    'deck.verdictMid':       { en: 'Shuffle and run it again.', es: 'Baraja y hazlo de nuevo.' },
    'deck.again':            { en: 'Shuffle again', es: 'Barajar de nuevo' },
    'deck.kNumeral':         { en: 'play this numeral', es: 'toca este número' },
    'deck.kChord':           { en: 'that chord is', es: 'ese acorde es' },
    'deck.kMajorKey':        { en: 'major key', es: 'tonalidad mayor' },
    'deck.kRelMinor':        { en: 'relative minor', es: 'relativa menor' },
    'deck.kKey':             { en: 'key', es: 'tonalidad' },
    'deck.kFretLowE':        { en: 'fret on the low E string', es: 'traste en la cuerda Mi grave' },
    'deck.kFretA':           { en: 'fret on the A string', es: 'traste en la cuerda La' },
    'deck.kFretDG':          { en: 'fret on the D string · on the G string', es: 'traste en la cuerda Re · en la cuerda Sol' },
    'deck.kBoxFret':         { en: 'box 1 starts at fret', es: 'la caja 1 empieza en el traste' },
    'deck.kNote':            { en: 'find this note', es: 'encuentra esta nota' },
    'deck.kChordSet':        { en: 'chord set', es: 'conjunto de acordes' },
    'deck.kPlayChord':       { en: 'play this chord', es: 'toca este acorde' },
    'deck.kChordName':       { en: 'play this chord', es: 'toca este acorde' },
    'deck.hPlayChord':       { en: 'Play it, then move on.', es: 'Tócalo, y sigue.' },
    'deck.hPlayIt':          { en: 'Play that chord, then check yourself.', es: 'Toca ese acorde, y luego revísate.' },
    'deck.hSayIt':           { en: 'Name the relative minor out loud.', es: 'Nombra la relativa menor en voz alta.' },
    'deck.hFindBox':         { en: 'Play minor pentatonic box 1 in that key, then check the fret.',
                               es: 'Toca la caja 1 de la pentatónica menor en esa tonalidad, y luego revisa el traste.' },
    'deck.hFindNote':        { en: 'Find and play it, then move on.', es: 'Encuéntrala, tócala y sigue.' },
    'deck.hPlayIIVV':        { en: 'Play I–IV–V in that key.', es: 'Toca I–IV–V en esa tonalidad.' },
    'deck.hNameKey':         { en: 'Find the single family that contains every chord in the set — say the key out loud, then check.',
                               es: 'Encuentra la única familia que contiene todos los acordes del conjunto — di la tonalidad en voz alta, y luego revisa.' },

    // ── Ear Spark drill (hidden sequence, played not written) ──
    'ear.openStrings':       { en: 'Ear Spark — open strings', es: 'Chispa auditiva — cuerdas al aire' },
    'ear.lowEFrets':         { en: 'Ear Spark — low E, frets 0–5', es: 'Chispa auditiva — Mi grave, trastes 0–5' },
    'ear.amBassAD':          { en: 'Ear Spark — A-string vs. D-string bass (Am)', es: 'Chispa auditiva — bajo en La vs. Re (Am)' },
    'ear.headMeta':          { en: '{n} notes', es: '{n} notas' },
    'ear.intro':             { en: 'The deck draws {n} at random and plays them — you never see which. Name them back in order, then check.',
                               es: 'La baraja saca {n} al azar y las toca — nunca ves cuáles son. Nómbralas en orden y luego revisa.' },
    'ear.start':             { en: 'Deal and play', es: 'Repartir y tocar' },
    'ear.named':             { en: '{n} / {total} named', es: '{n} / {total} nombradas' },
    'ear.playAgain':         { en: 'Play again', es: 'Tocar de nuevo' },
    'ear.hearAgain':         { en: 'Hear it again', es: 'Escuchar de nuevo' },
    'ear.undo':              { en: 'Undo', es: 'Deshacer' },
    'ear.check':             { en: 'Check my answers', es: 'Revisar mis respuestas' },
    'ear.revealed':          { en: 'Revealed', es: 'Revelado' },
    'ear.dealMore':          { en: 'Deal again', es: 'Repartir de nuevo' },
    'ear.scoreSub':          { en: 'named by ear', es: 'nombradas de oído' },
    'ear.kString':           { en: 'string', es: 'cuerda' },
    'ear.kFret':             { en: 'fret', es: 'traste' },
    'ear.kBassString':       { en: 'bass string', es: 'cuerda grave' },
    'ear.kStringHint':       { en: 'Thickest to thinnest is E–A–D–G–B–e.', es: 'De la más gruesa a la más delgada: Mi grave – La – Re – Sol – Si – mi aguda.' },
    'ear.kFretHint':         { en: 'Every note is on the low E string, frets 0–5.', es: 'Cada nota está en la cuerda Mi grave, trastes 0–5.' },
    'ear.kBassStringHint':   { en: 'A string is Am\'s root and rings lower; D string is Dm\'s root, a fourth higher.',
                               es: 'La cuerda La es la raíz de Am y suena más grave; la cuerda Re es la raíz de Dm, una cuarta más aguda.' },

    // ── tempo ladder practice panel (personal-record history) ──
    'pr.latest':             { en: 'Latest: {v}', es: 'Último: {v}' },
    'pr.best':               { en: 'Best: {v}', es: 'Mejor: {v}' },
    'pr.noneYet':            { en: 'No personal record yet — set your first!', es: 'Aún no hay récord personal — ¡marca el primero!' },
    'pr.historyTitle':       { en: 'Your recent attempts, oldest first', es: 'Tus intentos recientes, del más antiguo al más nuevo' },
    'pr.unitBpm':            { en: 'BPM', es: 'BPM' },
    'pr.unitCount':          { en: 'times', es: 'veces' },
    'pr.inputAria':          { en: 'Enter your new personal record', es: 'Escribe tu nuevo récord personal' },

    // ── "Keep it sharp" spaced-review card ──
    'review.title':          { en: 'Keep it sharp', es: 'Mantenlo fresco' },
    'review.explainer':      { en: 'Play each skill once to keep it fresh.',
                               es: 'Toca cada destreza una vez para mantenerla fresca.' },
    'review.practiceAgain':  { en: 'Practice again', es: 'Practicar de nuevo' },

    // ── Find-the-Note: remaining string names (glossary: solfège names,
    //    matching fret.stringLowE 'Mi grave' / fret.stringA 'La') ──
    'fret.stringD':          { en: 'D', es: 'Re' },
    'fret.stringG':          { en: 'G', es: 'Sol' },
    'fret.stringB':          { en: 'B', es: 'Si' },
    'fret.stringHighE':      { en: 'high e', es: 'mi aguda' },

    // ── Fretboard/string diagram labels (guitar-diagrams.js) — the full
    //    "Low E (6th string)" form used in popup + panel titles, plus the
    //    single-note caption. Solfège names, matching fret.string* above. ──
    'diagram.stringLowE':    { en: 'Low E (6th string)',  es: 'Mi grave (6.ª cuerda)' },
    'diagram.stringA':       { en: 'A (5th string)',      es: 'La (5.ª cuerda)' },
    'diagram.stringD':       { en: 'D (4th string)',      es: 'Re (4.ª cuerda)' },
    'diagram.stringG':       { en: 'G (3rd string)',      es: 'Sol (3.ª cuerda)' },
    'diagram.stringB':       { en: 'B (2nd string)',      es: 'Si (2.ª cuerda)' },
    'diagram.stringHighE':   { en: 'High E (1st string)', es: 'Mi aguda (1.ª cuerda)' },
    'diagram.noteOpen':      { en: '{note} · {string} open', es: '{note} · cuerda {string} al aire' },
    'diagram.noteFret':      { en: '{note} · {string} string, {ord} fret',
                               es: '{note} · cuerda {string}, traste {ord}' },
    // ── Chord-diagram accessible description (chordDiagramSVG, guitar-
    //    diagrams.js) — a screen-reader student gets the fingering, not just
    //    the chord name printed beside the box. {parts} is a joined list of
    //    the per-string fragments below. ──
    'diagram.chordAriaLabel': { en: 'Chord diagram: {parts}', es: 'Diagrama de acorde: {parts}' },
    'diagram.chordAriaOpen':  { en: '{string} open', es: '{string} al aire' },
    'diagram.chordAriaMuted': { en: '{string} muted', es: '{string} apagada' },
    'diagram.chordAriaFret':  { en: '{string} fret {fret}', es: '{string} traste {fret}' },

    // ── Sequential-gate messages + locked-pill tooltips/aria ──
    'gate.lockedUntilAria':  { en: '{set} — locked until {prev} is finished', es: '{set} — bloqueada hasta terminar la {prev}' },
    'gate.lockedTitle':      { en: 'Locked — mark every skill in {prev} as "I\'ve got it!" to unlock {set}.',
                               es: 'Bloqueada — marca cada destreza de la {prev} como "¡Ya lo tengo!" para desbloquear la {set}.' },
    'gate.finishFirstLong':  { en: 'Finish {prev} first — mark all its skills "I\'ve got it!" to unlock {set}.',
                               es: 'Primero termina la {prev} — marca todas sus destrezas con "¡Ya lo tengo!" para desbloquear la {set}.' },
    'gate.finishFirstShort': { en: 'Finish {prev} first to unlock {set}.', es: 'Primero termina la {prev} para desbloquear la {set}.' },
    'gate.unlocksAfter':     { en: '{set} unlocks after you finish {prev}.', es: 'La {set} se desbloquea cuando termines la {prev}.' },
    'gate.reviewPreviewTitle': { en: 'Preview only — finish marking every skill on every set as "I\'ve got it!" to open this review.',
                               es: 'Solo vista previa — termina de marcar cada destreza de cada unidad con "¡Ya lo tengo!" para abrir este repaso.' },
    'gate.pillAllComplete':  { en: '{set} — all {total} skills complete', es: '{set} — las {total} destrezas completas' },
    'gate.pillProgress':     { en: '{set} — {done} of {total} skills done', es: '{set} — {done} de {total} destrezas listas' },
    // ── Set peek (read-only preview of a locked set) — EN and ES both final (ES swept 2026-08-04) ──
    'gate.peekBanner':       { en: 'Preview — finish {prev} first to start working here.',
                               es: 'Vista previa — primero termina {prev} para empezar a trabajar aquí.' },
    'gate.peekPillTitle':    { en: 'Preview available — finish {prev} to unlock.',
                               es: 'Vista previa disponible — termina {prev} para desbloquear.' },
    // ── Cross-module gate (Set 1 locked until the PREVIOUS MODULE + its Module
    // Review are done) — module-flavored twins of the four strings above, used
    // only for a module's Set 1. EN and ES both final (ES swept 2026-08-04).
    'gate.peekPillTitleModule': { en: 'Preview available — finish Module {num} ({mod}) to unlock.',
                               es: 'Vista previa disponible — termina el Módulo {num} ({mod}) para desbloquear.' },
    'gate.peekBannerModule': { en: 'Preview — finish Module {num} ({mod}), including its Module Review, to start working here.',
                               es: 'Vista previa — termina el Módulo {num} ({mod}), incluido su Repaso del módulo, para empezar a trabajar aquí.' },
    'gate.finishFirstShortModule': { en: 'Finish Module {num} first to start {set}.',
                               es: 'Primero termina el Módulo {num} para empezar la {set}.' },
    'gate.unlocksAfterModule': { en: '{set} unlocks after Module {num} ({mod}) is finished — every set and its Module Review.',
                               es: '{set} se desbloquea cuando termines el Módulo {num} ({mod}) — cada unidad y su Repaso del módulo.' },

    // ── Skills-checklist cell aria-labels (fuller than the title tooltips) ──
    'skill.ariaStillWorking': { en: 'Still working on it: {skill}', es: 'Todavía lo estoy practicando: {skill}' },
    'skill.ariaGotIt':        { en: "I've got it: {skill}", es: 'Ya lo tengo: {skill}' },

    // ── ♪ Songs hub panel ──
    'hub.allSongs':          { en: 'All the songs', es: 'Todas las canciones' },
    'hub.loading':           { en: 'Loading the song list…', es: 'Cargando la lista de canciones…' },
    'hub.tagCore':           { en: 'Core', es: 'Principal' },
    'hub.tagChoice':         { en: 'Choice', es: 'A elección' },
    /* Song-list badges. All four agree with "canción" (feminine). "Complementaria"
       is Jonathan's call (2026-08-08) over the shorter "Extra" — it's the widest
       badge on the page, so check the song rows if this text ever changes. */
    'hub.tagFocus':          { en: 'Focus', es: 'Destacada' },
    'hub.tagSupp':           { en: 'Supp', es: 'Complementaria' },
    // Play along (2026-10-01): heading wording is Jonathan's. Since 2026-10-05
    // the Songs page has no Play Along section — each Core song row carries a
    // "Play Along" link to its whole-song card — but In-Class Activities still
    // heads an undated "Play Along now" card with this title.
    'hub.playAlongTitle':    { en: 'Play Along with the TAB/Chords', es: 'Toca con la TAB y los acordes' },
    'hub.playAlong':         { en: 'Play Along', es: 'Toca con la canción' },
    'hub.verSolo':           { en: 'Solo track', es: 'Pista para solos' },
    // The song library (2026-10-20, caIsLibrarySong in app.js): every
    // `library: true` practice card, for the whole class.
    'hub.libraryTitle':      { en: 'More Play Along songs', es: 'Más canciones para tocar con la banda' },
    // The song list (Jonathan, 2026-12-02, mockup B): one row per library song; its column heads sort, its own
    // language buttons (songsLibraryHtml, app/explore.js). 'hub.sort.*' above name each order in the heads' titles.
    'hub.sort.chords':       { en: 'Fewest chords', es: 'Menos acordes' },
    'hub.libColSong':        { en: 'Song', es: 'Canción' },       // the song list's column heads (each one sorts)
    'hub.libColChords':      { en: 'Chords', es: 'Acordes' },
    'hub.libColAdded':       { en: 'Added', es: 'Agregada' },
    'hub.libNew':            { en: 'New', es: 'Nueva' },
    'hub.libLang':           { en: 'Language', es: 'Idioma' },
    'hub.libLang.all':       { en: 'All', es: 'Todas' },
    'hub.libLang.es':        { en: 'Spanish', es: 'Español' },
    'hub.libLang.en':        { en: 'English', es: 'Inglés' },
    'hub.libChordPractice':  { en: 'Chord practice', es: 'Práctica de acordes' },
    'hub.sortBy':            { en: 'Sort by', es: 'Ordenar por' },
    'hub.sort.title':        { en: 'Title', es: 'Título' },
    'hub.sort.artist':       { en: 'Artist', es: 'Artista' },
    'hub.sort.genre':        { en: 'Genre', es: 'Género' },
    'hub.sort.level':        { en: 'Easiest first', es: 'Más fácil primero' },
    'hub.sort.added':        { en: 'Date added', es: 'Fecha de alta' },
    'hub.groupCount':        { en: '{n} songs', es: '{n} canciones' },   // the song list's count (all shown)
    // THE SONG LIST (Jonathan, 2026-12-13, "One A–Z list of every song"; songsLibraryHtml, app/explore.js): the Find
    // box, the Show buttons, the count when some are left out, the Versions column, the line when nothing matches.
    'hub.find':              { en: 'Find a song', es: 'Buscar una canción' },
    'hub.findPlaceholder':   { en: 'Song or artist', es: 'Canción o artista' },
    'hub.show':              { en: 'Show', es: 'Mostrar' },
    'hub.show.all':          { en: 'All songs', es: 'Todas las canciones' },
    'hub.show.core':         { en: 'Core songs', es: 'Principales' },
    'hub.countOf':           { en: '{n} of {all} songs', es: '{n} de {all} canciones' },
    'hub.libColVersions':    { en: 'Versions', es: 'Versiones' },
    'hub.libColGenre':       { en: 'Genre', es: 'Género' },
    'hub.libColLevel':       { en: 'Difficulty', es: 'Dificultad' },
    'hub.level.easy':        { en: 'Easy', es: 'Fácil' },
    'hub.level.medium':      { en: 'Medium', es: 'Media' },
    'hub.level.hard':        { en: 'Hard', es: 'Difícil' },
    'hub.genreLabel':        { en: 'Genre', es: 'Género' },
    'hub.genreAll':          { en: 'All genres', es: 'Todos los géneros' },
    'hub.verFullPower':      { en: 'Full / Power chords', es: 'Acordes completos / de potencia' },
    'hub.genre.rock':        { en: 'Rock', es: 'Rock' },
    'hub.genre.pop':         { en: 'Pop', es: 'Pop' },
    'hub.genre.latin':       { en: 'Latin rock & pop', es: 'Rock y pop latino' },
    'hub.genre.regional':    { en: 'Regional Mexican', es: 'Regional mexicano' },
    'hub.genre.soul':        { en: 'Soul & R&B', es: 'Soul y R&B' },
    'hub.genre.blues':       { en: 'Blues', es: 'Blues' },
    'hub.genre.reggae':      { en: 'Reggae', es: 'Reggae' },
    'hub.genre.folk':        { en: 'Folk & country', es: 'Folk y country' },
    'hub.genre.traditional': { en: 'Traditional & holiday', es: 'Tradicional y de fiestas' },
    'hub.genre.tv':          { en: 'TV & film', es: 'Cine y TV' },
    'hub.genre.other':       { en: 'Other', es: 'Otro' },
    'hub.verSingleNotes':    { en: 'Single notes', es: 'Notas individuales' },
    'hub.verSheet':          { en: 'Chord sheet', es: 'Hoja de acordes' },
    'hub.noMatch':           { en: 'No song matches. Try fewer letters, or press All songs.', es: 'Ninguna canción coincide. Prueba con menos letras o toca Todas las canciones.' },
    'hub.noMatchFilters':    { en: 'No song fits these picks. Pick another genre or language.', es: 'Ninguna canción cumple con estas opciones. Elige otro género u otro idioma.' },
    // VIDEO-ONLY SONGS (Jonathan, 2026-12-14: "Move them to a different page but hide it"; songsVideoOnlyHtml,
    // app/explore.js): the page of the songs with videos and no card, shown only in the teacher console. Its title, the
    // line under it, its links column, the line with no song on it, and what anyone else sees in its place.
    'hub.videoOnly.title':   { en: 'Video-only songs', es: 'Canciones solo con videos' },
    'hub.videoOnly.intro':   { en: 'These songs have videos but no card to play along with, so students do not see them on the Songs page or in the search. Nothing is deleted: a song goes back on the Songs page when it gets a card.', es: 'Estas canciones tienen videos pero no tienen una tarjeta para tocar con la canción, así que los estudiantes no las ven en la página de Canciones ni en la búsqueda. No se borra nada: una canción vuelve a la página de Canciones cuando tiene una tarjeta.' },
    'hub.videoOnly.links':   { en: 'Videos and links', es: 'Videos y enlaces' },
    'hub.videoOnly.none':    { en: 'Every song has a card to play along with.', es: 'Todas las canciones tienen una tarjeta para tocar con la canción.' },
    'hub.videoOnly.refused': { en: 'This page is only for the teacher.', es: 'Esta página es solo para el maestro.' },
    // FAVORITES and PROGRESS (Jonathan, 2026-12-13; songsLibraryHtml, app/explore.js): the star on each row (its label
    // names the song; its title says what a press does), the Show button, the line under My favorites with no star yet,
    // the strip at the top of the list (the class songs done: a Play Along card that is a class activity, with Mark
    // complete, not counting the Core songs; the favorites) and each row's "X of Y cards" (the cards with Mark
    // complete). "Favoritas": canciones.
    'hub.favCol':            { en: 'Favorite', es: 'Favorita' },
    'hub.favAria':           { en: 'Favorite: {song}', es: 'Favorita: {song}' },
    'hub.favAdd':            { en: 'Add to my favorites', es: 'Agregar a mis favoritas' },
    'hub.favRemove':         { en: 'Take off my favorites', es: 'Quitar de mis favoritas' },
    'hub.show.fav':          { en: 'My favorites', es: 'Mis favoritas' },
    'hub.favNone':           { en: 'You have no favorites yet. Press All songs, then the star next to a song.', es: 'Todavía no tienes favoritas. Toca Todas las canciones y luego la estrella junto a una canción.' },
    // The sign-in read of the student's work failed (progressLoadFailed): the stars may be there, only not read, so
    // not "no favorites" (My favorites with no star on the page, and the strip). No "reload" (save.notSaving).
    'hub.favNotLoaded':      { en: 'Your favorites have not loaded. Check the internet connection.', es: 'Tus favoritas no se cargaron. Revisa la conexión a internet.' },
    'hub.favCountNotLoaded': { en: 'Favorites not loaded', es: 'Favoritas sin cargar' },
    // The same failed read with stars on the page (this session's own taps): those are shown, the others not loaded
    // (the strip, and the line under My favorites' rows).
    'hub.favCountOneNotLoaded': { en: '1 favorite, others not loaded', es: '1 favorita, las demás sin cargar' },
    'hub.favCountNotLoadedN': { en: '{n} favorites, others not loaded', es: '{n} favoritas, las demás sin cargar' },
    'hub.favOthersNotLoaded': { en: 'Your other favorites have not loaded. Check the internet connection.', es: 'Tus otras favoritas no se cargaron. Revisa la conexión a internet.' },
    'hub.favCountNone':      { en: 'No favorites yet', es: 'Todavía no tienes favoritas' },
    'hub.favCountOne':       { en: '1 favorite', es: '1 favorita' },
    'hub.favCount':          { en: '{n} favorites', es: '{n} favoritas' },
    'hub.progPlayed':        { en: '{n} of {all} class songs done', es: 'Terminaste {n} de {all} canciones de la clase' },
    'hub.progPlayedOne':     { en: '{n} of 1 class song done', es: 'Terminaste {n} de 1 canción de la clase' },
    'hub.libColProgress':    { en: 'Progress', es: 'Progreso' },
    'hub.cardsOf':           { en: '{n} of {all} cards', es: '{n} de {all} tarjetas' },
    'hub.cardsOfOne':        { en: '{n} of 1 card', es: '{n} de 1 tarjeta' },

    // ── Song requests, top of the Songs page (app/songrequests.js) ──
    'sr.btn':                { en: 'Request a song', es: 'Pedir una canción' },
    'sr.intro':              { en: 'Want to learn a song that is not here? Ask for it. One song a week.', es: '¿Quieres aprender una canción que no está aquí? Pídela. Una canción por semana.' },
    'sr.closeAria':          { en: 'Close the song request', es: 'Cerrar la petición de canción' },
    'sr.linkLabel':          { en: 'Paste the YouTube link', es: 'Pega el enlace de YouTube' },
    'sr.songLabel':          { en: 'Song and artist (if you know them)', es: 'Canción y artista (si los sabes)' },
    'sr.qLyrics':            { en: 'Are the lyrics OK for class?', es: '¿La letra es apropiada para la clase?' },
    'sr.qTopic':             { en: 'Is what the song is about OK for class?', es: '¿El tema de la canción es apropiado para la clase?' },
    'sr.yes':                { en: 'Yes', es: 'Sí' },
    'sr.no':                 { en: 'No', es: 'No' },
    'sr.whyLabel':           { en: 'Tell your teacher why you still want it', es: 'Dile a tu maestro por qué todavía la quieres' },
    'sr.whyPlaceholder':     { en: 'For example: there is a clean version.', es: 'Por ejemplo: hay una versión limpia.' },
    'sr.send':               { en: 'Send request', es: 'Enviar petición' },
    'sr.sending':            { en: 'Sending…', es: 'Enviando…' },
    'sr.stillSending':       { en: 'Still sending. It will go through when your connection is back.', es: 'Todavía se está enviando. Se enviará cuando vuelva tu conexión.' },
    'sr.sent':               { en: 'Sent. Your teacher will see it.', es: 'Enviada. Tu maestro la va a ver.' },
    'sr.errNoLink':          { en: 'Paste a YouTube link first.', es: 'Primero pega un enlace de YouTube.' },
    'sr.errBadLink':         { en: 'That is not a link to a YouTube video. Copy the link from YouTube and paste it here.', es: 'Ese no es un enlace a un video de YouTube. Copia el enlace de YouTube y pégalo aquí.' },
    'sr.errAnswer':          { en: 'Answer both questions.', es: 'Contesta las dos preguntas.' },
    'sr.errWhy':             { en: 'You answered No. Tell your teacher why you still want it.', es: 'Contestaste que no. Dile a tu maestro por qué todavía la quieres.' },
    'sr.errFailed':          { en: "Couldn't send that. Check your connection and try again.", es: 'No se pudo enviar. Revisa tu conexión e inténtalo otra vez.' },
    'sr.errDate':            { en: "Couldn't send that. Check that this Chromebook's date is right, then try again.", es: 'No se pudo enviar. Revisa que la fecha de esta Chromebook sea correcta e inténtalo otra vez.' },
    'sr.errAlready':         { en: 'You already asked for a song this week.', es: 'Ya pediste una canción esta semana.' },
    'sr.closed':             { en: 'Song requests are not open yet.', es: 'Todavía no se pueden pedir canciones.' },
    'sr.devBypass':          { en: 'Dev bypass cannot send a song request — nothing saves.', es: 'El modo de prueba no puede pedir canciones: nada se guarda.' },
    'sr.loading':            { en: 'Loading your song requests…', es: 'Cargando tus peticiones de canciones…' },
    'sr.loadFailed':         { en: "Couldn't load your song requests. Check your connection.", es: 'No se pudieron cargar tus peticiones de canciones. Revisa tu conexión.' },
    // {day}: the day next week starts, written out ("Monday, November 23" / "lunes, 23 de noviembre").
    'sr.weekUsed':           { en: 'You asked for a song this week. You can ask again on {day}.', es: 'Ya pediste una canción esta semana. Puedes pedir otra el {day}.' },
    'sr.mineTitle':          { en: 'Your song requests', es: 'Tus peticiones de canciones' },
    'sr.untitled':           { en: 'YouTube video', es: 'Video de YouTube' },
    'sr.stateAsked':         { en: 'Asked', es: 'Pedida' },
    'sr.stateAdding':        { en: 'Your teacher is adding it', es: 'Tu maestro la va a agregar' },
    'sr.stateDeclined':      { en: 'Not this one', es: 'Esta no' },
    'sr.note':               { en: 'Your teacher says: {note}', es: 'Tu maestro dice: {note}' },
    'sr.stateAdded':         { en: 'On the site', es: 'Ya está en el sitio' },
    // The pop-up after sign-in when a song asked for is on the Songs page ({title}: the song's title).
    'sr.addedTitle':         { en: 'A song you asked for is on the site', es: 'Una canción que pediste ya está en el sitio' },
    'sr.addedBody':          { en: '{title} is on the Songs page now.', es: '{title} ya está en la página Canciones.' },
    'sr.addedOpen':          { en: 'Open it', es: 'Abrirla' },
    'sr.addedClose':         { en: 'Close', es: 'Cerrar' },

    // ── 🔁 Keep practicing panel ──
    'kp.loading':            { en: 'Loading…', es: 'Cargando…' },
    'kp.emptyHtml':          { en: 'Nothing marked &ldquo;still working on it&rdquo; right now — mark a skill that way on any checklist and it\'ll show up here.',
                               es: 'No hay nada marcado como &ldquo;todavía lo estoy practicando&rdquo; — marca así una destreza en cualquier lista y aparecerá aquí.' },

    // ── 🗓️ Daily Review (spaced review) page ──
    'sr.title':               { en: 'Daily Review', es: 'Repaso del día' },
    'sr.tagline':             { en: 'Play a skill you already learned, one more time.',
                               es: 'Toca una destreza que ya aprendiste, una vez más.' },
    'sr.progress':            { en: '{done} of {total} reviewed today', es: '{done} de {total} repasadas hoy' },
    'sr.daysAgo':             { en: 'Last practiced {n} days ago', es: 'Última práctica hace {n} días' },
    'sr.daysAgo1':            { en: 'Last practiced yesterday', es: 'Última práctica: ayer' },
    'sr.neverSince':          { en: 'Not practiced since you learned it', es: 'Sin practicar desde que la aprendiste' },
    'sr.go':                  { en: 'Practice this', es: 'Practicar esta' },
    'sr.doneToday':           { en: 'Reviewed today', es: 'Repasada hoy' },
    'sr.allDone':             { en: 'All reviewed — old skills, still sharp. +10 XP',
                               es: 'Todas repasadas — destrezas antiguas, siempre a punto. +10 XP' },
    'sr.empty':               { en: 'Nothing to review yet — earn a few skills first, then check back.',
                               es: 'Aún no hay nada para repasar — domina algunas destrezas primero y vuelve después.' },

    // ── ⚡ Daily 5 modal ──
    'daily5.title':          { en: 'Daily 5 — today’s warm-up', es: 'Daily 5 — el calentamiento de hoy' },
    'daily5.closeAria':      { en: 'Close Daily 5', es: 'Cerrar el Daily 5' },
    'daily5.tuneUpBody':     { en: '— tune all six strings until the tuner turns green (use the Tuner in the tools at the bottom of the left menu).',
                               es: '— afina las seis cuerdas hasta que el afinador se ponga verde (usa el Afinador en las herramientas al final del menú izquierdo).' },
    'daily5.warmUp':         { en: 'Warm-up', es: 'Calentamiento' },
    'daily5.todaysDrill':    { en: 'Today’s drill', es: 'El ejercicio de hoy' },
    'daily5.fromModule':     { en: 'from Module {num}, {set}:', es: 'del Módulo {num}, {set}:' },
    'daily5.streak':         { en: '{n}-day streak', es: 'racha de {n} días' },

    // ── Song Journey pages (tabs/journey.js dynamic strings — the page
    //    content itself is hand-translated per-page via data-es) ──
    'journey.progPill':      { en: '{ready} of {n} layers ready', es: '{ready} de {n} capas listas' },
    'journey.saving':        { en: 'Saving…', es: 'Guardando…' },
    'journey.saved':         { en: 'Saved ✓', es: 'Guardado ✓' },
    'journey.saveFailed':    { en: 'Not saved — check the internet connection, then reload the page.',
                               es: 'No se guardó — revisa la conexión a internet y luego actualiza la página.' },
    // A write was refused while the page is up: the ticks are only in the page, a reload would drop them, and the
    // next tick retries (flushSave in tabs/journey.js keeps them dirty). saveFailed is for the Google scripts never loading.
    'journey.saveRetry':     { en: 'Not saved yet — check the internet connection. It keeps trying on its own; don’t close this page yet.',
                               es: 'Todavía no se guardó — revisa la conexión a internet. Sigue intentando solo; no cierres esta página todavía.' },
    // A guest's tick on a Song Journey page (the guest preview link, app/guest.js): the page looks saved and is not.
    'journey.guest':         { en: 'Guest view: this is not saved.', es: 'Vista de invitado: esto no se guarda.' },
    'journey.signin':        { en: 'Sign in on the class site to save your progress',
                               es: 'Inicia sesión en el sitio de la clase para guardar tu progreso' },
    // A private song's sign-in line on a Song Journey page, which has no sign-in button (app/songfiles.js songFileShow).
    'journey.sfSignIn':      { en: 'Sign in on the class site to hear this song.',
                               es: 'Inicia sesión en el sitio de la clase para escuchar esta canción.' },
    // A private song on a Song Journey page whose Google scripts never loaded: nothing on the page loads them again.
    'journey.sfReload':      { en: 'This song didn’t load. Check the internet connection, then reload the page.',
                               es: 'Esta canción no se cargó. Revisa la conexión a internet y luego actualiza la página.' },
    'journey.slow':          { en: 'Slow ({bpm} BPM)', es: 'Lento ({bpm} BPM)' },
    'journey.playalongTitle':{ en: 'Play-along backing track', es: 'Pista de acompañamiento para tocar encima' },
    'journey.trackFabAria':  { en: 'Play backing track', es: 'Reproducir pista de acompañamiento' },
    // Activity gate (Today-first work order, Phase 1) — a bookmarked Journey
    // page is behind the same gate as the main site; journey.js replaces the
    // page body with this card rather than opening it when blocked.
    'journey.gatedTitle':    { en: 'Finish today\'s activity first', es: 'Primero termina la actividad de hoy' },
    'journey.gatedBody':     { en: 'Head back to the site to finish today\'s work — this page will be here when you\'re done.',
                               es: 'Vuelve al sitio para terminar el trabajo de hoy — esta página seguirá aquí cuando termines.' },
    'journey.gatedBtn':      { en: 'Go to In-Class Activities', es: 'Ir a Actividades de clase' },
    // "Take It to a Song" link card (Today-first work order, Phase 3b) — the
    // module ladder's own Take It to a Song steps are replaced by this card,
    // one button per core song that has a Journey layer for that module; a tap
    // opens the song's play-along card when there is one (play-along first).
    'journey.takeItTitle':   { en: 'Take it to a song', es: 'Llévalo a una canción' },
    'journey.takeItSub':     { en: 'Same skill, six songs — pick one.',
                               es: 'Misma destreza, seis canciones — elige una.' },


    // ── 🎧 Listening Coach + 🎮 Games arcade (coach.js — every
    //    student-facing string; render-time t() calls, hand-written ES) ──
    'coach.btnTitle': { en: 'Play it into the mic and get feedback',
      es: 'Tócalo al micrófono y recibe retroalimentación' },
    // Chord-strum flavor of the Coach button (coachChordBtnRowHtml) — different
    // copy from coach.btnTitle above, so it needs its own key, not a reuse.
    'coach.chip.loose': { en: 'counted — but off the beat',
      es: 'contó — pero fuera del tiempo' },
    'coach.chordBtnTitle': { en: '4 count-in clicks, then strum on every beat — the mic listens and gives feedback',
      es: '4 clics de cuenta, luego rasguea en cada tiempo — el micrófono escucha y da retroalimentación' },
    'coach.btn': { en: 'Listening Coach — click here to get feedback',
      es: 'Entrenador de Escucha — haz clic aquí para recibir comentarios' },
    'app.title': { en: 'Guitar Class · Sequoia HS',
      es: 'Clase de guitarra · Sequoia HS' },
    'coach.close': { en: 'Close',
      es: 'Cerrar' },
    'coach.loadFailed': { en: "The Listening Coach didn't load — check the internet connection and try again.",
      es: 'El Entrenador de Escucha no se cargó — revisa la conexión a internet e inténtalo de nuevo.' },
    'coach.closeAria': { en: 'Close Listening Coach',
      es: 'Cerrar el Entrenador de Escucha' },
    'coach.compare': { en: 'Last time: {last} — This time: {now}',
      es: 'La vez pasada: {last} — Esta vez: {now}' },
    'coach.crit.changes.allMany': { en: 'All {n} changes landed on time — the chord change no longer makes you miss the beat.',
      es: 'Los {n} cambios cayeron a tiempo — el cambio de acorde ya no te hace perder el tiempo.' },
    'coach.crit.changes.allOne': { en: 'The change landed on time — the chord change no longer makes you miss the beat.',
      es: 'El cambio cayó a tiempo — el cambio de acorde ya no te hace perder el tiempo.' },
    'coach.crit.changes.late': { en: 'The changes came in late — practice just the change: four slow beats on each chord, and start moving your fingers on beat 4.',
      es: 'Los cambios llegaron tarde — practica solo el cambio: cuatro tiempos lentos en cada acorde, y empieza a mover los dedos en el tiempo 4.' },
    'coach.crit.changes.name': { en: 'Chord changes',
      es: 'Cambios de acorde' },
    'coach.crit.changes.nextChordFallback': { en: 'the next chord',
      es: 'el siguiente acorde' },
    'coach.crit.changes.notApplicable': { en: 'No chord changes in this drill — run a Check on a chord step to light this one up.',
      es: 'No hay cambios de acorde en este ejercicio — haz un chequeo en un paso de acordes para activar esto.' },
    'coach.crit.changes.onlyOne': { en: 'Only one chord here — no changes to judge. Steady strumming is all that matters on this one.',
      es: 'Aquí solo hay un acorde — no hay cambios que juzgar. Lo único que importa aquí es un rasgueo estable.' },
    'coach.crit.changes.some': { en: '{on} of {total} changes landed on time — the change to {to} is the one to practice by itself.',
      es: '{on} de {total} cambios cayeron a tiempo — el cambio a {to} es el que hay que practicar por separado.' },
    'coach.crit.completion.gapAt': { en: 'You got through most of it — there was a pause around beat {beat}; that’s the spot to loop on its own.',
      es: 'Llegaste a la mayor parte — hubo una pausa cerca del tiempo {beat}; ese es el punto para repetir por separado.' },
    'coach.crit.completion.gaps': { en: 'Lots of gaps in that try — drop the BPM and play it again.',
      es: 'Hubo muchos huecos en ese intento — baja el BPM e inténtalo de nuevo.' },
    'coach.crit.completion.great': { en: 'Start to finish with no stops.',
      es: 'De principio a fin sin parar.' },
    'coach.crit.completion.mostly': { en: 'You got through most of it, but I heard nothing on a few beats. Play every beat firmly.',
      es: 'Llegaste a la mayor parte, pero en algunos tiempos no escuché nada. Toca cada tiempo con firmeza.' },
    'coach.crit.completion.name': { en: 'Played it through',
      es: 'Lo tocaste completo' },
    'coach.crit.completion.stoppedPartway': { en: 'You stopped partway — make the chunk smaller: play just the first few notes cleanly, then add one more each time.',
      es: 'Te detuviste a medio camino — haz el fragmento más pequeño: toca solo las primeras notas con limpieza, y agrega una más cada vez.' },
    'coach.crit.pitch.close': { en: 'About {good} of {total} beats sounded right. Watch your fretting hand at the hard spot.',
      es: 'Cerca de {good} de {total} tiempos sonaron bien. Fíjate en tu mano de trastear en la parte difícil.' },
    'coach.crit.pitch.closeQuietChords': { en: 'The chord tones sounded right on {good} of {total} beats. I could not hear the rest clearly. Strum each chord firmly, close to the mic.',
      es: 'Las notas del acorde sonaron bien en {good} de {total} tiempos. No pude escuchar el resto con claridad. Rasguea cada acorde con firmeza, cerca del micrófono.' },
    'coach.crit.pitch.closeQuietMelody': { en: 'You played {good} of {total} notes right. I could not hear the rest clearly. Play each note firmly, close to the mic.',
      es: 'Tocaste bien {good} de {total} notas. No pude escuchar el resto con claridad. Toca cada nota con firmeza, cerca del micrófono.' },
    'coach.crit.pitch.correctPerfect': { en: '{good} of {total} notes correct — a perfect run!',
      es: '{good} de {total} notas correctas — ¡una pasada perfecta!' },
    'coach.crit.pitch.correctWithOct': { en: '{good} of {total} notes correct ({octs} came out an octave off, which still counts).',
      es: '{good} de {total} notas correctas ({octs} salieron una octava fuera, lo cual todavía cuenta).' },
    'coach.crit.pitch.dimChords': { en: 'I heard the strums but not the notes clearly. This round I mostly scored your timing, so read the beat feedback.',
      es: 'Escuché los rasgueos, pero no las notas con claridad. Esta vez califiqué sobre todo tu ritmo, así que lee la retroalimentación del tiempo.' },
    // coach-score.js coachScorePitch, chords: most strums unclear and none right (rule A, 2026-11-18): the chord sound earns nothing this round.
    'coach.crit.pitch.dimChordsNone': { en: 'I heard the strums but no clear chord notes, so the chord sound gets no credit this round. Strum firmly, with the guitar close to the mic.',
      es: 'Escuché los rasgueos, pero no notas claras del acorde, así que esta vez el sonido del acorde no suma. Rasguea con firmeza, con la guitarra cerca del micrófono.' },
    'coach.crit.pitch.greatChords': { en: 'The chord tones sounded correct on {good} of {total} beats.',
      es: 'Las notas del acorde sonaron bien en {good} de {total} tiempos.' },
    'coach.crit.pitch.greatQuietMelody': { en: 'You played {good} of {total} notes right. I could not hear the other {rest} clearly. Play each note firmly, close to the mic.',
      es: 'Tocaste bien {good} de {total} notas. No pude escuchar las otras {rest} con claridad. Toca cada nota con firmeza, cerca del micrófono.' },
    'coach.crit.pitch.greatQuietMelodyOne': { en: 'You played {good} of {total} notes right. I could not hear the other one clearly. Play each note firmly, close to the mic.',
      es: 'Tocaste bien {good} de {total} notas. No pude escuchar la otra con claridad. Toca cada nota con firmeza, cerca del micrófono.' },
    'coach.crit.pitch.nameChords': { en: 'Right chord sound',
      es: 'Sonido correcto del acorde' },
    'coach.crit.pitch.nameMelody': { en: 'Right notes',
      es: 'Notas correctas' },
    'coach.crit.pitch.needsChords': { en: 'The mic wasn’t picking up the chord sound yet — check each finger is on its tip, then strum slowly and let the sound keep ringing.',
      es: 'El micrófono todavía no captaba bien el sonido del acorde — revisa que cada dedo esté en la punta, luego rasguea despacio y deja que el sonido siga sonando.' },
    'coach.crit.pitch.needsMelody': { en: 'I only caught {good} of {total} notes landing — drop the BPM way down and say each note name as you play it.',
      es: 'Solo capté {good} de {total} notas — baja mucho el BPM y di el nombre de cada nota mientras la tocas.' },
    // coach-score.js coachScorePitch, melody, Not yet with no right note (always at least one wrong one): needsMelody would say "I only caught 0 of 8"
    'coach.crit.pitch.needsMelodyNone': { en: 'None of the notes I heard clearly were the written ones. Drop the BPM way down and say each note name as you play it.',
      es: 'Ninguna de las notas que escuché con claridad era la escrita. Baja mucho el BPM y di el nombre de cada nota mientras la tocas.' },
    'coach.crit.pitch.needsQuietChords': { en: 'The chord tones sounded right on {good} of {total} beats. I could not hear the rest clearly. Strum each chord firmly, close to the mic.',
      es: 'Las notas del acorde sonaron bien en {good} de {total} tiempos. No pude escuchar el resto con claridad. Rasguea cada acorde con firmeza, cerca del micrófono.' },
    // coach-score.js coachScorePitch, chords, Not yet with no right strum and no wrong one (some unclear, the rest silent): needsQuietChords would say "right on 0 of 8 beats"
    'coach.crit.pitch.needsQuietChordsNone': { en: 'I could not hear any clear chord notes. Strum each chord firmly, close to the mic.',
      es: 'No pude escuchar ninguna nota clara del acorde. Rasguea cada acorde con firmeza, cerca del micrófono.' },
    'coach.crit.pitch.needsQuietMelody': { en: 'You played {good} of {total} notes right. I could not hear the rest clearly. Play each note firmly, close to the mic.',
      es: 'Tocaste bien {good} de {total} notas. No pude escuchar el resto con claridad. Toca cada nota con firmeza, cerca del micrófono.' },
    'coach.crit.pitch.quietMostAll': { en: 'I could not hear any of your notes clearly. Play each note firmly, close to the mic.',
      es: 'No pude escuchar ninguna de tus notas con claridad. Toca cada nota con firmeza, cerca del micrófono.' },
    'coach.crit.pitch.quietMostMany': { en: 'You played {good} of {total} notes right. I could not hear the others clearly. Play each note firmly, close to the mic.',
      es: 'Tocaste bien {good} de {total} notas. No pude escuchar las otras con claridad. Toca cada nota con firmeza, cerca del micrófono.' },
    'coach.crit.pitch.quietMostOne': { en: 'One note was right. I could not hear the others clearly. Play each note firmly, close to the mic.',
      es: 'Una nota fue correcta. No pude escuchar las otras con claridad. Toca cada nota con firmeza, cerca del micrófono.' },
    'coach.crit.pitch.wrongNote': { en: 'You hit {good} of {total} — your {ordinal} note came out {heard} instead of {expected}; slow down just for that spot.',
      es: 'Acertaste {good} de {total} — tu {ordinal} nota salió {heard} en vez de {expected}; baja la velocidad solo en ese punto.' },
    'coach.crit.tempo.name': { en: 'Steady tempo',
      es: 'Tempo estable' },
    'coach.crit.tempo.slowedDown': { en: 'You slowed down — from ~{b1} to ~{b2} BPM. Tap your foot and follow your foot.',
      es: 'Bajaste el ritmo — de ~{b1} a ~{b2} BPM. Marca el ritmo con el pie y sigue a tu pie.' },
    'coach.crit.tempo.slowedDownSlight': { en: 'You slowed down a little (~{b1} to ~{b2} BPM) — keep the count going in your head after the clicks stop.',
      es: 'Bajaste el ritmo un poco (~{b1} a ~{b2} BPM) — sigue contando en tu cabeza cuando los clics se detengan.' },
    'coach.crit.tempo.spedUp': { en: 'You sped up — from ~{b1} to ~{b2} BPM. Tap your foot and follow your foot.',
      es: 'Aceleraste — de ~{b1} a ~{b2} BPM. Marca el ritmo con el pie y sigue a tu pie.' },
    'coach.crit.tempo.spedUpSlight': { en: 'You sped up a little (~{b1} to ~{b2} BPM) — keep the count going in your head after the clicks stop.',
      es: 'Aceleraste un poco (~{b1} a ~{b2} BPM) — sigue contando en tu cabeza cuando los clics se detengan.' },
    'coach.crit.tempo.steady': { en: 'You held ~{bpm} BPM steady the whole way through.',
      es: 'Mantuviste ~{bpm} BPM estable durante todo el recorrido.' },
    'coach.crit.tempo.tooShort': { en: 'Too short a try to judge tempo drift — play a longer try so the Coach can check your tempo.',
      es: 'El intento fue muy corto para juzgar cambios de tempo — toca un intento más largo para que el Entrenador revise tu tempo.' },
    'coach.crit.tempo.unclear': { en: 'I couldn’t get a clear tempo reading on that try — go again and hit each beat firmly.',
      es: 'No pude obtener una lectura clara del tempo en ese intento — vuelve a intentarlo y toca cada tiempo con firmeza.' },
    'coach.crit.timing.countedEarly': { en: 'The {total} notes I heard all counted — they just kept landing ahead of the beat. Drop the BPM, tap your foot, and let the foot come down first.',
      es: 'Las {total} notas que escuché contaron todas — solo que caían adelante del tiempo. Baja el BPM, marca el ritmo con el pie, y deja que el pie baje primero.' },
    'coach.crit.timing.countedLate': { en: 'The {total} notes I heard all counted — they just kept landing behind the beat. Drop the BPM, tap your foot, and move your hand WITH the foot instead of after it.',
      es: 'Las {total} notas que escuché contaron todas — solo que caían detrás del tiempo. Baja el BPM, marca el ritmo con el pie, y mueve la mano CON el pie, no después.' },
    'coach.crit.timing.great': { en: 'Right on time — {on} of {total} notes landed exactly on the beat.',
      es: 'Justo a tiempo — {on} de {total} notas cayeron exactamente en el tiempo.' },
    'coach.crit.timing.heardEarly': { en: 'I heard {total} notes, but they kept landing ahead of the beat. Drop the BPM, tap your foot, and let the foot come down first.',
      es: 'Escuché {total} notas, pero caían adelante del tiempo. Baja el BPM, marca el ritmo con el pie, y deja que el pie baje primero.' },
    'coach.crit.timing.heardLate': { en: 'I heard {total} notes, but they kept landing behind the beat. Drop the BPM, tap your foot, and move your hand WITH the foot instead of after it.',
      es: 'Escuché {total} notas, pero caían detrás del tiempo. Baja el BPM, marca el ritmo con el pie, y mueve la mano CON el pie, no después.' },
    'coach.crit.timing.heardNeedsWork': { en: 'I heard {total} notes, but they weren’t lining up with the beat yet. Drop the BPM, tap your foot, and make the foot and the pick move together.',
      es: 'Escuché {total} notas, pero todavía no coincidían con el tiempo. Baja el BPM, marca el ritmo con el pie, y haz que el pie y la púa se muevan juntos.' },
    'coach.crit.timing.leanEarly': { en: 'You are a little early on average. Keep the count-in’s speed going in your head.',
      es: 'En promedio vas un poco adelantado. Sigue contando en tu cabeza al ritmo de la cuenta inicial.' },
    'coach.crit.timing.leanLate': { en: 'You’re slightly late on average — keep the count-in’s speed going in your head and it’ll get steadier.',
      es: 'En promedio vas un poco retrasado — sigue contando en tu cabeza al ritmo de la cuenta inicial y se volverá más estable.' },
    'coach.crit.timing.name': { en: 'On the beat',
      es: 'En el tiempo' },
    'coach.crit.timing.needsWork': { en: 'The {total} notes I heard all counted — they just weren’t lining up with the beat yet. Drop the BPM, tap your foot, and make the foot and the pick move together.',
      es: 'Las {total} notas que escuché contaron todas — solo que todavía no coincidían con el tiempo. Baja el BPM, marca el ritmo con el pie, y haz que el pie y la púa se muevan juntos.' },
    'coach.crit.timing.notEnough': { en: 'Not enough hits reached the mic to judge the beat. Try again and play one hit per beat, even if it is not clean.',
      es: 'No hubo suficientes toques para juzgar el tiempo. Inténtalo de nuevo y toca un golpe por tiempo, aunque no salga limpio.' },
    'coach.crit.timing.scattered': { en: 'Most notes were close to the beat but scattered — count “1-2-3-4” out loud and it’ll get steadier.',
      es: 'La mayoría de las notas estuvieron cerca del tiempo pero dispersas — cuenta “1-2-3-4” en voz alta y se volverá más estable.' },
    'coach.desc.chordsMulti': { en: '{names} — strum on every beat, 4 beats each chord, twice through',
      es: '{names} — rasguea en cada tiempo, 4 tiempos por acorde, dos vueltas' },
    'coach.desc.chordsOne': { en: '{names} — one strum on every beat',
      es: '{names} — un rasgueo en cada tiempo' },
    'coach.desc.chordsOnce': { en: '{names} — strum on every beat, 4 beats each chord, once through',
      es: '{names} — rasguea en cada tiempo, 4 tiempos por acorde, una vuelta' },
    'coach.desc.chordsOnceThen': { en: '{names} — strum on every beat, 4 beats each chord, then play {again} once more',
      es: '{names} — rasguea en cada tiempo, 4 tiempos por acorde, y luego toca {again} una vez más' },
    'coach.desc.melody': { en: '{count} notes: {list} — one note per beat',
      es: '{count} notas: {list} — una nota por tiempo' },
    'coach.desc.melodyHidden': { en: '{count} notes, one per beat — read them from the TAB',
      es: '{count} notas, una por tiempo — léelas del TAB' },
    'coach.done.button': { en: 'I’m done',
      es: 'Ya terminé' },
    'coach.footRec': { en: 'Listening happens on this device. You said yes to saving takes, so each take is saved as a recording for your teacher.',
      es: 'La escucha ocurre en este dispositivo. Dijiste que sí a guardar tus tomas, así que cada toma se guarda como una grabación para tu maestro.' },
    'coach.foot': { en: 'Listening happens right on this device — no sound is recorded or uploaded.',
      es: 'La escucha ocurre aquí mismo en este dispositivo — no se graba ni se sube ningún sonido.' },
    // Consented mic recordings (coach.js micRec*): asked once per device, only while the teacher has collection on
    'micrec.ask': { en: 'Save this take as a recording to help your teacher make this feature better?',
      es: '¿Guardar esta toma como grabación para ayudar a tu maestro a mejorar esta función?' },
    'micrec.yes': { en: 'Yes, save it', es: 'Sí, guárdala' },
    'micrec.no': { en: 'No thanks', es: 'No, gracias' },
    'micrec.stop': { en: 'Stop saving my takes', es: 'Ya no guardar mis tomas' },
    'micrec.stopTitle': { en: 'Takes you already saved stay with your teacher', es: 'Las tomas que ya guardaste se quedan con tu maestro' },
    'micrec.recording': { en: 'Recording this take for your teacher', es: 'Grabando esta toma para tu maestro' },
    // Before the browser asks for the mic (coach.js coachMicAsk, 2026-11-13): the panel's line and button. lineRec on every screen that can save a consented take (coachMicAskHtml's `records`), whatever the student or the teacher chose: true either way
    'micpre.line': { en: 'This listens to your guitar through the mic. No sound is recorded or sent anywhere.',
      es: 'Esto escucha tu guitarra con el micrófono. No se graba ni se envía ningún sonido.' },
    'micpre.lineRec': { en: 'This listens to your guitar through the mic. No sound is saved unless you said yes to saving takes for your teacher.',
      es: 'Esto escucha tu guitarra con el micrófono. No se guarda ningún sonido, a menos que hayas dicho que sí a guardar tus tomas para tu maestro.' },
    // A refusal that left the question open (the browser's box closed with X; coach.js coachMicRetry): its Start asks again. No button named: the games' Start buttons differ ("Play it")
    'micpre.again': { en: 'Try again and choose Allow.', es: 'Inténtalo otra vez y elige Permitir.' },
    'micpre.button': { en: 'Turn on the microphone', es: 'Encender el micrófono' },
    // After the tuner's lock-icon steps (tools.micDenied) when Note Call's mic is refused: its way on without the mic
    'micpre.tapFrets': { en: 'Tap the frets on the board instead.', es: 'Toca los trastes en el diagrama.' },
    // One set-up line on the mic games and the Listening Coach (coachSetupLineHtml; research-4 R5). ONE row in a 509px column (the Coach card, Change Up's and Power Chord Switch's columns), so the Spanish is kept short; tools/smoke.mjs setupScreensWalk checks the games
    'micpre.setup': { en: 'Tune first. Guitar a hand to an arm’s length from the mic. Volume at half.',
      es: 'Afina primero. Guitarra a una mano o un brazo del micrófono. Volumen medio.' },
    // The ONE line that stays open on a mic game's setup screen; the longer mic tips sit in a closed fold under it (coachMicFoldHtml).
    'micpre.short': { en: 'Quiet room, and tune first.', es: 'Lugar tranquilo, y afina primero.' },
    'micpre.fold': { en: 'How the mic listens', es: 'Cómo escucha el micrófono' },
    'coach.interrupt.tunerTook': { en: 'The tuner took over the mic — tune up, then start the check again.',
      es: 'El afinador tomó el micrófono — afina, y luego empieza el chequeo de nuevo.' },
    'coach.interrupt.micLost': { en: 'The mic switched off before your check finished — start it again when you’re ready.',
      es: 'El micrófono se apagó antes de terminar tu chequeo — empiézalo de nuevo cuando estés listo.' },
    'coach.lane.countIn': { en: 'count in',
      es: 'cuenta' },
    'coach.lane.playNow': { en: 'play now',
      es: 'toca ahora' },
    'coach.lane.strumNow': { en: 'strum now',
      es: 'rasguea ahora' },
    'coach.lastChord': { en: 'last chord — let the sound keep ringing',
      es: 'último acorde — deja que el sonido siga sonando' },
    'coach.lastNote': { en: 'last note — let it ring',
      es: 'última nota — déjala sonar' },
    'coach.level.gettingIt': { en: 'You’re getting it',
      es: 'Ya le vas agarrando' },
    'coach.level.great': { en: 'Great',
      es: 'Excelente' },
    'coach.level.needsWork': { en: 'Not yet',
      es: 'Todavía no' },
    'coach.mic.unavailable': { en: 'No microphone was found, or another app is using it. Close other apps that use the mic and try again.',
      es: 'No se encontró un micrófono, o otra aplicación lo está usando. Cierra las otras aplicaciones que usan el micrófono e inténtalo otra vez.' },
    'coach.mic.failed': { en: 'The mic didn’t start. Reload the page, then try again.',
      es: 'El micrófono no se inició. Recarga la página y luego inténtalo otra vez.' },
    'coach.micOn': { en: 'mic on',
      es: 'micrófono activo' },
    'coach.micOnDevice': { en: 'Listening — {device}',
      es: 'Escuchando — {device}' },
    'coach.overall.good': { en: 'The green parts are right. Fix the rest.',
      es: 'Las partes en verde están correctas. Arregla el resto.' },
    'coach.overall.great': { en: 'Everything was right.',
      es: 'Todo estuvo correcto.' },
    'coach.overall.greatHeard': { en: 'Everything I heard clearly was right.',
      es: 'Todo lo que escuché con claridad estuvo correcto.' },
    'coach.overall.practice': { en: 'Fix one thing, then check again.',
      es: 'Arregla una cosa y vuelve a chequear.' },
    'coach.paused.backgrounded': { en: 'Paused — this tab went to the background, so the mic switched off. Start the check again when you’re back.',
      es: 'Pausado — esta pestaña pasó a segundo plano, así que el micrófono se apagó. Empieza el chequeo de nuevo cuando regreses.' },
    'coach.pulse.off': { en: '✨ Pulse faded — nice and steady!',
      es: '✨ Pulso apagado — ¡qué firme vas!' },
    'coach.pulse.on': { en: 'The beat column keeps time — it fades out once you’re steady.',
      es: 'La columna verde lleva el tiempo — se apaga cuando vas firme.' },
    'coach.report.couldntHearChords': { en: 'I couldn’t hear that clearly — try again somewhere quieter, with the guitar closer to the mic, and strum each chord firmly.',
      es: 'No pude escucharlo con claridad — inténtalo de nuevo en un lugar más silencioso, con la guitarra más cerca del micrófono, y rasguea cada acorde con firmeza.' },
    'coach.report.couldntHearMelody': { en: 'I couldn’t hear that clearly — try again somewhere quieter, with the guitar closer to the mic, and pick each note firmly.',
      es: 'No pude escucharlo con claridad — inténtalo de nuevo en un lugar más silencioso, con la guitarra más cerca del micrófono, y toca cada nota con firmeza.' },
    // coach-score.js coachRenderReport, the "could not read" screen (2026-11-25), only while the skill still waits on the Coach: the check-off gate's own button names (gate.markAnyway, skill.gotIt) and where "I've got it!" is (nav.checklistTitle), since the Coach also opens from a lesson step
    'coach.report.markAnyway': { en: 'If the room is too loud for the mic, mark the skill yourself. In My skills checklist, press “I’ve got it!”, then “Mark it anyway”.',
      es: 'Si hay demasiado ruido para el micrófono, marca tú la destreza. En Mi lista de destrezas, presiona “¡Ya lo tengo!” y luego “Marcarlo de todos modos”.' },
    'coach.report.micHint': { en: 'Playing but not being heard? Check that the right microphone is selected.',
      es: '¿Estás tocando pero no se te escucha? Revisa que esté seleccionado el micrófono correcto.' },
    // On a Mac, after micHint on one screen and alone (or after markAnyway) on the "could not read" one: so no "also", it reads whole either way
    'coach.report.micHintMac': { en: 'On a Mac, check that Mic Mode in Control Center is set to Standard. Voice Isolation filters out guitars.',
      es: 'En una Mac, revisa que el Modo de micrófono en el Centro de Control esté en Estándar. El modo Aislamiento de voz filtra el sonido de la guitarra.' },
    // coach-score.js coachRenderReport (2026-11-25, "the notes decide"): too few beats read as notes to score; no level is given. The chips under it can still show right and wrong notes, and most beats can be clearly WRONG notes, and the screen has no volume reading: so it says it is not sure, never that it could not hear or that none were read
    'coach.report.unreadChords': { en: 'I am not sure enough of the chord notes to score this round. Move the guitar closer to the mic and try again.',
      es: 'No estoy seguro de suficientes notas del acorde para calificar este intento. Acerca la guitarra al micrófono e inténtalo de nuevo.' },
    'coach.report.unreadMelody': { en: 'I am not sure enough of your notes to score this round. Move the guitar closer to the mic and try again.',
      es: 'No estoy seguro de suficientes notas para calificar este intento. Acerca la guitarra al micrófono e inténtalo de nuevo.' },
    'coach.reportDone': { en: 'Done',
      es: 'Listo' },
    'coach.start': { en: 'Start the check',
      es: 'Empezar el chequeo' },
    'coach.streak': { en: 'That’s {n} clean tries in a row.',
      es: 'Van {n} intentos limpios seguidos.' },
    'coach.tabHint': { en: 'One way to finger it — if the step shows a different position, use that one.',
      es: 'Una forma de tocarlo — si el paso muestra otra posición, usa esa.' },
    'coach.target.label': { en: 'You’ll play:',
      es: 'Vas a tocar:' },
    'coach.tip.countedLoose': { en: 'Right notes, but off the beat: {n} (dashed below). Each one still counts as a right note. Play it again with your foot tapping, and play each note right on the beat.',
      es: 'Notas correctas, pero fuera del tiempo: {n} (con borde punteado abajo). Cada una sigue contando como nota correcta. Tócalo otra vez marcando el ritmo con el pie, y toca cada nota justo en el tiempo.' },
    'coach.tip.readyChords': { en: 'You’ll hear 4 count-in clicks, then the click goes silent while I listen — keep counting in your head and play one strum per beat.',
      es: 'Vas a escuchar 4 clics de cuenta, y luego el clic se calla mientras escucho — sigue contando en tu cabeza y toca un rasgueo por tiempo.' },
    'coach.tip.readyMelody': { en: 'You’ll hear 4 count-in clicks, then the click goes silent while I listen — keep counting in your head and play one note per beat.',
      es: 'Vas a escuchar 4 clics de cuenta, y luego el clic se calla mientras escucho — sigue contando en tu cabeza y toca una nota por tiempo.' },
    'coach.title': { en: 'Listening Coach',
      es: 'Entrenador de Escucha' },
    'coach.tryAgain': { en: 'Try again',
      es: 'Intentar de nuevo' },
    'games.bc.buildPrompt': { en: 'Build: {name}',
      es: 'Construye: {name}' },
    'games.bc.cellLabel': { en: '{string} string, fret {fret}',
      es: 'Cuerda {string}, traste {fret}' },
    'games.bc.changeDeck': { en: 'Change deck',
      es: 'Cambiar mazo' },
    'games.bc.checkButton': { en: 'Check my chord',
      es: 'Revisar mi acorde' },
    'games.bc.deck.all': { en: 'All open chords',
      es: 'Todos los acordes abiertos' },
    'games.bc.deck.starter': { en: 'Six starter chords',
      es: 'Seis acordes para empezar' },
    'games.bc.desc': { en: '90 seconds: a chord name comes up and you place its fingers on a blank grid. Diagrams in reverse.',
      es: '90 segundos: aparece el nombre de un acorde y tú colocas sus dedos en una cuadrícula vacía. Diagramas al revés.' },
    'games.bc.doneLine': { en: 'You built {built} chords — {acc}% right on the first check.',
      es: 'Construiste {built} acordes — {acc}% correctos a la primera revisión.' },
    'games.bc.doneLineOne': { en: 'You built 1 chord — {acc}% right on the first check.',
      es: 'Construiste 1 acorde — {acc}% correcto a la primera revisión.' },
    'games.bc.headLabel': { en: '{string} string: open or muted',
      es: 'Cuerda {string}: al aire o apagada' },
    'games.bc.nextButton': { en: 'Next chord',
      es: 'Siguiente acorde' },
    'games.bc.offByMany': { en: '{n} strings are off.',
      es: '{n} cuerdas están mal.' },
    'games.bc.offByOne': { en: 'One string is off.',
      es: 'Una cuerda está mal.' },
    'games.bc.revealLine': { en: 'This is {name} — study it, then keep going.',
      es: 'Así es {name} — estúdialo y sigue.' },
    'games.bc.showMe': { en: 'Show me',
      es: 'Muéstramelo' },
    'games.bc.startButton': { en: 'Start — 90 seconds',
      es: 'Empezar — 90 segundos' },
    'games.bc.tip': { en: 'Tap a square to put a finger on that string and fret — tap it again to clear it. Tap the circle above a string to flip it between open (O) and muted (×). Then press Check: a miss tells you how many strings are off, but not which. Two misses offer a Show-me; the third shows you and moves on. On a laptop, Enter checks.',
      es: 'Toca un cuadro para poner un dedo en esa cuerda y traste — tócalo de nuevo para quitarlo. Toca el círculo arriba de una cuerda para cambiarla entre al aire (O) y apagada (×). Luego presiona Revisar: un fallo te dice cuántas cuerdas están mal, pero no cuáles. Dos fallos ofrecen un Muéstramelo; el tercero te lo muestra y sigue. En una laptop, Enter revisa.' },
    'games.bc.title': { en: 'Build-a-Chord',
      es: 'Construye el acorde' },
    'games.ts.desc': { en: 'No guitar needed. Read a clip-on tuner, then turn the peg until the note is in tune. The levels get harder.',
      es: 'No necesitas guitarra. Lee un afinador de pinza y gira la clavija hasta afinar la nota. Los niveles son cada vez más difíciles.' },
    // Practice, then test (Jonathan, 2026-12-30): Open Chord Practice was "Open Chord Switch" (before that "What's Next?"), Open Chord Check (games.cc.*) was "Change Up". Code comments keep the old names.
    'games.fvn.title': { en: 'Open Chord Practice',
      es: 'Práctica de acordes abiertos' },
    'games.fvn.desc': { en: 'Follow the fretboard. No mic. Pick two chords, or let the game pick them. Go faster each round. Or name the next chord in a class song.',
      es: 'Sigue el diapasón. Sin micrófono. Elige dos acordes, o deja que el juego los elija. Ve más rápido cada ronda. O di el acorde que sigue en una canción de la clase.' },
    'games.fvn.tip': { en: 'The song stops before each chord change. The dark dots show the next chord. Pick its name.',
      es: 'La canción se detiene antes de cada cambio de acorde. Los puntos oscuros muestran el acorde siguiente. Elige su nombre.' },
    'games.fvn.songsHead': { en: 'Name the next chord in a song',
      es: 'Di el acorde que sigue en una canción' },
    'games.fvn.drillHead': { en: 'Chord switching',
      es: 'Cambios de acordes' },
    'games.fvn.drillTip': { en: 'Pick two chords, or let the game pick them. The animator shows each change to a click, a little faster each round. Play along on your guitar.',
      es: 'Elige dos acordes, o deja que el juego los elija. El animador muestra cada cambio con un clic, un poco más rápido en cada ronda. Toca con tu guitarra.' },
    'games.fvn.start': { en: 'Start',
      es: 'Empezar' },
    'games.ts.title': { en: 'Tuning Simulator',
      es: 'Simulador de afinación' },
    'games.ts.loadFailed': { en: "The Tuning Simulator didn't load. Check the internet connection and open it again.",
      es: 'No se cargó el Simulador de afinación. Revisa la conexión a internet y ábrelo otra vez.' },
    'games.cb.changeDeck': { en: 'Change deck',
      es: 'Cambiar mazo' },
    'games.cb.deck.all': { en: 'Everything',
      es: 'Todo' },
    'games.cb.deck.open': { en: 'Open chords',
      es: 'Acordes abiertos' },
    'games.cb.deck.power': { en: 'Power chords',
      es: 'Acordes de potencia' },
    'games.cb.desc': { en: 'Five seconds a card, ten cards a round. Answer right and harder chord shapes join the deck. No guitar needed — this one trains your eyes.',
      es: 'Cinco segundos por tarjeta, diez tarjetas por ronda. Si aciertas, entran formas de acorde más difíciles. No necesitas guitarra — este entrena tus ojos.' },
    'games.cb.direction': { en: 'Direction',
      es: 'Dirección' },
    'games.cb.nameIt': { en: 'Name it',
      es: 'Nómbralo' },
    'games.cb.spotIt': { en: 'Spot it',
      es: 'Encuéntralo' },
    'games.cb.startButton': { en: 'Start — 10 cards',
      es: 'Empezar — 10 tarjetas' },
    'games.cb.tip': { en: '<strong>Name it</strong>: you see a chord shape, you pick its name. <strong>Spot it</strong>: you see a name, you pick the shape. You get five seconds a card and ten cards a round. After every 2 right answers the level goes up: harder chord shapes and more points. 5 right in a row multiplies the points. If you miss one or run out of time, the right answer turns green, and that chord comes back later. On a laptop, keys 1–4 answer.',
      es: '<strong>Nómbralo</strong>: ves una forma de acorde y eliges su nombre. <strong>Encuéntralo</strong>: ves un nombre y eliges la forma. Tienes cinco segundos por tarjeta y diez tarjetas por ronda. Después de cada 2 respuestas correctas sube el nivel: formas de acorde más difíciles y más puntos. 5 seguidas multiplican los puntos. Si fallas o se acaba el tiempo, la respuesta correcta se pone verde, y ese acorde vuelve más tarde. En una laptop, las teclas 1–4 responden.' },
    'games.cb.title': { en: 'Chord Blitz',
      es: 'Acordes relámpago' },
    'games.cc.advice.stoppedEarly': { en: 'Play it again, to the end.',
      es: 'Tócalo otra vez, hasta el final.' },
    'games.cc.advice.stopped': { en: 'Every change you reached worked. Play it again, to the end.',
      es: 'Todos los cambios a los que llegaste funcionaron. Tócalo otra vez, hasta el final.' },
    'games.cc.advice.great': { en: 'Level up: try it {n} BPM faster.',
      es: 'Sube de nivel: pruébalo {n} BPM más rápido.' },
    'games.cc.advice.low': { en: 'Drop {n} BPM and try again.',
      es: 'Baja {n} BPM e inténtalo de nuevo.' },
    'games.pw.advice.firmer': { en: 'Some strums, or their notes, were not heard clearly. Strum a little firmer, and keep the guitar close to the mic.',
      es: 'Algunos rasgueos, o sus notas, no se oyeron bien. Rasguea un poco más fuerte y mantén la guitarra cerca del micrófono.' },
    'games.pw.advice.great': { en: 'Level up: try it 5 BPM faster.',
      es: 'Sube de nivel: pruébalo 5 BPM más rápido.' },
    'games.pw.advice.top': { en: 'The tempo cannot go higher. Play it again.',
      es: 'El tempo no puede subir más. Tócalo otra vez.' },
    'games.pw.advice.low': { en: 'Drop 5 BPM and try again.',
      es: 'Baja 5 BPM e inténtalo de nuevo.' },
    'games.cc.advice.practiceWorst': { en: 'Practice just {worst} on its own — {early}.',
      es: 'Practica solo {worst} por separado — {early}.' },
    // The done screen's button to the animator's drill on the switch that went wrong most (coach-chords.js toPractice).
    'games.cc.practiceBtn': { en: 'Practice {worst} with the fretboard',
      es: 'Practica {worst} con el diapasón' },
    // The switch on the setup and done screens (ccChartsSwitchHtml): charts on screen while the round plays, or names only.
    'games.cc.showCharts': { en: 'Show chord charts while you play',
      es: 'Mostrar diagramas mientras tocas' },
    // The two lists under the 2-chord loops (ccOwnHtml).
    'games.cc.own.label': { en: 'Pick any two:',
      es: 'Elige dos:' },
    'games.cc.own.first': { en: 'First chord',
      es: 'Primer acorde' },
    'games.cc.own.second': { en: 'Second chord',
      es: 'Segundo acorde' },
    'games.cc.advice.tryAgainSteady': { en: 'Try it again at this speed until it feels steady.',
      es: 'Inténtalo de nuevo a esta velocidad hasta que se sienta estable.' },
    'games.cc.changeTooltip': { en: '{from} to {to}',
      es: '{from} a {to}' },
    'games.cc.desc': { en: 'The mic listens and scores your changes. Start with two chords, then three, then four. Go faster each round.',
      es: 'El micrófono escucha y califica tus cambios. Empieza con dos acordes, luego tres, luego cuatro. Ve más rápido cada ronda.' },
    // The done screen's line under the verdict: what each chip's symbol counts (✓ right, ✗ on time but the chord sounded wrong, – no strum heard).
    'games.cc.breakdown': { en: '\u2713 {ok} right \u00b7 \u2717 {off} on time, chord sounded wrong \u00b7 \u2013 {miss} no strum heard',
      es: '\u2713 {ok} bien \u00b7 \u2717 {off} a tiempo, el acorde sonó mal \u00b7 \u2013 {miss} sin rasgueo' },
    'games.cc.early.bar': { en: 'start moving your fingers on beat 4',
      es: 'empieza a mover los dedos en el tiempo 4' },
    'games.cc.early.beat': { en: 'start moving the instant the last chord sounds',
      es: 'empieza a moverte en el instante en que suena el último acorde' },
    'games.cc.early.half': { en: 'start moving your fingers a beat early',
      es: 'empieza a mover los dedos un tiempo antes' },
    'games.cc.group.four': { en: '4 chords',
      es: '4 acordes' },
    'games.cc.group.speedTitle': { en: 'How fast the chord switches',
      es: 'Qué tan rápido cambia el acorde' },
    'games.cc.group.three': { en: '3 chords',
      es: '3 acordes' },
    'games.cc.group.two': { en: '2 chords — back & forth',
      es: '2 acordes — ida y vuelta' },
    'games.cc.lastOne': { en: 'last one!',
      es: '¡el último!' },
    'games.cc.pickDifferentLoop': { en: 'Pick a different loop',
      es: 'Elige otra secuencia' },
    'games.cc.randomFour': { en: 'Random 4',
      es: '4 al azar' },
    'games.cc.randomNote': { en: 'Random 4 — a fresh set of four chords is drawn each round and revealed when you press Start.',
      es: '4 al azar — se elige un nuevo grupo de cuatro acordes en cada ronda, y se revela cuando presionas Empezar.' },
    // Random 4 from a smaller set (CC_PROGRESSIONS `pool`), and the line under Random 4's own button.
    'games.cc.randomFrom': { en: 'Random 4 — four chords from {chords}, in a new order each round. You see them when you press Start.',
      es: '4 al azar — cuatro acordes de {chords}, en un orden nuevo cada ronda. Los ves cuando presionas Empezar.' },
    'games.cc.randomAll': { en: 'all {n} chords',
      es: 'los {n} acordes' },
    'games.cc.rate.bar': { en: 'Every bar',
      es: 'Cada compás' },
    'games.cc.rate.barSub': { en: '4 beats each',
      es: '4 tiempos cada uno' },
    'games.cc.rate.beat': { en: 'Every beat',
      es: 'Cada tiempo' },
    'games.cc.rate.beatSub': { en: 'one per beat',
      es: 'uno por tiempo' },
    'games.cc.rate.half': { en: 'Every 2 beats',
      es: 'Cada 2 tiempos' },
    'games.cc.rate.halfSub': { en: 'half bar',
      es: 'medio compás' },
    'games.cc.song.standByMe': { en: 'Stand By Me',
      es: 'Stand By Me' },
    'games.cc.startButton': { en: 'Start — {slots} chords',
      es: 'Empezar — {slots} acordes' },
    'games.cc.strumEveryBeat': { en: 'Strum every beat — the dots show the beat',
      es: 'Rasguea en cada tiempo — los puntos marcan el tiempo' },
    'games.cc.clicksN': { en: '{n} count-in clicks',
      es: '{n} clics de cuenta' },
    'games.cc.clicksMixed': { en: '2 count-in clicks (4 before a round at 60 BPM or faster)',
      es: '2 clics de cuenta (4 antes de una ronda a 60 BPM o más)' },
    'games.cc.tip': { en: '{clicks}, then <strong>strum on every beat</strong> — the chord switches {rate}, and every change is what I’m grading. The click is silent: watch the beat dots.',
      es: '{clicks}, luego <strong>rasguea en cada tiempo</strong> — el acorde cambia {rate}, y estoy calificando cada cambio. El clic queda en silencio: mira los puntos del tiempo.' },
    'games.cc.tipRate.bar': { en: 'each bar (one group of 4 beats)',
      es: 'cada compás (un grupo de 4 tiempos)' },
    'games.cc.tipRate.beat': { en: 'every single beat',
      es: 'en cada tiempo' },
    'games.cc.tipRate.half': { en: 'every 2 beats (twice a bar)',
      es: 'cada 2 tiempos (dos veces por compás)' },
    'games.cc.title': { en: 'Open Chord Check',
      es: 'Comprueba tus acordes abiertos' },
    'games.cc.verdict.great': { en: '{ok} of {total} changes on time — you can play at that speed now.',
      es: '{ok} de {total} cambios a tiempo — ya puedes tocar a esa velocidad.' },
    'games.cc.verdict.low': { en: '{ok} of {total} — this speed is too fast for now.',
      es: '{ok} de {total} — esta velocidad es demasiado rápida por ahora.' },
    'games.cc.verdict.ok': { en: '{ok} of {total} changes worked.',
      es: '{ok} de {total} cambios funcionaron.' },
    'games.cc.verdict.stopped': { en: '{ok} of {reached} changes worked before you stopped.',
      es: '{ok} de {reached} cambios funcionaron antes de que pararas.' },
    'games.cc.verdict.stoppedEarly': { en: 'You stopped before the first change.',
      es: 'Paraste antes del primer cambio.' },
    'games.cc.verdict.stoppedNoChange': { en: 'No change was heard before you stopped.',
      es: 'No se oyó ningún cambio antes de que pararas.' },
    'games.cc.verdict.stoppedSilent': { en: 'No strum was heard before you stopped.',
      es: 'No se oyó ningún rasgueo antes de que pararas.' },
    'games.cc.verdict.stoppedOne': { en: '{ok} of {reached} change worked before you stopped.',
      es: '{ok} de {reached} cambio funcionó antes de que pararas.' },
    'games.cc.breakdown.left': { en: ' \u00b7 {left} not reached',
      es: ' \u00b7 {left} sin alcanzar' },
    'games.cc.verdict.okMessy': { en: '{ok} of {total} changes worked ({off} were on time but sounded messy).',
      es: '{ok} de {total} cambios funcionaron ({off} llegaron a tiempo pero sonaron desordenados).' },
    'games.cc.verdict.okMessyOne': { en: '{ok} of {total} changes worked (1 was on time but sounded messy).',
      es: '{ok} de {total} cambios funcionaron (1 llegó a tiempo pero sonó desordenado).' },
    'games.cd.changeDeck': { en: 'Change deck',
      es: 'Cambiar mazo' },
    'games.cd.deck.all': { en: 'Everything',
      es: 'Todo' },
    'games.cd.deck.open': { en: 'Open chords',
      es: 'Acordes abiertos' },
    'games.cd.desc': { en: 'Ten chords, five seconds to name each one once it stops sounding. Answer right and harder chords join the deck. No diagram — this one trains your ears.',
      es: 'Diez acordes, cinco segundos para nombrar cada uno cuando deja de sonar. Si aciertas, entran acordes más difíciles. Sin diagrama — este entrena tus oídos.' },
    'games.cd.playButton': { en: 'Play the chord',
      es: 'Reproducir el acorde' },
    'games.cd.startButton': { en: 'Start — 10 cards',
      es: 'Empezar — 10 tarjetas' },
    'games.cd.tip': { en: 'Tap Play, then name the chord by ear — nothing is shown. You get five seconds a card and ten cards a round, and <strong>the clock waits while the chord is sounding</strong>, so replay it as often as you need. After every 2 right answers the level goes up: harder chords and more points. 5 right in a row multiplies the points. If you miss one or run out of time, the right answer turns green, and that chord comes back later. On a laptop, keys 1–4 answer.',
      es: 'Toca Reproducir y nombra el acorde de oído — no se muestra nada. Tienes cinco segundos por tarjeta y diez tarjetas por ronda, y <strong>el reloj espera mientras suena el acorde</strong>, así que puedes repetirlo las veces que necesites. Después de cada 2 respuestas correctas sube el nivel: acordes más difíciles y más puntos. 5 seguidas multiplican los puntos. Si fallas o se acaba el tiempo, la respuesta correcta se pone verde, y ese acorde vuelve más tarde. En una laptop, las teclas 1–4 responden.' },
    'games.cd.title': { en: 'Chord Detective',
      es: 'Detective de acordes' },
    'games.common.again': { en: 'Again at {bpm}',
      es: 'De nuevo a {bpm}' },
    'games.common.allGames': { en: 'All games',
      es: 'Todos los juegos' },
    'games.common.atBpm': { en: 'at {bpm} BPM',
      es: 'a {bpm} BPM' },
    'games.common.best': { en: 'best',
      es: 'mejor' },
    'games.common.bestToday': { en: 'best today',
      es: 'mejor de hoy' },
    'games.common.bestTodayLabel': { en: 'Best today',
      es: 'Mejor de hoy' },
    'games.common.bestTodayValue': { en: 'Best today: {value}',
      es: 'Mejor de hoy: {value}' },
    'games.common.bpmDown10': { en: '−{n} BPM',
      es: '−{n} BPM' },
    'games.common.bpmUp10': { en: '+{n} BPM',
      es: '+{n} BPM' },
    'games.common.cardOf': { en: 'Card {n}/{total}',
      es: 'Tarjeta {n}/{total}' },
    'games.common.cardsAnsweredMany': { en: '{answered} cards answered — {correct} right ({acc}%).',
      es: '{answered} tarjetas respondidas — aciertos: {correct} ({acc}%).' },
    'games.common.cardsAnsweredOne': { en: '{answered} card answered — {correct} right ({acc}%).',
      es: '{answered} tarjeta respondida — aciertos: {correct} ({acc}%).' },
    'games.common.deck': { en: 'Deck',
      es: 'Mazo' },
    'games.common.inARow': { en: '{n} in a row',
      es: '{n} seguidos' },
    'games.common.level': { en: 'Level {n}',
      es: 'Nivel {n}' },
    'games.common.newBest': { en: 'New best! Your old best today was {value}.',
      es: '¡Nuevo récord! Tu mejor puntaje de hoy antes era {value}.' },
    'games.common.next': { en: 'next:',
      es: 'sigue:' },
    'games.common.pausedBackgrounded': { en: 'Paused — this tab went to the background, so the mic switched off. Start again when you’re back.',
      es: 'Pausado — esta pestaña pasó a segundo plano, así que el micrófono se apagó. Empieza de nuevo cuando regreses.' },
    'games.common.playAgain': { en: 'Play again',
      es: 'Jugar de nuevo' },
    'games.common.reachedLevel': { en: 'You reached level {n} of {total}.',
      es: 'Llegaste al nivel {n} de {total}.' },
    'games.common.score': { en: 'Score: {n}',
      es: 'Puntos: {n}' },
    'games.common.start': { en: 'Start',
      es: 'Empezar' },
    'games.common.startingMic': { en: 'Starting the mic…',
      es: 'Encendiendo el micrófono…' },
    'games.common.stop': { en: 'Stop',
      es: 'Detener' },
    'games.fb.clickNote': { en: 'The click stops after the count-in. Then the beat dots keep the time, and each note lands on the neck on its beat.',
      es: 'El clic se detiene después del conteo. Después, los puntos del pulso marcan el tiempo, y cada nota llega al mástil en su tiempo.' },
    'games.fb.desc': { en: 'Note Runner on the guitar neck: each note falls down to its place on the neck, with no fret numbers. Play the Em and Am pentatonic scales and riffs from the class songs. The mic checks each note and the beat.',
      es: 'El Corredor de notas en el mástil de la guitarra: cada nota cae hasta su lugar en el mástil, sin números de traste. Toca las escalas pentatónicas de Em y Am y riffs de las canciones de la clase. El micrófono comprueba cada nota y el tiempo.' },
    'games.fb.fail': { en: 'Score {pct}% to pass.',
      es: 'Saca {pct}% para pasar.' },
    'games.fb.headScales': { en: 'Scales',
      es: 'Escalas' },
    'games.fb.headSongs': { en: 'Songs',
      es: 'Canciones' },
    'games.fb.homeIntro': { en: 'Each note falls down the neck to the fret and string where you play it. Play it when it lands.',
      es: 'Cada nota cae por el mástil hasta el traste y la cuerda donde la tocas. Tócala cuando llegue.' },
    'games.fb.lapOf': { en: 'Lap {lap} of {total}',
      es: 'Vuelta {lap} de {total}' },
    'games.fb.lv.amMix': { en: 'Am pentatonic: mixed notes',
      es: 'Pentatónica de Am: notas mezcladas' },
    'games.fb.lv.amRun': { en: 'Am pentatonic: up and down',
      es: 'Pentatónica de Am: subir y bajar' },
    'games.fb.lv.emMix': { en: 'Em pentatonic: mixed notes',
      es: 'Pentatónica de Em: notas mezcladas' },
    'games.fb.lv.emRun': { en: 'Em pentatonic: up and down',
      es: 'Pentatónica de Em: subir y bajar' },
    'games.fb.meta.am': { en: 'Frets 5 to 8',
      es: 'Trastes 5 a 8' },
    'games.fb.meta.em': { en: 'Open position, frets 0 to 3',
      es: 'Posición abierta, trastes 0 a 3' },
    'games.fb.meta.notes': { en: '{n} notes',
      es: '{n} notas' },
    'games.fb.neckLabel': { en: 'Guitar neck',
      es: 'Mástil de la guitarra' },
    'games.fb.pass': { en: 'You passed ({pct}% or more).',
      es: 'Pasaste ({pct}% o más).' },
    'games.fb.nextStep': { en: 'Next: {name}',
      es: 'Siguiente: {name}' },
    'games.fb.step.allRiff': { en: 'Whole riff',
      es: 'Riff completo' },
    'games.fb.step.allScale': { en: 'All notes',
      es: 'Todas las notas' },
    'games.fb.step.beat': { en: 'More notes',
      es: 'Más notas' },
    'games.fb.step.strong': { en: 'Some notes',
      es: 'Algunas notas' },
    'games.fb.stepN': { en: 'Step {n}',
      es: 'Paso {n}' },
    'games.fb.stepsLabel': { en: 'Steps',
      es: 'Pasos' },
    'games.fb.readyHow': { en: 'Each purple dot falls down its fret and lands on its string on the beat. Play that note when it lands. The beat dots over the neck keep the time.',
      es: 'Cada punto morado cae por su traste y llega a su cuerda en el pulso. Toca esa nota cuando llegue. Los puntos del pulso sobre el mástil marcan el tiempo.' },
    'games.fb.tipPlay': { en: 'Play each note when it lands on the neck.',
      es: 'Toca cada nota cuando llegue al mástil.' },
    'games.fb.title': { en: 'Note Runner: Fretboard',
      es: 'Corredor de notas: diapasón' },
    'games.fg.allSpeeds': { en: 'All speeds',
      es: 'Todas las velocidades' },
    'games.fg.desc': { en: 'The Ladder from Finger Gym: frets 1 to 4 on the low E and A strings, one finger per fret. The mic checks each note and the beat. The speed goes up after every 16 notes. Earn a medal at each starting speed.',
      es: 'La Escalera del Gimnasio de Dedos: trastes 1 a 4 en las cuerdas Mi grave y La, un dedo por traste. El micrófono comprueba cada nota y el tiempo. La velocidad sube cada 16 notas. Gana una medalla en cada velocidad de inicio.' },
    'games.fg.earned': { en: 'Medal earned',
      es: 'Medalla ganada' },
    'games.fg.fail': { en: 'Score {pct}% to earn {medal}. Keep each finger on its own fret and your thumb behind the neck.',
      es: 'Saca {pct}% para ganar {medal}. Mantén cada dedo en su propio traste y el pulgar detrás del mástil.' },
    'games.fg.fingerN': { en: 'finger {n}',
      es: 'dedo {n}' },
    'games.fg.homeIntro': { en: 'Play the Ladder: frets 1, 2, 3, 4 on the low E string, then the same frets on the A string. Each round starts at the speed shown and goes {step} BPM faster after every 16 notes. Score {pct}% to earn the medal and open the next speed.',
      es: 'Toca la Escalera: trastes 1, 2, 3, 4 en la cuerda Mi grave y luego los mismos trastes en la cuerda La. Cada ronda empieza en la velocidad indicada y sube {step} BPM cada 16 notas. Saca {pct}% para ganar la medalla y abrir la siguiente velocidad.' },
    'games.fg.lapBpm': { en: 'Lap {lap} of {total} · {bpm} BPM',
      es: 'Vuelta {lap} de {total} · {bpm} BPM' },
    'games.fg.locked': { en: 'Earn {medal} to open',
      es: 'Gana {medal} para abrir' },
    'games.fg.medal.bronze': { en: 'Bronze',
      es: 'Bronce' },
    'games.fg.medal.gold': { en: 'Gold',
      es: 'Oro' },
    'games.fg.medal.platinum': { en: 'Platinum',
      es: 'Platino' },
    'games.fg.medal.silver': { en: 'Silver',
      es: 'Plata' },
    'games.fg.nextButton': { en: 'Next speed',
      es: 'Siguiente velocidad' },
    'games.fg.passAgain': { en: 'You already have {medal}. Try the next speed.',
      es: 'Ya tienes {medal}. Prueba la siguiente velocidad.' },
    'games.fg.passEarned': { en: 'You earned {medal}.',
      es: 'Ganaste {medal}.' },
    'games.fg.passNext': { en: 'Next: {medal} at {bpm} BPM.',
      es: 'Siguiente: {medal} a {bpm} BPM.' },
    'games.fg.passTop': { en: 'You have every medal. Play Platinum again to raise your score.',
      es: 'Tienes todas las medallas. Toca Platino otra vez para subir tu puntaje.' },
    'games.fg.readyHow': { en: 'The circled number over each note is the finger to use: finger 1 on fret 1, finger 2 on fret 2, finger 3 on fret 3, finger 4 on fret 4.',
      es: 'El número en el círculo sobre cada nota es el dedo que usas: dedo 1 en el traste 1, dedo 2 en el traste 2, dedo 3 en el traste 3, dedo 4 en el traste 4.' },
    'games.fg.readyLine': { en: '{notes} notes · {step} BPM faster after every 16 notes · pass at {pct}%',
      es: '{notes} notas · {step} BPM más rápido cada 16 notas · pasa con {pct}%' },
    'games.fg.strA': { en: 'A string',
      es: 'cuerda La' },
    'games.fg.strE': { en: 'low E string',
      es: 'cuerda Mi grave' },
    'games.fg.tipPlay': { en: 'Play each note as it crosses the purple line. Use the finger in its circle.',
      es: 'Toca cada nota cuando cruce la línea morada. Usa el dedo de su círculo.' },
    'games.fg.title': { en: 'Finger Gym: The Ladder',
      es: 'Gimnasio de Dedos: la Escalera' },
    'games.fret.bestChip': { en: 'best: {best}/{total} first try',
      es: 'mejor: {best}/{total} al primer intento' },
    'games.fret.desc': { en: 'Find named notes on the fretboard — the mic checks you. Five levels, from open strings to all six.',
      es: 'Encuentra las notas indicadas en el mástil — el micrófono te revisa. Cinco niveles, desde cuerdas al aire hasta las seis cuerdas.' },
    'games.fret.done.good': { en: 'Nice — you’re learning the fretboard.',
      es: 'Bien — estás aprendiendo el mástil.' },
    'games.fret.done.great': { en: 'You know the fretboard! Try a harder level.',
      es: '¡Ya conoces el mástil! Prueba un nivel más difícil.' },
    'games.fret.done.keep': { en: 'Go again.',
      es: 'Vuelve a intentarlo.' },
    'games.fret.down': { en: 'down (toward the headstock — the top, where the tuning pegs are)',
      es: 'hacia abajo (hacia el clavijero — la parte de arriba, donde están las clavijas)' },
    'games.fret.firstTry': { en: '{note} — first try!',
      es: '{note} — ¡al primer intento!' },
    'games.fret.gotThere': { en: '{note} — got there!',
      es: '{note} — ¡ahí está!' },
    'games.fret.higher': { en: 'higher',
      es: 'más aguda' },
    'games.fret.hintFar': { en: 'I heard {heard} — you’re hunting {note}. Keep going!',
      es: 'Escuché {heard} — estás buscando {note}. ¡Sigue!' },
    'games.fret.hintNearPlural': { en: 'I heard {heard} — go {n} frets {dir}.',
      es: 'Escuché {heard} — ve {n} trastes {dir}.' },
    'games.fret.hintNearSingular': { en: 'I heard {heard} — go {n} fret {dir}.',
      es: 'Escuché {heard} — ve {n} traste {dir}.' },
    'games.fret.hintOctave': { en: 'That’s {heard} too — but an octave {dir}. Find it on the {string} string.',
      es: 'Eso también es {heard} — pero una octava {dir}. Encuéntrala en la cuerda {string}.' },
    'games.fret.level.all6': { en: 'All 6',
      es: 'Las 6' },
    'games.fret.level.be': { en: 'B · e', es: 'Si · mi' },
    'games.fret.level.dg': { en: 'D · G', es: 'Re · Sol' },
    'games.fret.level.ea': { en: 'E · A', es: 'Mi · La' },
    'games.fret.level.open': { en: 'Open',
      es: 'Al aire' },
    'games.fret.listening': { en: 'Listening…',
      es: 'Escuchando…' },
    'games.fret.lower': { en: 'lower',
      es: 'más grave' },
    'games.fret.promptFind': { en: 'Find {note} on the {string} string',
      es: 'Encuentra {note} en la cuerda {string}' },
    'games.fret.promptOpen': { en: 'Play the open {string} string',
      es: 'Toca la cuerda {string} al aire' },
    'games.fret.scoreLine': { en: '{score} of {total} first try',
      es: '{score} de {total} al primer intento' },
    'games.fret.skip': { en: 'Skip',
      es: 'Saltar' },
    'games.fret.skipReveal': { en: 'It was fret {fret} — {note} on the {string} string.',
      es: 'Era el traste {fret} — {note} en la cuerda {string}.' },
    'games.fret.startingMic': { en: 'Starting the mic…',
      es: 'Encendiendo el micrófono…' },
    'games.fret.string.A': { en: 'A',
      es: 'La' },
    'games.fret.string.B': { en: 'B',
      es: 'Si' },
    'games.fret.string.D': { en: 'D',
      es: 'Re' },
    'games.fret.string.G': { en: 'G',
      es: 'Sol' },
    'games.fret.string.highE': { en: 'high e',
      es: 'mi aguda' },
    'games.fret.string.lowE': { en: 'low E',
      es: 'Mi grave' },
    'games.fret.title': { en: 'Note Hunt',
      es: 'Caza de notas' },
    'games.fret.up': { en: 'up (toward the body — the round part)',
      es: 'hacia arriba (hacia el cuerpo — la parte redonda)' },
    'games.fz.changeDeck': { en: 'Change deck',
      es: 'Cambiar mazo' },
    'games.fz.deck.first5': { en: 'All strings, 0–5',
      es: 'Todas las cuerdas, 0–5' },
    'games.fz.deck.lowEA': { en: 'Low strings (E & A)',
      es: 'Cuerdas graves (Mi y La)' },
    'games.fz.deck.sharps': { en: 'Everything',
      es: 'Todo' },
    'games.fz.deck.to12': { en: 'Naturals to 12',
      es: 'Naturales hasta el 12' },
    'games.fz.desc': { en: 'A dot lights up on the fretboard — name that note before the clock runs out. Pure neck memory, no guitar needed.',
      es: 'Un punto se ilumina en el mástil — nombra esa nota antes de que se acabe el tiempo. Pura memoria del mástil, no necesitas guitarra.' },
    'games.fz.startButton': { en: 'Start — 60 seconds',
      es: 'Empezar — 60 segundos' },
    'games.fz.tip': { en: 'A dot lights up on the fretboard — a diagram of the guitar neck — and you tap that note\'s <strong>name</strong> from four choices. Right answers build a streak: every 5 in a row is worth more points. Miss one and the right answer lights up green, then that spot comes back later. Higher decks add more strings, more frets, and the sharps and naturals (a <strong>natural</strong> is a plain letter with no sharp; a <strong>sharp</strong>, written ♯, is the note one fret above a letter). On a laptop, keys 1–4 answer.',
      es: 'Un punto se ilumina en el mástil — un diagrama del mástil de la guitarra — y eliges el <strong>nombre</strong> de esa nota entre cuatro opciones. Las respuestas correctas forman una racha: cada 5 seguidas valen más puntos. Si fallas, la respuesta correcta se ilumina en verde, y ese punto vuelve a aparecer más tarde. Los mazos más avanzados agregan más cuerdas, más trastes, y los sostenidos y naturales (una <strong>natural</strong> es una letra simple sin sostenido; un <strong>sostenido</strong>, escrito ♯, es la nota un traste arriba de una letra). En una laptop, las teclas 1–4 responden.' },
    'games.fz.title': { en: 'Fret Zap',
      es: 'Trastes relámpago' },
    'games.hub.groupChords': { en: 'Chord switching',
      es: 'Cambios de acordes' },
    'games.hub.groupFingers': { en: 'Finger strength',
      es: 'Fuerza en los dedos' },
    'games.hub.groupMore': { en: 'More games ({n})',
      es: 'Más juegos ({n})' },
    'games.hub.groupNotes': { en: 'Notes on the fretboard',
      es: 'Notas en el mástil' },
    'games.hub.groupRhythm': { en: 'Rhythm and tempo',
      es: 'Ritmo y tempo' },
    'games.hub.sectionGuitar': { en: 'Grab your guitar',
      es: 'Toma tu guitarra' },
    'games.hub.needsQuiet': { en: 'Needs a quiet room',
      es: 'Necesita un cuarto tranquilo' },
    'games.hub.sectionNoGuitar': { en: 'No guitar needed',
      es: 'No necesitas guitarra' },
    'games.hub.tagline': { en: 'Some games listen to your guitar through the mic, so they need a quiet room. Others just need your eyes and a tapping finger.',
      es: 'Algunos juegos escuchan tu guitarra con el micrófono, así que necesitan un cuarto tranquilo. Otros solo necesitan tus ojos y un dedo para tocar.' },
    'games.lm.bar': { en: 'Bar {n}',
      es: 'Compás {n}' },
    'games.lm.barLabel': { en: 'Bar {n}: {chord}',
      es: 'Compás {n}: {chord}' },
    'games.lm.beat': { en: 'Beat',
      es: 'Ritmo' },
    'games.lm.chordFor': { en: 'Chord for bar {n}',
      es: 'Acorde del compás {n}' },
    'games.lm.desc': { en: 'Pick four chords and a beat. The band loops them and you play along.',
      es: 'Elige cuatro acordes y un ritmo. La banda los repite en bucle y tú tocas con ella.' },
    'games.lm.guitar': { en: 'Guitar',
      es: 'Guitarra' },
    'games.lm.guitarOff': { en: 'Off: you are the only guitar',
      es: 'Apagada: tú eres la única guitarra' },
    'games.lm.guitarOn': { en: 'On',
      es: 'Encendida' },
    'games.lm.open': { en: 'Open chords',
      es: 'Acordes abiertos' },
    'games.lm.play': { en: 'Play my loop',
      es: 'Tocar mi bucle' },
    'games.lm.power': { en: 'Power chords',
      es: 'Acordes de potencia' },
    'games.lm.speed': { en: 'Speed',
      es: 'Velocidad' },
    'games.lm.strum': { en: 'Strum pattern',
      es: 'Patrón de rasgueo' },
    'games.lm.surprise': { en: 'Surprise me',
      es: 'Sorpréndeme' },
    'games.lm.tip': { en: 'Tap a bar, then tap a chord to put it there. Play your loop and strum along. You can change it while it plays.',
      es: 'Toca un compás y luego un acorde para ponerlo ahí. Pon tu bucle y rasguea con él. Puedes cambiarlo mientras suena.' },
    'games.lm.title': { en: 'Loop Maker',
      es: 'Crea tu bucle' },
    'games.meta.goalMet': { en: 'Daily goal reached!',
      es: '¡Meta diaria lograda!' },
    'games.meta.streak': { en: '{n}-day streak',
      es: 'racha de {n} días' },
    'games.meta.xpToday': { en: '{xp} of {goal} XP today',
      es: '{xp} de {goal} XP hoy' },
    'games.nr.allLevelsButton': { en: 'All levels',
      es: 'Todos los niveles' },
    'games.nr.barOfTotal': { en: 'Bar {bar} of {total}',
      es: 'Compás {bar} de {total}' },
    'games.nr.bestPercent': { en: 'Best: {pct}%',
      es: 'Mejor: {pct}%' },
    'games.nr.biasEarly': { en: 'You’re rushing — about {ms} ms early on average. Let each note come to the line. If you were really on the beat, lower the mic timing offset on the level screen.',
      es: 'Te estás adelantando — unos {ms} ms antes en promedio. Deja que cada nota llegue a la línea. Si de verdad ibas con el pulso, baja el ajuste de tiempo del micrófono en la pantalla del nivel.' },
    'games.nr.biasLate': { en: 'You’re landing about {ms} ms late on average. If you were really on the beat, raise the mic timing offset on the level screen.',
      es: 'Estás llegando unos {ms} ms tarde en promedio. Si de verdad ibas con el pulso, sube el ajuste de tiempo del micrófono en la pantalla del nivel.' },
    'games.nr.biasTight': { en: 'Your timing is right on the beat.',
      es: 'Tu tiempo está clavado en el pulso.' },
    'games.nr.clearedFlag': { en: 'cleared',
      es: 'superado' },
    'games.nr.clearToUnlock': { en: 'Score {pct}% on level {n} to unlock',
      es: 'Consigue {pct}% en el nivel {n} para desbloquear' },
    'games.nr.clickNote': { en: 'The click stops after the count-in — the scrolling notes and the beat dots are your pulse.',
      es: 'El clic se detiene después del conteo — las notas que se deslizan y los puntos del pulso marcan el tiempo.' },
    'games.nr.desc': { en: 'Real notes on the low E and A strings — the mic checks the note AND the beat.',
      es: 'Notas reales en las cuerdas Mi grave y La — el micrófono comprueba la nota Y el tiempo.' },
    'games.nr.failLine': { en: 'Reach {pct}% to unlock the next level.',
      es: 'Llega a {pct}% para desbloquear el siguiente nivel.' },
    'games.nr.fretN': { en: 'fret {n}',
      es: 'traste {n}' },
    'games.nr.getReady': { en: 'Get ready…',
      es: 'Prepárate…' },
    'games.nr.hearButton': { en: 'Hear an example',
      es: 'Escucha un ejemplo' },
    'games.nr.homeButton': { en: 'Home',
      es: 'Inicio' },
    'games.nr.homeIntro': { en: 'One button. The game finds your level, gets harder as you get better, and re-deals whatever you miss.',
      es: 'Un solo botón. El juego encuentra tu nivel, se vuelve más difícil a medida que mejoras, y vuelve a repartir lo que falles.' },
    'games.nr.homeStage': { en: 'Stage {n} of {total}',
      es: 'Etapa {n} de {total}' },
    'games.nr.micSuspect': { en: 'The mic could not hear you clearly this round, so your stage does not change. Check your volume, play a little harder, or adjust the mic timing offset.',
      es: 'El micrófono no te escuchó con claridad en esta ronda, así que tu etapa no cambia. Revisa tu volumen, toca un poco más fuerte, o ajusta el tiempo del micrófono.' },
    'games.nr.nextRoundButton': { en: 'Next round',
      es: 'Siguiente ronda' },
    'games.nr.levelChip': { en: 'Level {n}',
      es: 'Nivel {n}' },
    'games.nr.lv1': { en: 'E string starter',
      es: 'Primeros pasos en Mi grave' },
    'games.nr.lv2': { en: 'A string starter',
      es: 'Primeros pasos en La' },
    'games.nr.lv3': { en: 'Two strings',
      es: 'Dos cuerdas' },
    'games.nr.lv4': { en: 'Long notes & rests',
      es: 'Notas largas y silencios' },
    'games.nr.lv5': { en: 'Up to fret 5',
      es: 'Hasta el traste 5' },
    'games.nr.lv6': { en: 'First eighths',
      es: 'Primeras corcheas' },
    'games.nr.lv7': { en: 'Eighths to fret 5',
      es: 'Corcheas hasta el traste 5' },
    'games.nr.lv8': { en: 'Up to fret 7',
      es: 'Hasta el traste 7' },
    'games.nr.lv9': { en: 'Eighth-note grooves',
      es: 'Ritmos de corcheas' },
    'games.nr.lv10': { en: 'The whole neck',
      es: 'El mástil completo' },
    'games.nr.lv11': { en: 'Eighths up the whole neck',
      es: 'Corcheas por todo el mástil' },
    'games.nr.lv12': { en: 'Sixteenth sprint',
      es: 'Carrera de semicorcheas' },
    'games.nr.lv13': { en: 'First power chords',
      es: 'Primeros acordes de potencia' },
    'games.nr.lv14': { en: 'Power chords up the neck',
      es: 'Acordes de potencia por el mástil' },
    'games.nr.lv15': { en: 'Power-chord chug',
      es: 'Chug de acordes de potencia' },
    'games.nr.meta.frets': { en: 'frets 0–{n}',
      es: 'trastes 0–{n}' },
    'games.nr.meta.pcRoots': { en: 'power chords, roots at frets 0–{n}',
      es: 'acordes de potencia, raíces en los trastes 0–{n}' },
    'games.nr.meta.stringsA': { en: 'A string only',
      es: 'solo la cuerda La' },
    'games.nr.meta.stringsBoth': { en: 'E + A strings',
      es: 'cuerdas Mi grave y La' },
    'games.nr.meta.stringsE': { en: 'low E string only',
      es: 'solo la cuerda Mi grave' },
    'games.nr.newBest': { en: 'New best — you beat your old {prevBest}!',
      es: '¡Nuevo récord — superaste tu {prevBest} anterior!' },
    'games.nr.nextLevelButton': { en: 'Next level',
      es: 'Siguiente nivel' },
    'games.nr.notPlayedYet': { en: 'Not played yet',
      es: 'Aún no lo has jugado' },
    'games.nr.offsetLabel': { en: 'Mic timing offset',
      es: 'Ajuste de tiempo del micrófono' },
    'games.nr.offsetTip': { en: 'Your device’s mic hears you a moment after you play — this slider corrects for that. Play a round right on the beat, then check the results: told you’re “late”? Raise it. Told you’re “rushing”? Lower it. It’s set right when the results say your timing is on the beat.',
      es: 'El micrófono de tu dispositivo te oye un instante después de tocar — este ajuste lo corrige. Toca una ronda justo con el pulso y mira los resultados: ¿te dice «tarde»? Súbelo. ¿Te dice que te adelantas? Bájalo. Está bien puesto cuando los resultados digan que tu tiempo está en el pulso.' },
    'games.nr.passCleared': { en: 'Level cleared!',
      es: '¡Nivel superado!' },
    'games.nr.passLadderDone': { en: 'Ladder complete — you’ve run the whole neck!',
      es: '¡Escalera completa — recorriste todo el mástil!' },
    'games.nr.passUnlocked': { en: 'Level {n} unlocked!',
      es: '¡Nivel {n} desbloqueado!' },
    'games.nr.passUnlockedTwo': { en: 'Levels {a} and {b} unlocked!',
      es: '¡Niveles {a} y {b} desbloqueados!' },
    'games.nr.playButton': { en: 'Play',
      es: 'Jugar' },
    'games.nr.practiceDoor': { en: 'Practice a specific skill',
      es: 'Practica una destreza específica' },
    'games.nr.race.aria': { en: 'Race lane: your guitar moves forward for every note you land, and the flag is a perfect round.',
      es: 'Carril de carrera: tu guitarra avanza con cada nota que aciertas, y la bandera es una ronda perfecta.' },
    'games.nr.race.unlock': { en: 'unlock',
      es: 'desbloqueo' },
    'games.nr.readyBars': { en: '{bars} bars of 4/4',
      es: '{bars} compases de 4/4' },
    'games.nr.readyRhythms': { en: 'Rhythms: {list} · pass at {pct}%',
      es: 'Ritmos: {list} · se supera con {pct}%' },
    'games.nr.resLine': { en: '{hits} of {total} notes, {perfects} perfect.',
      es: '{hits} de {total} notas, {perfects} perfectas.' },
    'games.nr.resPitch': { en: '{n} more were on the beat but the wrong note.',
      es: '{n} más iban a tiempo pero con la nota equivocada.' },
    'games.nr.resPitchOne': { en: '{n} more was on the beat but the wrong note.',
      es: '{n} más iba a tiempo pero con la nota equivocada.' },
    'games.nr.stageDown': { en: 'Going back to {name}.',
      es: 'Volviendo a {name}.' },
    'games.nr.stageStay': { en: 'Staying here one more round — you’re close.',
      es: 'Te quedas aquí una ronda más — estás cerca.' },
    'games.nr.stageTop': { en: 'Last stage. Keep playing rounds here.',
      es: 'Última etapa. Sigue jugando rondas aquí.' },
    'games.nr.stageUp': { en: 'Stage up! Next: {name}.',
      es: '¡Subes de etapa! Siguiente: {name}.' },
    'games.nr.startButton': { en: 'Play it',
      es: 'Tócalo' },
    'games.nr.tier.e8': { en: 'first eighth notes',
      es: 'primeras corcheas' },
    'games.nr.tier.e8s': { en: 'steady eighths',
      es: 'corcheas seguidas' },
    'games.nr.tier.long': { en: 'halves, wholes & rests',
      es: 'blancas, redondas y silencios' },
    'games.nr.tier.q': { en: 'quarter notes',
      es: 'negras' },
    'games.nr.tier.s16': { en: 'sixteenth bursts',
      es: 'ráfagas de semicorcheas' },
    'games.nr.tipHowToPlay': { en: 'Every round is new. Play each note on your real guitar as it crosses the line. The mic checks the note AND the beat.',
      es: 'Cada ronda es nueva. Toca cada nota en tu guitarra real cuando cruce la línea. El micrófono comprueba la nota Y el tiempo.' },
    'games.nr.tipPlay': { en: 'Play each note as it crosses the purple line. Missed notes just stay silent — keep going.',
      es: 'Toca cada nota cuando cruce la línea morada. Las notas falladas simplemente quedan en silencio — sigue adelante.' },
    'games.nr.title': { en: 'Note Runner',
      es: 'Corredor de notas' },
    'games.nr.tryAgainButton': { en: 'Try again',
      es: 'Inténtalo de nuevo' },
    'games.nr.weakLine': { en: 'Coming back around until they’re clean: {list}',
      es: 'Volverán a aparecer hasta que salgan limpias: {list}' },
    'games.ntr.desc': { en: '60 seconds, name the song from its riff. No tab shown — just your ears, choosing from the four songs with real note-by-note riffs on this site.',
      es: '60 segundos, nombra la canción por su riff. No se muestra la tablatura — solo tus oídos, eligiendo entre las cuatro canciones que tienen riffs nota por nota en este sitio.' },
    'games.ntr.playButton': { en: 'Play the riff',
      es: 'Reproducir el riff' },
    'games.ntr.startButton': { en: 'Start — 60 seconds',
      es: 'Empezar — 60 segundos' },
    'games.ntr.tip': { en: 'Tap Play, then pick the song by ear — nothing is shown. Right answers build a streak — every 5 in a row is worth more points. Miss one and the right answer lights up green, then that riff comes back later. On a laptop, keys 1–4 answer.',
      es: 'Toca Reproducir y elige la canción de oído — no se muestra nada. Las respuestas correctas forman una racha — cada 5 seguidas valen más puntos. Si fallas, la respuesta correcta se ilumina en verde, y ese riff vuelve a aparecer más tarde. En una laptop, las teclas 1–4 responden.' },
    'games.ntr.title': { en: 'Name That Riff',
      es: 'Adivina el riff' },
    'games.pd.desc': { en: '60 seconds: one strum pattern is written, one bar is played out loud — does what you hear match what you see?',
      es: '60 segundos: un patrón de rasgueo está escrito y se oye un compás — ¿lo que escuchas coincide con lo que ves?' },
    'games.pd.match': { en: 'It matches',
      es: 'Coincide' },
    'games.pd.noMatch': { en: 'It doesn\'t match',
      es: 'No coincide' },
    'games.pd.playButton': { en: 'Play the bar',
      es: 'Reproducir el compás' },
    'games.pd.startButton': { en: 'Start — 60 seconds',
      es: 'Empezar — 60 segundos' },
    'games.pd.tip': { en: 'Read the written bar (D = downstrum, U = upstrum), then listen — a click marks the four beats while the bar strums, and the answer buttons unlock when it ends. Decide whether what you heard matches what you see. Right answers build a streak — every 5 in a row is worth more points. On a laptop, keys 1–2 answer.',
      es: 'Lee el compás escrito (D = rasgueo hacia abajo, U = rasgueo hacia arriba) y luego escucha — un clic marca los cuatro tiempos mientras suena el compás, y los botones de respuesta se desbloquean cuando termina. Decide si lo que escuchaste coincide con lo que ves. Las respuestas correctas forman una racha — cada 5 seguidas valen más puntos. En una laptop, las teclas 1–2 responden.' },
    'games.pd.title': { en: 'Pattern Detective',
      es: 'Detective de patrones' },
    'games.ps.desc': { en: 'A growing note sequence plays from the pentatonic pattern you know — tap it back in order. How long a sequence can you hold?',
      es: 'Suena una secuencia de notas que va creciendo, del patrón pentatónico que ya conoces — repítela tocando en orden. ¿Qué tan larga puedes sostenerla?' },
    'games.ps.nice': { en: 'Nice — one longer.',
      es: '¡Bien! — una nota más.' },
    'games.ps.round': { en: 'Round {n}',
      es: 'Ronda {n}' },
    'games.ps.roundsCleared': { en: '{n} rounds cleared.',
      es: '{n} rondas superadas.' },
    'games.ps.roundsClearedOne': { en: '1 round cleared.',
      es: '1 ronda superada.' },
    'games.ps.startButton': { en: 'Start',
      es: 'Empezar' },
    'games.ps.tip': { en: 'Six pads, one octave of pentatonic Pattern 1 (root, ♭3, 4, 5, ♭7, root). Watch and listen to the sequence, then tap the pads back in the same order. Each clean round adds one more note. On a laptop, keys 1–6 answer.',
      es: 'Seis casillas, una octava del Patrón pentatónico 1 (raíz, ♭3, 4, 5, ♭7, raíz). Observa y escucha la secuencia, y luego toca las casillas en el mismo orden. Cada ronda limpia agrega una nota más. En una laptop, las teclas 1–6 responden.' },
    'games.ps.title': { en: 'Pentatonic Simon',
      es: 'Simón pentatónico' },
    'games.ps.watch': { en: 'Watch and listen…',
      es: 'Observa y escucha…' },
    'games.ps.yourTurn': { en: 'Your turn — repeat it back.',
      es: 'Tu turno — repítela.' },
    /* Pentatonic Simon Guitar Hero. It is the same game as games.ps.* with the
       guitar as the controller, so it deliberately reuses games.ps.round /
       .watch / .nice / .roundsCleared rather than duplicating them — only the
       strings that actually differ (you PLAY it back, and the mic can mishear)
       live here. */
    'games.psg.desc': { en: 'The same growing sequence — but you answer on your real guitar. The mic listens for every note of Pattern 1.',
      es: 'La misma secuencia que va creciendo — pero respondes en tu guitarra de verdad. El micrófono escucha cada nota del Patrón 1.' },
    'games.psg.legend': { en: 'Your six notes — Pattern 1 starting at fret 5.',
      es: 'Tus seis notas — el Patrón 1 empezando en el traste 5.' },
    'games.psg.padPos': { en: '{string} string · fret {fret}',
      es: 'cuerda {string} · traste {fret}' },
    'games.psg.startButton': { en: 'Start — guitar in hand',
      es: 'Empezar — guitarra en mano' },
    'games.psg.startingMic': { en: 'Starting the mic…',
      es: 'Encendiendo el micrófono…' },
    'games.psg.tip': { en: 'Six positions, one octave of pentatonic Pattern 1 at fret 5. Watch and listen to the sequence, then play it back on your guitar in the same order — the mic checks each note. Each clean round adds one more note. There is no timer. One wrong note ends the run.',
      es: 'Seis posiciones, una octava del Patrón pentatónico 1 en el traste 5. Observa y escucha la secuencia, y luego tócala en tu guitarra en el mismo orden — el micrófono revisa cada nota. Cada ronda limpia agrega una nota más. No hay cronómetro. Una nota equivocada termina la partida.' },
    'games.psg.title': { en: 'Pentatonic Simon Guitar Hero',
      es: 'Simón pentatónico: héroe de la guitarra' },
    'games.psg.tuneTip': { en: 'The mic only hears the note you play — if it keeps mishearing you, tune up and play a little closer to the mic.',
      es: 'El micrófono solo escucha la nota que tocas — si sigue oyéndote mal, afina y toca un poco más cerca del micrófono.' },
    'games.psg.wrongNote': { en: 'I heard {heard}. The next note was {want} — {string} string, fret {fret}.',
      es: 'Escuché {heard}. La siguiente nota era {want} — cuerda {string}, traste {fret}.' },
    'games.psg.wrongOctaveHigh': { en: 'That was the right note, {want} — just an octave high. Play it on the {string} string, fret {fret}.',
      es: 'Esa era la nota correcta, {want} — solo una octava más aguda. Tócala en la cuerda {string}, traste {fret}.' },
    'games.psg.wrongOctaveLow': { en: 'That was the right note, {want} — just an octave low. Play it on the {string} string, fret {fret}.',
      es: 'Esa era la nota correcta, {want} — solo una octava más grave. Tócala en la cuerda {string}, traste {fret}.' },
    'games.psg.yourTurn': { en: 'Your turn — play it back.',
      es: 'Tu turno — tócala.' },
    // A5 has two shapes in Sweet Child O' Mine's round; the open one is named so it cannot be mistaken for the fret-5 one (coach.js pwChordName).
    'games.pw.chord.a5open': { en: 'A5 (open)',
      es: 'A5 (al aire)' },
    'games.pw.desc': { en: 'Switch between two three-finger power chords, or let the computer pick them. Slide along one string, then jump between strings. Or practice the switches from Sweet Child O\' Mine and "the cure": 4 times back and forth, then faster. Go faster each round.',
      es: 'Cambia entre dos acordes de potencia de tres dedos, o deja que la computadora los elija. Desliza por una cuerda, luego salta entre cuerdas. O practica los cambios de Sweet Child O\' Mine y "the cure": 4 veces de ida y vuelta, y luego más rápido. Ve más rápido cada ronda.' },
    'games.pw.group.a': { en: 'Slide along the A string',
      es: 'Desliza por la cuerda La' },
    'games.pw.group.jump': { en: 'Jump between strings',
      es: 'Salta entre cuerdas' },
    // \u00a0 (no-break space) keeps "low E" / "Mi grave" together: in the narrow pair columns the title broke between "low" and "E".
    'games.pw.group.low': { en: 'Slide along the low\u00a0E string',
      es: 'Desliza por la cuerda Mi\u00a0grave' },
    'games.pw.group.random': { en: 'The computer picks the chords',
      es: 'La computadora elige los acordes' },
    'games.pw.group.songs': { en: 'Songs',
      es: 'Canciones' },
    'games.pw.group.tempo': { en: 'Tempo (beats per minute)',
      es: 'Tempo (pulsos por minuto)' },
    'games.pw.tempoSliderAria': { en: 'Tempo, beats per minute',
      es: 'Tempo, pulsos por minuto' },
    'games.pw.move.down': { en: 'slide down {n} frets',
      es: 'baja {n} trastes' },
    'games.pw.move.downOne': { en: 'slide down 1 fret',
      es: 'baja 1 traste' },
    // To an open shape (E5, or A5 open): the root string rings open and the fingers sit on {fret}.
    'games.pw.move.open': { en: 'open {string} string, fingers on fret {fret}',
      es: 'cuerda {string} al aire, dedos en el traste {fret}' },
    'games.pw.move.string': { en: 'move to the {string} string, fret {fret}',
      es: 'pasa a la cuerda {string}, traste {fret}' },
    'games.pw.move.up': { en: 'slide up {n} frets',
      es: 'sube {n} trastes' },
    'games.pw.move.upOne': { en: 'slide up 1 fret',
      es: 'sube 1 traste' },
    'games.pw.randomNote': { en: 'The computer picks two power chords each round and shows them when you press Start.',
      es: 'La computadora elige dos acordes de potencia en cada ronda y los muestra cuando presionas Empezar.' },
    // Power Chord Switch's one way back to the chords (coach.js pwBackBtnHtml): the same words at the top of the setup's songs view and of the done screen.
    // Power Chord Switch has chords to pick, not loops (Change Up keeps games.cc.pickDifferentLoop).
    'games.pw.pickDifferent': { en: 'Pick different chords',
      es: 'Elige otros acordes' },
    'games.pw.randomPair': { en: 'Two random chords',
      es: 'Dos acordes al azar' },
    // The two song buttons: the title is the song's own name in both languages; the second line counts the chords in the round.
    'games.pw.song.sweetChild': { en: 'Sweet Child O\' Mine',
      es: 'Sweet Child O\' Mine' },
    'games.pw.song.theCure': { en: '"the cure"',
      es: '"the cure"' },
    // A song switch (coach.js, `ladder`): 3 rounds of 4 back-and-forths, each round faster. {bpm} is the round's tempo.
    // The Songs column on the pairs view: one button per song, the second line counts its switches. The songs view's back button is games.pw.pickDifferent.
    'games.pw.songSub': { en: '{n} switches',
      es: '{n} cambios' },
    // The big line on the play screen after each change is graded (coach-chords.js ccShowLast): ✓ right (as soon as a strum reads right), ✗ the chord sounded wrong (games.pw.last.quiet when the strum gave no notes at all), – no strum heard (both when the chord's time ends; ccSpanRule).
    'games.pw.last.ok': { en: '\u2713 {chord} \u2014 right',
      es: '\u2713 {chord} \u2014 bien' },
    'games.pw.last.wrong': { en: '\u2717 {chord} \u2014 wrong chord',
      es: '\u2717 {chord} \u2014 acorde equivocado' },
    'games.pw.last.quiet': { en: '\u2717 {chord} \u2014 notes not heard clearly',
      es: '\u2717 {chord} \u2014 no oí bien las notas' },
    'games.pw.last.miss': { en: '\u2013 {chord} \u2014 no strum heard',
      es: '\u2013 {chord} \u2014 sin rasgueo' },
    // Power Chord Switch's done screen (2026-11-14): it grades the chord, not the timing (coach-chords.js ccSpanRule), so these say nothing about being on time. Change Up keeps games.cc.*.
    'games.pw.verdict.great': { en: '{ok} of {total} changes right — you can play at that speed now.',
      es: '{ok} de {total} cambios bien — ya puedes tocar a esa velocidad.' },
    'games.pw.verdict.okMessy': { en: '{ok} of {total} changes worked ({off} sounded messy).',
      es: '{ok} de {total} cambios funcionaron ({off} sonaron desordenados).' },
    'games.pw.verdict.okMessyOne': { en: '{ok} of {total} changes worked (1 sounded messy).',
      es: '{ok} de {total} cambios funcionaron (1 sonó desordenado).' },
    'games.pw.breakdown': { en: '\u2713 {ok} right \u00b7 \u2717 {off} chord sounded wrong \u00b7 \u2013 {miss} no strum heard',
      es: '\u2713 {ok} bien \u00b7 \u2717 {off} el acorde sonó mal \u00b7 \u2013 {miss} sin rasgueo' },
    'games.pw.advice.practiceWorst': { en: 'Practice just {worst} on its own until the new chord sounds clear.',
      es: 'Practica solo {worst} por separado hasta que el nuevo acorde suene claro.' },
    'games.pw.ladder.again': { en: 'Again from {bpm} BPM',
      es: 'De nuevo desde {bpm} BPM' },
    'games.pw.ladder.intro': { en: 'Switch back and forth 4 times. {rounds} rounds, each one faster.',
      es: 'Cambia de ida y vuelta 4 veces. {rounds} rondas, cada una más rápida.' },
    'games.pw.ladder.lastRound': { en: 'Last round',
      es: 'Última ronda' },
    'games.pw.ladder.nextBpm': { en: 'Next round: {bpm} BPM',
      es: 'Próxima ronda: {bpm} BPM' },
    'games.pw.ladder.roundBpm': { en: 'Round {n}: {bpm} BPM',
      es: 'Ronda {n}: {bpm} BPM' },
    'games.pw.ladder.roundResult': { en: 'Round {n} · {bpm} BPM: {ok} of {total}',
      es: 'Ronda {n} · {bpm} BPM: {ok} de {total}' },
    'games.pw.ladder.stage': { en: 'Round {n} of {total} · {bpm} BPM',
      es: 'Ronda {n} de {total} · {bpm} BPM' },
    'games.pw.ladder.start': { en: 'Start — {n} rounds',
      es: 'Empezar — {n} rondas' },
    // Power Chord Switch's note on how the mic hears a chord; it rides in the closed "How the mic listens" fold (ccRenderSetup) so the rules in games.pw.tip stay short and open.
    'games.pw.tipMic': { en: 'I check the chord in every strum. A strum whose notes I cannot hear does not count. I hear best in a quiet spot.',
      es: 'Reviso el acorde en cada rasgueo. Un rasgueo cuyas notas no oigo no cuenta. Oigo mejor en un lugar tranquilo.' },
    'games.pw.tip': { en: '{clicks}, then <strong>strum the power chord on every beat</strong> — it switches {rate}. A strum of the new chord any time before the next switch counts. Keep your fingers down. Sliding up the neck means toward the body. Do not strum the strings marked X. The click is silent: watch the beat dots.',
      es: '{clicks}, luego <strong>rasguea el acorde de potencia en cada tiempo</strong> — cambia {rate}. Cuenta un rasgueo del nuevo acorde en cualquier momento antes del siguiente cambio. Mantén los dedos abajo. Deslizar hacia arriba en el mástil es hacia el cuerpo. No rasguees las cuerdas marcadas con X. El clic queda en silencio: mira los puntos del tiempo.' },
    'games.pw.title': { en: 'Power Chord Switch',
      es: 'Cambio de acordes de potencia' },
    'games.radar.advice.one': { en: 'Say the pattern out loud while you strum.',
      es: 'Di el patrón en voz alta mientras rasgueas.' },
    'games.radar.advice.three': { en: 'Level up: try it {n} BPM faster, or switch chords each bar on your own.',
      es: 'Sube de nivel: pruébalo {n} BPM más rápido, o cambia de acorde en cada compás por tu cuenta.' },
    'games.radar.advice.threeTop': { en: 'The tempo cannot go higher. Switch chords each bar on your own.',
      es: 'El tempo no puede subir más. Cambia de acorde en cada compás por tu cuenta.' },
    'games.radar.advice.two': { en: 'Play one more round at this speed.',
      es: 'Toca una ronda más a esta velocidad.' },
    'games.radar.advice.zero': { en: 'Two easy fixes: move closer to the mic and strum a little harder, or drop {n} BPM.',
      es: 'Dos arreglos fáciles: acércate más al micrófono y rasguea un poco más fuerte, o baja {n} BPM.' },
    'games.radar.advice.zeroFloor': { en: 'Move closer to the mic and strum a little harder.',
      es: 'Acércate más al micrófono y rasguea un poco más fuerte.' },
    'games.radar.againAtBpm': { en: 'Again at {bpm}',
      es: 'Otra vez a {bpm}' },
    'games.radar.barOfTotal': { en: 'bar {bar}/{total}',
      es: 'compás {bar}/{total}' },
    'games.radar.barTooltip': { en: 'bar {n}',
      es: 'compás {n}' },
    'games.radar.biasEarly': { en: 'You strum a little early (about {ms}ms) — relax and wait for the beat.',
      es: 'Rasgueas un poco temprano (unos {ms}ms) — relájate y espera el tiempo.' },
    'games.radar.biasLate': { en: 'You strum a little late (about {ms}ms) — move with the beat.',
      es: 'Rasgueas un poco tarde (unos {ms}ms) — muévete con el tiempo.' },
    'games.radar.changePatternButton': { en: 'Change pattern',
      es: 'Cambiar patrón' },
    'games.radar.chipExtraStrums': { en: 'Extra strums {n}',
      es: 'Rasgueos extra {n}' },
    'games.radar.chipHit': { en: 'Hit {n}',
      es: 'Acierto {n}' },
    'games.radar.chipMiss': { en: 'Miss {n}',
      es: 'Fallo {n}' },
    'games.radar.desc': { en: 'Strum a real pattern on your real guitar — the mic checks your timing, not your notes.',
      es: 'Rasguea un patrón real en tu guitarra real — el micrófono revisa tu tiempo, no tus notas.' },
    'games.radar.hint.downs': { en: 'One downstrum on every beat: 1, 2, 3, 4. Count out loud — it helps your arm stay steady on the beat.',
      es: 'Un rasgueo hacia abajo en cada tiempo: 1, 2, 3, 4. Cuenta en voz alta — ayuda a que tu brazo se mantenga firme en el tiempo.' },
    'games.radar.hint.eighths': { en: 'Down on every beat, up on every "+". Your arm never stops moving.',
      es: 'Abajo en cada tiempo, arriba en cada "+". Tu brazo nunca deja de moverse.' },
    'games.radar.hint.faithful': { en: 'Down, down-up, up-down-up. On the dots your arm still swings — it just misses the strings.',
      es: 'Abajo, abajo-arriba, arriba-abajo-arriba. En los puntos tu brazo sigue moviéndose — solo que no toca las cuerdas.' },
    'games.radar.hint.reggae': { en: 'Strum only on every "+". Stay silent on the beat — count it in your head.',
      es: 'Rasguea solo en cada "+". Queda en silencio en el tiempo — cuéntalo en tu cabeza.' },
    'games.radar.listeningStrumAlong': { en: 'Listening — strum along',
      es: 'Escuchando — sigue rasgueando' },
    'games.radar.newBest': { en: 'New best! Your old best today was {prevBest}.',
      es: '¡Nuevo récord! Tu mejor puntaje de hoy antes era {prevBest}.' },
    'games.radar.patternGroupTitle': { en: 'Pattern',
      es: 'Patrón' },
    'games.radar.startBarsButton': { en: 'Start — {bars} bars',
      es: 'Empezar — {bars} compases' },
    'games.radar.tipCountInThenStrum': { en: '4 clicks, then strum — the click goes quiet while the mic listens.',
      es: '4 clics, y luego rasguea — el clic queda en silencio mientras el micrófono escucha.' },
    'games.radar.tipHoldChord': { en: 'Hold any chord you know — Em is a good choice. The radar listens to your timing, not your notes. And it hears WHEN you strum, not which way — follow the arrows with your arm anyway.',
      es: 'Sostén cualquier acorde que sepas — Em es una buena opción. El radar escucha tu ritmo, no tus notas. Y escucha CUÁNDO rasgueas, no en qué dirección — sigue las flechas con el brazo de todas formas.' },
    'games.radar.tipNoClickNow': { en: 'No click now — keep the count-in’s beat going with your foot.',
      es: 'Ahora no hay clic — sigue el tiempo del conteo de entrada con el pie.' },
    'games.radar.tipQuietRoom': { en: 'Quiet room, guitar close to the mic. 4 count-in clicks, then the click goes silent — it can’t sound while the mic listens — so keep the beat with your foot or in your head.',
      es: 'Cuarto silencioso, guitarra cerca del micrófono. 4 clics de conteo de entrada, y luego el clic queda en silencio — no puede sonar mientras el micrófono escucha — así que sigue el tiempo con el pie o en tu cabeza.' },
    'games.radar.title': { en: 'Strum Radar',
      es: 'Radar de rasgueo' },
    'games.radar.verdict.one': { en: '{acc}% on the beat — the pattern is starting to land.',
      es: '{acc}% a tiempo — el patrón está empezando a caer en su lugar.' },
    'games.radar.verdict.three': { en: '{acc}% of strums on the beat — your strumming arm is steady on real strings.',
      es: '{acc}% de los rasgueos a tiempo — tu brazo de rasgueo está firme en cuerdas reales.' },
    'games.radar.verdict.two': { en: '{acc}% on the beat — you have almost got this pattern.',
      es: '{acc}% a tiempo — ya casi dominas este patrón.' },
    'games.radar.verdict.zero': { en: '{acc}% — the radar barely heard the pattern.',
      es: '{acc}% — el radar apenas escuchó el patrón.' },
    'games.riff.advice.one': { en: 'Watch one note at a time — the next one always comes in from the right.',
      es: 'Mira una nota a la vez — la siguiente siempre entra desde la derecha.' },
    'games.riff.advice.threeMax': { en: 'You can play this riff at full speed.',
      es: 'Ya puedes tocar este riff a toda velocidad.' },
    'games.riff.advice.threeMore': { en: 'Level up: the next speed level is open.',
      es: 'Sube de nivel: el siguiente nivel de velocidad está abierto.' },
    'games.riff.advice.two': { en: 'Play one more round at this speed.',
      es: 'Toca una ronda más a esta velocidad.' },
    'games.riff.advice.zeroHearIt': { en: 'Press "Hear it" a few times so your ears learn the riff, then try again.',
      es: 'Presiona «Escuchar» varias veces para que tus oídos aprendan el riff, y luego inténtalo de nuevo.' },
    'games.riff.advice.zeroSlower': { en: 'Drop to a slower speed level.',
      es: 'Baja a un nivel de velocidad más lento.' },
    'games.riff.allSongsButton': { en: 'All songs',
      es: 'Todas las canciones' },
    'games.riff.barOfTotal': { en: 'bar {bar}/{total}',
      es: 'compás {bar}/{total}' },
    'games.riff.bestPercent': { en: 'Best: {pct}%',
      es: 'Mejor: {pct}%' },
    'games.riff.biasEarly': { en: 'You press a little early (about {ms}ms) — wait for the click.',
      es: 'Presionas un poco temprano (unos {ms}ms) — espera al clic.' },
    'games.riff.biasLate': { en: 'You press a little late (about {ms}ms) — move with the click.',
      es: 'Presionas un poco tarde (unos {ms}ms) — muévete con el clic.' },
    'games.riff.chipExtraPresses': { en: 'Extra presses {n}',
      es: 'Pulsaciones extra {n}' },
    'games.riff.chipGood': { en: 'Good {n}',
      es: 'Bien {n}' },
    'games.riff.chipMiss': { en: 'Miss {n}',
      es: 'Fallo {n}' },
    'games.riff.chipPerfect': { en: 'Perfect {n}',
      es: 'Perfecto {n}' },
    'games.riff.clearToUnlock': { en: 'Clear {title} at full speed to unlock',
      es: 'Supera {title} a velocidad completa para desbloquear' },
    'games.riff.clearedTier': { en: 'cleared {tier}',
      es: 'superado en {tier}' },
    'games.riff.desc': { en: 'The class songs as a falling-note game — hit the right string as the TAB scrolls, and the riff plays itself. Play with keys or taps, no guitar needed. Or pick My guitar to play it on your guitar: the mic listens, so it needs a quiet room.',
      es: 'Las canciones de la clase como un juego de notas que caen — toca la cuerda correcta mientras se desplaza el TAB, y el riff suena solo. Juega con teclas o toques, sin guitarra. O elige Mi guitarra para tocarlo en tu guitarra: el micrófono escucha, así que necesitas un cuarto tranquilo.' },
    'games.riff.fasterButton': { en: 'Faster',
      es: 'Más rápido' },
    'games.riff.getReady': { en: 'get ready…',
      es: 'prepárate…' },
    'games.riff.hearItButton': { en: 'Hear it',
      es: 'Escuchar' },
    'games.riff.howToPlayTitle': { en: 'How do you want to play it?',
      es: '¿Cómo quieres tocarlo?' },
    'games.riff.longestStreak': { en: 'Longest streak: {n} in a row.',
      es: 'Racha más larga: {n} seguidos.' },
    'games.riff.metroOff': { en: 'Click off — nice and steady!',
      es: 'Clic apagado — ¡qué firme vas!' },
    'games.riff.metroOn': { en: 'Click on',
      es: 'Clic activado' },
    'games.riff.modeKeysTap': { en: 'Keys / tap',
      es: 'Teclas / toques' },
    'games.riff.modeMyGuitar': { en: 'My guitar',
      es: 'Mi guitarra' },
    'games.riff.newBest': { en: 'New best! Your old best today was {prevBest}.',
      es: '¡Nuevo récord! Tu mejor puntaje de hoy antes era {prevBest}.' },
    'games.riff.newSongUnlocked': { en: 'New song unlocked: {title}!',
      es: '¡Nueva canción desbloqueada: {title}!' },
    'games.riff.newTierUnlocked': { en: 'New speed level unlocked: {tier} ({bpm} BPM)!',
      es: '¡Nuevo nivel de velocidad desbloqueado: {tier} ({bpm} BPM)!' },
    'games.riff.nextSongButton': { en: 'Next song',
      es: 'Siguiente canción' },
    'games.riff.noSoundMsg': { en: 'Sound isn’t available in this browser, and this game needs the click.',
      es: 'El sonido no está disponible en este navegador, y este juego necesita el clic.' },
    'games.riff.notPlayedYet': { en: 'Not played yet',
      es: 'Todavía no jugado' },
    'games.riff.slowerButton': { en: 'Slower',
      es: 'Más lento' },
    'games.riff.song.luna.hint': { en: '"Luna" is in 6/8, so every click is one BIG beat — two per bar. Four beats of F, four of Am — two bars each — then three high solo notes.',
      es: '"Luna" se toca en 6/8, así que cada clic es un tiempo GRANDE — dos por compás. Cuatro tiempos de F, cuatro de Am — dos compases cada uno — y luego tres notas agudas de solo.' },
    'games.riff.song.luna.sub': { en: 'The F–Am vamp in big downbeats, two bars each, plus three solo notes.',
      es: 'El vamp F–Am en tiempos fuertes grandes, dos compases cada uno, más tres notas de solo.' },
    'games.riff.song.sna.hint': { en: 'One note per beat, then one beat of rest at the end of each lap. Count 1-2-3-4 with the click. (This is the straight-quarter-note teaching version, to make it easy to count — on the record the notes are not all the same length.)',
      es: 'Una nota por tiempo, y luego un tiempo de silencio al final de cada vuelta. Cuenta 1-2-3-4 con el clic. (Esta es la versión de enseñanza en negras rectas, para que sea fácil de contar — en la grabación original las notas no duran todas lo mismo.)' },
    'games.riff.song.sna.sub': { en: 'The main riff — seven notes, all on the A string.',
      es: 'El riff principal — siete notas, todas en la cuerda La.' },
    'games.riff.song.sweetchild.hint': { en: 'One note on beat 1 of every bar, then let it ring for three beats. Two bars per chord, so you play each root twice.',
      es: 'Una nota en el tiempo 1 de cada compás, y luego déjala sonar tres tiempos. Dos compases por acorde, así que tocas cada raíz dos veces.' },
    'games.riff.song.sweetchild.sub': { en: 'Verse bass notes — one long note every bar.',
      es: 'Notas de bajo de la estrofa — una nota larga en cada compás.' },
    'games.riff.song.watchtower.hint': { en: 'Each number is the root note of a power chord. Bar 1: G comes in on beat 3. Bar 2: G comes in on the "&" after 3.',
      es: 'Cada número es la nota raíz de un acorde de potencia. Compás 1: la G entra en el tiempo 3. Compás 2: la G entra en el "y" después del 3.' },
    'games.riff.song.watchtower.sub': { en: 'The Am–G–F–G loop as single bass notes.',
      es: 'El bucle Am–G–F–G como notas de bajo individuales.' },
    'games.riff.speedLevelTitle': { en: 'Speed level',
      es: 'Nivel de velocidad' },
    'games.riff.startPlayItButton': { en: 'Start — I’ll play it',
      es: 'Empezar — yo la toco' },
    'games.riff.tier.full': { en: 'Full speed',
      es: 'Velocidad completa' },
    'games.riff.tier.fullCleared': { en: 'full speed',
      es: 'velocidad completa' },
    'games.riff.tier.medium': { en: 'Medium',
      es: 'Media' },
    'games.riff.tier.mediumCleared': { en: 'medium speed',
      es: 'velocidad media' },
    'games.riff.tier.slow': { en: 'Slow',
      es: 'Lenta' },
    'games.riff.tier.slowCleared': { en: 'slow speed',
      es: 'velocidad lenta' },
    'games.riff.tipHowToPlay': { en: 'Fret numbers slide along the strings toward the purple line — press that string’s key (1–6), or tap its line, right as each number crosses. Every hit plays the real note, so a clean run IS the riff.',
      es: 'Los números de traste se deslizan por las cuerdas hacia la línea morada — presiona la tecla de esa cuerda (1–6), o toca su línea, justo cuando cada número la cruce. Cada acierto toca la nota real, así que una pasada limpia ES el riff.' },
    'games.riff.tipKeysLegend': { en: 'Keys: 1 = thin high e (top line) … 6 = thick low E (bottom line). On a phone, tap the string’s line instead. 4 clicks count you in.',
      es: 'Teclas: 1 = mi aguda fina (línea superior) … 6 = Mi grave gruesa (línea inferior). En un teléfono, toca la línea de la cuerda en su lugar. 4 clics de conteo de entrada antes de empezar.' },
    'games.riff.tipPlayOnRealGuitar': { en: 'Now play it on your real guitar — open the song’s Journey page for the TAB.',
      es: 'Ahora tócalo en tu guitarra real — abre la página del Recorrido de la canción para ver el TAB.' },
    'games.riff.tipPressString': { en: 'Press the string’s key (1–6) or tap its line as each number crosses the purple line.',
      es: 'Presiona la tecla de la cuerda (1–6) o toca su línea cuando cada número cruce la línea morada.' },
    'games.riff.tipUnlockNext': { en: 'Score 90% or better at one speed level to unlock the next.',
      es: 'Consigue 90% o más en un nivel de velocidad para desbloquear el siguiente.' },
    'games.riff.title': { en: 'Riff Runner',
      es: 'Corredor de riffs' },
    'games.riff.verdict.one': { en: '{acc}% on time — you are starting to catch the notes.',
      es: '{acc}% a tiempo — estás empezando a agarrar las notas.' },
    'games.riff.verdict.three': { en: '{acc}% on time — that was the real riff, played clean.',
      es: '{acc}% a tiempo — ese fue el riff real, tocado limpio.' },
    'games.riff.verdict.two': { en: '{acc}% on time — the riff is really taking shape.',
      es: '{acc}% a tiempo — el riff realmente está tomando forma.' },
    'games.riff.verdict.zero': { en: '{acc}% — this speed is too fast for now.',
      es: '{acc}% — esta velocidad es demasiado rápida por ahora.' },
    'games.rr.card01': { en: 'Strum all 6 strings slowly with your thumb, one strum per click. Make every strum soft and even.',
      es: 'Rasguea las 6 cuerdas despacio con el pulgar, un rasgueo por clic. Que cada rasgueo sea suave y parejo.' },
    'games.rr.card02': { en: 'Pluck only the A string 8 times, counting "1-2-3-4, 1-2-3-4" out loud.',
      es: 'Pulsa solo la cuerda La 8 veces, contando en voz alta «1-2-3-4, 1-2-3-4».' },
    'games.rr.card03': { en: 'Say the string names from thickest to thinnest — E, A, D, G, B, E — and pluck each string as you say it. Do the whole trip 3 times.',
      es: 'Di los nombres de las cuerdas de la más gruesa a la más fina — Mi grave, La, Re, Sol, Si, mi aguda — y pulsa cada cuerda mientras la dices. Haz el recorrido completo 3 veces.' },
    'games.rr.card04': { en: 'Pluck the low E string (the thickest one) 4 times, then the A string 4 times, then D, then G. Stay with the click.',
      es: 'Pulsa la cuerda Mi grave (la más gruesa) 4 veces, luego la cuerda La 4 veces, luego Re, luego Sol. Sigue el clic.' },
    'games.rr.card05': { en: 'On the low E string, play frets 0-1-2-3 going up, then 3-2-1-0 coming back. One note per click, over and over.',
      es: 'En la cuerda Mi grave, toca los trastes 0-1-2-3 subiendo, y luego 3-2-1-0 bajando. Una nota por clic, una y otra vez.' },
    'games.rr.card06': { en: 'Find G on the low E string (fret 3) and play it 5 times. Let every note ring — no buzz.',
      es: 'Busca el G en la cuerda Mi grave (traste 3) y tócalo 5 veces. Deja que cada nota suene limpia — sin zumbido.' },
    'games.rr.card07': { en: 'Walk E-F-G on the low E string (open, fret 1, fret 3) up and back, one note per click.',
      es: 'Camina E-F-G en la cuerda Mi grave (al aire, traste 1, traste 3) subiendo y bajando, una nota por clic.' },
    'games.rr.card08': { en: 'On the A string, play A-B-C (open, fret 2, fret 3) up and back, one note per click.',
      es: 'En la cuerda La, toca A-B-C (al aire, traste 2, traste 3) subiendo y bajando, una nota por clic.' },
    'games.rr.card09': { en: 'Play E5 for 4 clicks, then A5 for 4 clicks. Keep switching until the timer ends.',
      es: 'Toca E5 durante 4 clics, luego A5 durante 4 clics. Sigue cambiando hasta que termine el tiempo.' },
    'games.rr.card10': { en: 'Palm mute E5 (rest the side of your strumming hand on the strings, right by the bridge) and play 8 short chugs per group of 4 clicks.',
      es: 'Con palm mute en E5 (apoya el borde de tu mano de rasgueo sobre las cuerdas, justo junto al puente) toca 8 chugs cortos por cada grupo de 4 clics.' },
    'games.rr.card11': { en: 'Play the "Seven Nation Army" riff 4 times in a row without stopping. Stay with the click.',
      es: 'Toca el riff de "Seven Nation Army" 4 veces seguidas sin parar. Sigue el clic.' },
    'games.rr.card12': { en: 'Power-chord ladder: E5 → G5 → A5, one strum each, 2 clicks per chord — then come back down.',
      es: 'Escalera de acordes de potencia: E5 → G5 → A5, un rasgueo cada uno, 2 clics por acorde — y luego baja de regreso.' },
    'games.rr.card13': { en: 'Play minor pentatonic Pattern 1 going up, one note per click. Strict alternate picking: down-up-down-up.',
      es: 'Toca el Patrón 1 de la pentatónica menor subiendo, una nota por clic. Púa alterna estricta: abajo-arriba-abajo-arriba.' },
    'games.rr.card14': { en: 'Loop the first 4 notes of Pattern 1 with alternate picking. Keep the down-up motion steady the whole time.',
      es: 'Repite en bucle las primeras 4 notas del Patrón 1 con púa alterna. Mantén el movimiento abajo-arriba constante todo el tiempo.' },
    'games.rr.card15': { en: 'Play Pattern 1 up AND back down without stopping. Miss a note? Keep going — do not restart.',
      es: 'Toca el Patrón 1 subiendo Y bajando sin parar. ¿Te equivocas en una nota? Sigue adelante — no reinicies.' },
    'games.rr.card16': { en: 'Em to Am, one strum each: switch as many times as you can. Count your clean changes out loud.',
      es: 'Em a Am, un rasgueo cada uno: cambia tantas veces como puedas. Cuenta en voz alta tus cambios limpios.' },
    'games.rr.card17': { en: 'G to C, one strum each: switch as many times as you can before the timer ends.',
      es: 'G a C, un rasgueo cada uno: cambia tantas veces como puedas antes de que termine el tiempo.' },
    'games.rr.card18': { en: 'Loop Em → C → G with 4 downstrums on each chord. Strum on the click.',
      es: 'Repite en bucle Em → C → G con 4 rasgueos hacia abajo en cada acorde. Rasguea con el clic.' },
    'games.rr.card19': { en: 'Simplified F chord: press it, strum once, lift your whole hand off, put it back. Repeat until the timer ends.',
      es: 'Acorde de F simplificado: pisa el acorde, rasguea una vez, levanta toda la mano, y vuelve a ponerla. Repite hasta que termine el tiempo.' },
    'games.rr.card20': { en: 'Strum D-DU-UDU on Em, over and over. Your hand keeps swinging on the skips — it just misses the strings.',
      es: 'Rasguea D-DU-UDU en Em, una y otra vez. Tu mano sigue moviéndose en los saltos — solo que no toca las cuerdas.' },
    'games.rr.card21': { en: 'Reggae chop on Em: upstrums only, on every "+" between the clicks. Stay silent on the beat itself.',
      es: 'Picoteo reggae en Em: solo rasgueos hacia arriba, en cada «+» entre los clics. Queda en silencio justo en el tiempo.' },
    'games.rr.card22': { en: 'G to C with down-up eighths: D-U-D-U-D-U-D-U on each chord, then switch chords without stopping your hand.',
      es: 'G a C con corcheas abajo-arriba: D-U-D-U-D-U-D-U en cada acorde, y cambia de acorde sin detener la mano.' },
    'games.rr.card23': { en: 'Bm to Am, one strum each, switching every 4 clicks. Use the small Bm (top 4 strings only).',
      es: 'Bm a Am, un rasgueo cada uno, cambiando cada 4 clics. Usa el Bm pequeño (solo las 4 cuerdas más agudas).' },
    'games.rr.card24': { en: 'Full F barre chord: press, strum once, hold for about 4 seconds, then relax your hand completely. Repeat until the timer ends.',
      es: 'Cejilla completa de F: pisa, rasguea una vez, sostén unos 4 segundos, y luego relaja la mano por completo. Repite hasta que termine el tiempo.' },
    'games.rr.card25': { en: 'Make the E-shape barre at fret 1 (that is F), then slide the whole shape up 3 frets and back, strumming once at each stop.',
      es: 'Haz la cejilla en forma de E en el traste 1 (eso es F), y luego desliza toda la forma 3 trastes hacia arriba y de regreso, rasgueando una vez en cada parada.' },
    'games.rr.card26': { en: 'Fingerpick Am: thumb plays the A string, then your first, second, and third fingers play the G, B, and high e strings — one at a time, one note per click.',
      es: 'Fingerpicking en Am: el pulgar toca la cuerda La, y luego tus dedos índice, medio y anular tocan las cuerdas Sol, Si y mi aguda — uno a la vez, una nota por clic.' },
    'games.rr.card27': { en: 'Hold Em and pluck with your thumb: the low E string, the D string, the low E string, the D string — one pluck per click, at a steady speed.',
      es: 'Sostén Em y pulsa con el pulgar: la cuerda Mi grave, la cuerda Re, la cuerda Mi grave, la cuerda Re — una pulsación por clic, a velocidad constante.' },
    'games.rr.card28': { en: 'Pick a dot fret — 3, 5, 7, or 9. Pluck that fret on all 6 strings, thickest to thinnest, saying each note’s name out loud as you go. Finished all six strings? Pick a new dot fret and go again.',
      es: 'Elige un traste marcado — 3, 5, 7 o 9. Pulsa ese traste en las 6 cuerdas, de la más gruesa a la más fina, diciendo en voz alta el nombre de cada nota. ¿Terminaste las seis cuerdas? Elige otro traste marcado y hazlo de nuevo.' },
    'games.rr.card29': { en: 'Play the first four notes of the "Seven Nation Army" riff, then say each one the way you’d write it in TAB — string, then fret (like “A string, fret 7”). Play it once more to check yourself.',
      es: 'Toca las primeras cuatro notas del riff de "Seven Nation Army", y luego di cada una como la escribirías en TAB — cuerda, luego traste (como «cuerda La, traste 7»). Tócalo una vez más para comprobarte.' },
    'games.rr.card30': { en: 'Build a major scale up the low E string starting at fret 3 (that’s G) with the recipe W-W-H-W-W-W-H — a whole step (W) is 2 frets, a half step (H) is 1. One note per click.',
      es: 'Construye una escala mayor subiendo por la cuerda Mi grave desde el traste 3 (eso es G) con la receta T-T-S-T-T-T-S — un tono (T) son 2 trastes, un semitono (S) es 1. Una nota por clic.' },
    'games.rr.card31': { en: 'Play minor pentatonic box 1 at fret 5, up and back, one note per click. Then say the key (A minor) and its relative major — the major key that shares its notes, 3 frets up (C).',
      es: 'Toca la caja 1 de la pentatónica menor en el traste 5, subiendo y bajando, una nota por clic. Luego di la tonalidad (A menor) y su relativa mayor — la tonalidad mayor que comparte sus notas, 3 trastes más arriba (C).' },
    'games.rr.card32': { en: 'Say the chord family of C major out loud — C, Dm, Em, F, G, Am — then strum the I, IV, and V (C, F, G) once each. A chord family = the main chords built from a key’s own notes.',
      es: 'Di en voz alta la familia de acordes de C mayor — C, Dm, Em, F, G, Am — y luego rasguea el I, el IV y el V (C, F, G) una vez cada uno. Una familia de acordes = los acordes principales construidos con las notas propias de una tonalidad.' },
    'games.rr.card33': { en: 'Fret a C chord and use your thumb: alternate between the A string and the D string, one bass note per click, without stopping.',
      es: 'Pisa un acorde de C y usa el pulgar: alterna entre la cuerda La y la cuerda Re, una nota de bajo por clic, sin parar.' },
    'games.rr.card34': { en: 'Play anything you have learned, without stopping, until the timer ends. Made a mistake? Keep going anyway.',
      es: 'Toca cualquier cosa que hayas aprendido, sin parar, hasta que termine el tiempo. ¿Te equivocaste? Sigue adelante de todas formas.' },
    'games.rr.card35': { en: 'Eyes closed: play one note or one chord you know 8 times, by feel only.',
      es: 'Con los ojos cerrados: toca una nota o un acorde que ya sepas 8 veces, solo guiándote por el tacto.' },
    'games.rr.card36': { en: 'Stand up and play anything you know until the timer ends. Standing changes how the guitar sits — go slower if you need to.',
      es: 'Ponte de pie y toca lo que sepas hasta que termine el tiempo. Estar de pie cambia cómo se acomoda la guitarra — ve más despacio si lo necesitas.' },
    'games.rr.card37': { en: 'Play anything you know as SOFTLY as you can.',
      es: 'Toca lo que sepas lo MÁS SUAVE posible.' },
    'games.rr.chipCardsOfThree': { en: '{n} of 3 cards',
      es: '{n} de 3 cartas' },
    'games.rr.chipPointsToday': { en: '{n} points today',
      es: '{n} puntos hoy' },
    'games.rr.clickAtBpm': { en: 'click at {bpm} BPM',
      es: 'clic a {bpm} BPM' },
    'games.rr.desc': { en: 'Spin for a short real-guitar challenge matched to what you’ve learned so far. Score yourself honestly — you are the judge.',
      es: 'Gira para un reto corto de guitarra real, según lo que ya has aprendido. Califícate con honestidad — tú eres el juez.' },
    'games.rr.doneBanner': { en: 'Today’s set is done — {pts} points. Extra spins still count.',
      es: 'Ya terminaste las cartas de hoy — {pts} puntos. Los giros extra todavía cuentan.' },
    'games.rr.doublePoints': { en: 'Double points',
      es: 'Puntos dobles' },
    'games.rr.playUntilTimer': { en: 'Play until the timer ends — you score it yourself after.',
      es: 'Toca hasta que termine el tiempo — luego te calificas tú mismo.' },
    'games.rr.pointsToday': { en: '{n} points today',
      es: '{n} puntos hoy' },
    'games.rr.scoreAlmostLabel': { en: 'Almost',
      es: 'Casi' },
    'games.rr.scoreAlmostSub': { en: '+{n} — this card comes back later',
      es: '+{n} — esta carta vuelve más tarde' },
    'games.rr.scoreGotLabel': { en: 'Got it',
      es: 'Lo logré' },
    'games.rr.scoreNotYetLabel': { en: 'Not yet',
      es: 'Todavía no' },
    'games.rr.scoreNotYetSub': { en: '+0 — try this card another day',
      es: '+0 — prueba esta carta otro día' },
    'games.rr.scorePointsSuffix': { en: '+{n} points',
      es: '+{n} puntos' },
    'games.rr.scorePrompt': { en: 'Did you play the card? Tap the score that is true.',
      es: '¿Tocaste la carta? Toca el puntaje que sea cierto.' },
    'games.rr.secondsLabel': { en: '{n} seconds',
      es: '{n} segundos' },
    'games.rr.skipCardButton': { en: 'Skip this card ({n} left today)',
      es: 'Saltar esta carta (quedan {n} hoy)' },
    'games.rr.spinButton': { en: 'SPIN',
      es: 'GIRAR' },
    'games.rr.streakChip': { en: '{n}-day streak',
      es: 'racha de {n} días' },
    'games.rr.streakDays': { en: '{n}-day streak',
      es: 'racha de {n} días' },
    'games.rr.streakStartedToday': { en: 'streak started today',
      es: 'racha empezada hoy' },
    'games.rr.tagline': { en: 'Spin. Play the card on your actual guitar. Score yourself honestly.',
      es: 'Gira. Toca la carta en tu propia guitarra. Califícate con honestidad.' },
    'games.rr.timeUp': { en: 'Time!',
      es: '¡Se acabó el tiempo!' },
    'games.rr.title': { en: 'Riff Roulette',
      es: 'Ruleta de riffs' },
    'games.sh.advice.one': { en: 'Say the pattern out loud while you tap.',
      es: 'Di el patrón en voz alta mientras tocas.' },
    'games.sh.advice.three': { en: 'Level up: try it {n} BPM faster.',
      es: 'Sube de nivel: pruébalo {n} BPM más rápido.' },
    'games.sh.advice.two': { en: 'Play one more round at this speed.',
      es: 'Toca una ronda más a esta velocidad.' },
    'games.sh.advice.zero': { en: 'Drop {n} BPM and try again.',
      es: 'Baja {n} BPM e inténtalo de nuevo.' },
    'games.sh.againAtBpm': { en: 'Again at {bpm}',
      es: 'Otra vez a {bpm}' },
    'games.sh.barOfTotal': { en: 'bar {bar}/{total}',
      es: 'compás {bar}/{total}' },
    'games.sh.biasEarly': { en: 'You tap a little early (about {ms}ms) — wait for the click.',
      es: 'Tocas un poco temprano (unos {ms}ms) — espera al clic.' },
    'games.sh.biasLate': { en: 'You tap a little late (about {ms}ms) — move with the click.',
      es: 'Tocas un poco tarde (unos {ms}ms) — muévete con el clic.' },
    'games.sh.changePatternButton': { en: 'Change pattern',
      es: 'Cambiar patrón' },
    'games.sh.chipExtraTaps': { en: 'Extra taps {n}',
      es: 'Toques extra {n}' },
    'games.sh.chipGood': { en: 'Good {n}',
      es: 'Bien {n}' },
    'games.sh.chipMiss': { en: 'Miss {n}',
      es: 'Fallo {n}' },
    'games.sh.chipPerfect': { en: 'Perfect {n}',
      es: 'Perfecto {n}' },
    'games.sh.desc': { en: 'Tap the strums in time — down-up arrows on a scrolling lane. Your rhythm, graded.',
      es: 'Marca los rasgueos a tiempo — flechas de abajo y arriba en un carril que se desplaza. Tu ritmo, calificado.' },
    'games.sh.getReady': { en: 'get ready…',
      es: 'prepárate…' },
    'games.sh.longestStreak': { en: 'Longest streak: {n} in a row.',
      es: 'Racha más larga: {n} seguidos.' },
    'games.sh.newBest': { en: 'New best! Your old best today was {prevBest}.',
      es: '¡Nuevo récord! Tu mejor puntaje de hoy antes era {prevBest}.' },
    'games.sh.noSoundMsg': { en: 'Sound isn’t available in this browser, and this game needs the click.',
      es: 'El sonido no está disponible en este navegador, y este juego necesita el clic.' },
    'games.sh.pattern.downs.hint': { en: 'One downstrum on every beat: 1, 2, 3, 4. Count along with the click.',
      es: 'Un rasgueo hacia abajo en cada tiempo: 1, 2, 3, 4. Cuenta junto con el clic.' },
    'games.sh.pattern.downs.label': { en: 'All downstrums',
      es: 'Solo rasgueos hacia abajo' },
    'games.sh.pattern.eighths.hint': { en: 'Down on every beat, up on every "+". Your hand never stops moving.',
      es: 'Abajo en cada tiempo, arriba en cada "+". Tu mano nunca deja de moverse.' },
    'games.sh.pattern.eighths.label': { en: 'Down-up eighths',
      es: 'Corcheas abajo-arriba' },
    'games.sh.pattern.faithful.hint': { en: 'Down, down-up, up-down-up. On the dots your hand still swings — it just misses the strings.',
      es: 'Abajo, abajo-arriba, arriba-abajo-arriba. En los puntos tu mano sigue moviéndose — solo que no toca las cuerdas.' },
    'games.sh.pattern.faithful.label': { en: 'Old Faithful (D-DU-UDU)',
      es: 'El rasgueo de siempre (D-DU-UDU)' },
    'games.sh.pattern.reggae.hint': { en: 'Upstrums only, on every "+". Stay silent on the beat — the click plays it for you.',
      es: 'Solo rasgueos hacia arriba, en cada "+". Queda en silencio en el tiempo — el clic lo marca por ti.' },
    'games.sh.pattern.reggae.label': { en: 'Reggae chop',
      es: 'Picoteo reggae' },
    'games.sh.patternGroupTitle': { en: 'Pattern',
      es: 'Patrón' },
    'games.sh.startBarsButton': { en: 'Start — {bars} bars',
      es: 'Empezar — {bars} compases' },
    'games.sh.tapPadLabel': { en: 'TAP',
      es: 'TOCA' },
    'games.sh.tapPadSub': { en: 'or press the spacebar',
      es: 'o presiona la barra espaciadora' },
    'games.sh.tipArrows': { en: 'Arrows slide toward the line — tap right when each arrow reaches it. Tap the big pad, or press the spacebar. &#x2193; is a downstrum, &#x2191; is an upstrum. 4 clicks count you in.',
      es: 'Las flechas se deslizan hacia la línea — toca justo cuando cada flecha la alcance. Toca el botón grande, o presiona la barra espaciadora. &#x2193; es un rasgueo hacia abajo, &#x2191; es un rasgueo hacia arriba. 4 clics de conteo de entrada antes de empezar.' },
    'games.sh.title': { en: 'Strum Hero',
      es: 'Héroe del rasgueo' },
    'games.sh.verdict.one': { en: '{acc}% on time — keep going, the pattern is starting to land on the beat.',
      es: '{acc}% a tiempo — sigue así, el patrón está empezando a caer en el tiempo.' },
    'games.sh.verdict.three': { en: '{acc}% on time — your strumming hand keeps a steady beat.',
      es: '{acc}% a tiempo — tu mano de rasgueo mantiene un ritmo firme.' },
    'games.sh.verdict.two': { en: '{acc}% on time — you have almost got this pattern.',
      es: '{acc}% a tiempo — ya casi dominas este patrón.' },
    'games.sh.verdict.zero': { en: '{acc}% on time — this speed is too fast for now.',
      es: '{acc}% a tiempo — esta velocidad es demasiado rápida por ahora.' },
    'games.wait.advice.allFirstTry': { en: 'Play it again, or open the song’s Journey page and try it on the real guitar.',
      es: 'Tócalo de nuevo, o abre la página del Recorrido de la canción e inténtalo en la guitarra real.' },
    'games.wait.advice.allPlayed': { en: 'Run it again — first-try notes should climb each time.',
      es: 'Hazlo de nuevo — las notas al primer intento deberían subir cada vez.' },
    'games.wait.advice.partial': { en: 'Go again. The tab waits for each note.',
      es: 'Inténtalo de nuevo. El tab espera cada nota.' },
    'games.wait.modeButton': { en: 'Mode',
      es: 'Modo' },
    'games.wait.modeDescriptionHtml': { en: '<strong>Wait Mode:</strong> play the riff’s notes in order. There is no clock. The mic listens for the right note before the tab moves on to the next one. Play into your device’s mic somewhere quiet.',
      es: '<strong>Modo espera:</strong> toca las notas del riff en orden. No hay reloj. El micrófono escucha la nota correcta antes de que el tab pase a la siguiente. Toca frente al micrófono de tu dispositivo en un lugar silencioso.' },
    'games.wait.nearFarOff': { en: 'Heard {heard} — you’re after {target}. Keep hunting!',
      es: 'Escuché {heard} — buscas {target}. ¡Sigue buscando!' },
    'games.wait.nearFretDownPlural': { en: 'Heard {heard} — go {n} frets down (toward the headstock).',
      es: 'Escuché {heard} — muévete {n} trastes hacia abajo (hacia el clavijero).' },
    'games.wait.nearFretDownSingular': { en: 'Heard {heard} — go {n} fret down (toward the headstock).',
      es: 'Escuché {heard} — muévete {n} traste hacia abajo (hacia el clavijero).' },
    'games.wait.nearFretUpPlural': { en: 'Heard {heard} — go {n} frets up (toward the body).',
      es: 'Escuché {heard} — muévete {n} trastes hacia arriba (hacia el cuerpo).' },
    'games.wait.nearFretUpSingular': { en: 'Heard {heard} — go {n} fret up (toward the body).',
      es: 'Escuché {heard} — muévete {n} traste hacia arriba (hacia el cuerpo).' },
    'games.wait.noteOfTotal': { en: 'Note {n} of {total}',
      es: 'Nota {n} de {total}' },
    'games.wait.octaveHigh': { en: 'That’s the right note, but an octave high. Play it on the {where}.',
      es: 'Es la nota correcta, pero una octava más aguda. Tócala en la {where}.' },
    'games.wait.octaveLow': { en: 'That’s the right note, but an octave low. Play it on the {where}.',
      es: 'Es la nota correcta, pero una octava más grave. Tócala en la {where}.' },
    'games.wait.pausedBackground': { en: 'Paused — this tab went to the background, so the mic switched off. Start again when you’re back.',
      es: 'Pausado — esta pestaña pasó a segundo plano, así que el micrófono se apagó. Empieza de nuevo cuando regreses.' },
    'games.wait.playAgainButton': { en: 'Play it again',
      es: 'Tocarlo de nuevo' },
    'games.wait.playNoteHtml': { en: 'Play <strong>{note}</strong>',
      es: 'Toca <strong>{note}</strong>' },
    'games.wait.playWheneverReady': { en: 'Play whenever you’re ready',
      es: 'Toca cuando estés listo' },
    'games.wait.skipNoteButton': { en: 'Skip this note',
      es: 'Saltar esta nota' },
    'games.wait.string.a': { en: 'A',
      es: 'La' },
    'games.wait.string.b': { en: 'B',
      es: 'Si' },
    'games.wait.string.d': { en: 'D',
      es: 'Re' },
    'games.wait.string.g': { en: 'G',
      es: 'Sol' },
    'games.wait.string.highE': { en: 'high e',
      es: 'mi aguda' },
    'games.wait.string.lowE': { en: 'low E',
      es: 'Mi grave' },
    'games.wait.stringFret': { en: '{string} string, fret {fret}',
      es: 'cuerda {string}, traste {fret}' },
    'games.wait.stringOpen': { en: '{string} string, open',
      es: 'cuerda {string}, al aire' },
    'games.wait.verdict.allFirstTry': { en: 'Every note, first try — clean run through the riff.',
      es: 'Cada nota, al primer intento — pasada limpia por todo el riff.' },
    'games.wait.verdict.allPlayed': { en: 'You played the whole riff — {first} of {total} on the first try.',
      es: 'Tocaste todo el riff — {first} de {total} al primer intento.' },
    'games.wait.verdict.partial': { en: 'You played {played} of {total} notes.',
      es: 'Tocaste {played} de {total} notas.' },

    // ── Footer "Report a problem" — in-site form (falls back to mailto
    // when Firebase/Firestore isn't available or the student is in dev bypass) ──
    'report.subject':        { en: 'Guitar site — problem report', es: 'Sitio de guitarra — reporte de problema' },
    'issue.closeAria':       { en: 'Close report form', es: 'Cerrar formulario de reporte' },
    'issue.contextLabel':    { en: "You're working on: {loc}", es: 'Estás trabajando en: {loc}' },
    'issue.placeholder':     { en: 'Describe what happened…', es: 'Describe lo que pasó…' },
    'issue.submit':          { en: 'Send report', es: 'Enviar reporte' },
    'issue.sending':         { en: 'Sending…', es: 'Enviando…' },
    'issue.sent':            { en: 'Thanks — got it! Mr. Hoffman will take a look.',
                               es: 'Gracias — ¡recibido! El Sr. Hoffman lo va a revisar.' },
    'issue.failed':          { en: "Couldn't send that — check the internet connection and try again, or email jhoffman@seq.org directly.",
                               es: 'No se pudo enviar — revisa la conexión a internet e intenta de nuevo, o escribe directamente a jhoffman@seq.org.' },
    // Shown after 10 s with no answer. The report is queued and cannot be
    // cancelled, so the button stays off — a second press would send it twice.
    'issue.stillSending':    { en: 'Still sending — it will go through when the internet is back. Don\'t close this box or this tab.',
                               es: 'Todavía se está enviando — se enviará cuando vuelva la conexión a internet. No cierres este cuadro ni esta pestaña.' },
    'issue.emptyWarn':       { en: 'Type a quick description first.', es: 'Escribe una breve descripción primero.' },

    // ── Module-review recording widget (renderRecBody) ──
    'rec.record':            { en: 'Record', es: 'Grabar' },
    'rec.help':              { en: 'Up to {s} seconds. Browser will ask for microphone permission.',
                               es: 'Hasta {s} segundos. El navegador pedirá permiso para usar el micrófono.' },
    'rec.stop':              { en: 'Stop', es: 'Detener' },
    'rec.max':               { en: 'max {s}s', es: 'máx {s}s' },
    'rec.download':          { en: 'Download', es: 'Descargar' },
    'rec.rerecord':          { en: 'Re-record', es: 'Volver a grabar' },
    'rec.listenBack':        { en: 'Listen back as often as you like. Download to keep a copy.',
                               es: 'Escúchala cuantas veces quieras. Descárgala para guardar una copia.' },
    'rec.noSupport':         { en: 'This browser does not support audio recording. Try Chrome, Edge, or Firefox on a desktop.',
                               es: 'Este navegador no permite grabar audio. Prueba Chrome, Edge o Firefox en una computadora.' },
    'rec.micFail':           { en: 'Could not start microphone: {err}', es: 'No se pudo iniciar el micrófono: {err}' },

    /* ── Live quiz (live-quiz.js) — the whole-class game the teacher runs
       from the projector. The quiz bank's titles, prompts and choice labels
       are keys here rather than text in live-quiz.js, so they get the same
       en/es parity check as the rest of the shell; tools/checks.mjs walks
       LIVE_QUIZZES and fails the push if one of them goes missing. ── */
    'lq.navTitle':           { en: 'Live In-Class Games', es: 'Juegos de clase en vivo' },
    'lq.screenAria':         { en: 'Live In-Class Games', es: 'Juegos de clase en vivo' },
    'lq.bannerTitle':        { en: 'Live in-class game in progress', es: 'Juego de clase en vivo en curso' },
    'lq.bannerJoin':         { en: 'Join', es: 'Entrar' },
    'lq.inviteTitle':        { en: 'Live in-class game!', es: '¡Juego de clase en vivo!' },
    'lq.inviteBody':         { en: 'Your class is playing right now.', es: 'Tu clase está jugando ahora mismo.' },
    'lq.inviteJoin':         { en: 'Join the game', es: 'Entrar al juego' },
    'lq.inviteLater':        { en: 'Not now', es: 'Ahora no' },
    'lq.waiting':            { en: "You're in. Wait for the first question.", es: 'Ya estás dentro. Espera la primera pregunta.' },
    'lq.noneTitle':          { en: 'No live in-class game right now', es: 'No hay ningún juego de clase en vivo ahora' },
    'lq.noneBody':           { en: 'This page wakes up when your teacher starts a game in class.', es: 'Esta página se activa cuando tu maestro empieza un juego en clase.' },
    'lq.qLabel':             { en: 'Question {n}', es: 'Pregunta {n}' },
    'lq.qLabelOf':           { en: 'Question {n} of {total}', es: 'Pregunta {n} de {total}' },
    'lq.locked':             { en: 'Locked in', es: 'Respuesta enviada' },
    'lq.lockedChange':       { en: 'Your answer. Tap another to change it.', es: 'Tu respuesta. Toca otra para cambiarla.' },
    'lq.rightCount':         { en: '{n} of {total} correct', es: '{n} de {total} correctas' },
    'lq.stageCorrect':       { en: 'correct', es: 'correctas' },
    'lq.lockedWait':         { en: 'Waiting for the rest of the class…', es: 'Esperando al resto de la clase…' },
    'lq.correct':            { en: 'Correct!', es: '¡Correcto!' },
    // A right answer that reached Firestore after the teacher's Reveal: the
    // round was already scored, so it earns nothing (live-quiz.js).
    'lq.correctLate':        { en: "Correct — but it arrived after the reveal, so it doesn't count", es: 'Correcto — pero llegó después de la revelación, así que no cuenta' },
    'lq.wrong':              { en: 'Not this time', es: 'Esta vez no' },
    // Spot the mistake, "Skip this round" (live-spot.js): the round was revealed without an answer and scored nobody.
    'lq.spot.skipped':       { en: 'This round was skipped. No points for anyone.', es: 'Esta ronda se saltó. Nadie gana puntos.' },
    'lq.noAnswer':           { en: "You didn't answer this one", es: 'No respondiste esta' },
    'lq.answerIs':           { en: 'Answer: {answer}', es: 'Respuesta: {answer}' },
    'lq.points':             { en: '{n} points', es: '{n} puntos' },
    'lq.stageTied':          { en: '+{n} tied', es: '+{n} empatados' },
    'lq.rank':               { en: 'Place {n} of {total}', es: 'Lugar {n} de {total}' },
    'lq.student':            { en: 'Student', es: 'Estudiante' },
    'lq.finalTitle':         { en: 'Final scores', es: 'Puntajes finales' },
    /* The projected stage's own chrome. The room reads the wall together, so
       these go up in both languages through lqBilingual() like the quiz text
       itself — a student's phone saying "Pregunta 3" beside a projector
       saying "Question 3" is the thing to avoid. */
    'lq.stageIdleTitle':     { en: 'Live In-Class Games', es: 'Juegos de clase en vivo' },
    'lq.stageIdleSub':       { en: 'Nothing running. Pick a game below and press Start.',
                               es: 'Nada en marcha. Elige un juego abajo y pulsa Empezar.' },
    'lq.stageJoin':          { en: 'Open the class site and press Join',
                               es: 'Abre el sitio de la clase y pulsa Entrar' },
    'lq.stageInGame':        { en: 'in the game', es: 'en el juego' },
    'lq.stageAnswered':      { en: 'answered', es: 'han respondido' },
    'lq.stageAnswerLabel':   { en: 'Question {n} \u2014 the answer',
                               es: 'Pregunta {n} \u2014 la respuesta' },
    'lq.timeUp':             { en: 'Time!', es: '¡Tiempo!' },
    'lq.saveFailed':         { en: "That answer didn't send — tap again.", es: 'Esa respuesta no se envió: toca de nuevo.' },
    'lq.devBypass':          { en: 'Dev bypass cannot join a live in-class game — nothing saves.', es: 'El modo de prueba no puede entrar a un juego de clase en vivo: nada se guarda.' },
    'lq.title.stringId':     { en: 'Which string am I playing?', es: '¿Qué cuerda estoy tocando?' },
    'lq.prompt.stringId':    { en: 'Which string did you hear?', es: '¿Qué cuerda escuchaste?' },
    'lq.string.lowE':        { en: 'low E', es: 'cuerda Mi grave' },
    'lq.string.a':           { en: 'A', es: 'cuerda La' },
    'lq.string.d':           { en: 'D', es: 'cuerda Re' },
    'lq.string.g':           { en: 'G', es: 'cuerda Sol' },
    'lq.string.b':           { en: 'B', es: 'cuerda Si' },
    'lq.string.highE':       { en: 'high e', es: 'cuerda mi aguda' },
    // ── Fretboard tap (type:'fret' live quiz) — see live-quiz.js §1 ──
    'lq.title.fretLowE':     { en: 'Fretboard tap — low E string', es: 'Toca el traste — cuerda Mi grave' },
    'lq.title.fretLowEA':    { en: 'Fretboard tap — low E and A strings', es: 'Toca el traste — cuerdas Mi grave y La' },
    'lq.title.fretAll':      { en: 'Fretboard tap — all six strings', es: 'Toca el traste — las seis cuerdas' },
    'lq.prompt.fretTap':     { en: 'Find {note} on the {string} string', es: 'Encuentra {note} en la cuerda {string}' },
    'lq.tapHint':            { en: 'Tap the fret. Your first tap is your answer.', es: 'Toca el traste. Tu primer toque es tu respuesta.' },
    'lq.tapHintChange':      { en: 'Tap the fret. Tap another to change your answer.', es: 'Toca el traste. Toca otro para cambiar tu respuesta.' },
    'lq.pickedFret':         { en: 'Fret {n} · {string}', es: 'Traste {n} · {string}' },
    'lq.pickedOpen':         { en: 'Open · {string}', es: 'Al aire · {string}' },
    'lq.answerFret':         { en: 'The answer: fret {n} on the {string} string', es: 'La respuesta: traste {n} en la cuerda {string}' },
    'lq.answerFretAlso':     { en: 'The answer: fret {n} or fret {m} on the {string} string', es: 'La respuesta: traste {n} o traste {m} en la cuerda {string}' },
    'lq.noTapYet':           { en: 'Waiting for the question…', es: 'Esperando la pregunta…' },
    // "Find the power chord" (2026-11-10): {chord} is a chord symbol (E5, F♯5), the same in both languages; {string} is a fret.string* name.
    'lq.title.pcFind':       { en: 'Find the power chord', es: 'Encuentra el acorde de potencia' },
    'lq.prompt.pcFind':      { en: 'Tap the root of {chord} on the {string} string', es: 'Toca la raíz de {chord} en la cuerda {string}' },
    'lq.answerPc':           { en: '{chord}: the root is fret {n} on the {string} string', es: '{chord}: la raíz está en el traste {n} de la cuerda {string}' },
    'lq.answerPcAlso':       { en: '{chord}: the root is fret {n} or fret {m} on the {string} string', es: '{chord}: la raíz está en el traste {n} o en el traste {m} de la cuerda {string}' },
    // "Name the power chord" (2026-11-10): the chord box is the question, so the prompt carries NO param (a {chord} would answer it).
    'lq.title.pcName':       { en: 'Name the power chord', es: 'Nombra el acorde de potencia' },
    'lq.prompt.pcName':      { en: 'Which power chord is this?', es: '¿Qué acorde de potencia es este?' },
    // "Saw chase" (2026-11-25, live-saw.js): the caption under the chase on the projector's Reveal.
    'lq.saw.caption':        { en: '{n}% of the class · goal {g}%', es: '{n}% de la clase · meta {g}%' },
    // "Higher or lower?" (2026-11-24, live-hilo.js): the room hears two piano notes; each student taps Higher or Lower for the second one.
    'lq.title.hilo':         { en: 'Higher or lower?', es: '¿Más agudo o más grave?' },
    'lq.prompt.hilo':        { en: 'Is the second note higher or lower than the first?', es: '¿La segunda nota es más aguda o más grave que la primera?' },
    'lq.hilo.higher':        { en: 'Higher', es: 'Más aguda' },
    'lq.hilo.lower':         { en: 'Lower', es: 'Más grave' },
    // "Which strum is it?" (2026-12-03, live-strum.js): the room hears one strum pattern; each student taps which of four it was.
    // The four letters label the four drawn patterns; the down / up lines are each pattern's name for a screen reader.
    'lq.title.strum':        { en: 'Which strum is it?', es: '¿Qué rasgueo es?' },
    'lq.prompt.strum':       { en: 'Which strum did you hear?', es: '¿Qué rasgueo escuchaste?' },
    'lq.strum.a':            { en: 'A', es: 'A' },
    'lq.strum.b':            { en: 'B', es: 'B' },
    'lq.strum.c':            { en: 'C', es: 'C' },
    'lq.strum.d':            { en: 'D', es: 'D' },
    'lq.strum.down':         { en: 'down on {n}', es: 'abajo en el {n}' },
    'lq.strum.downAnd':      { en: 'down on the and of {n}', es: 'abajo en el «y» del {n}' },
    'lq.strum.up':           { en: 'up on {n}', es: 'arriba en el {n}' },
    'lq.strum.upAnd':        { en: 'up on the and of {n}', es: 'arriba en el «y» del {n}' },
    // "Spot the mistake" (2026-12-03, live-spot.js): the room hears a line with one note or chord wrong; each student taps where on the tab.
    'lq.title.spot':         { en: 'Spot the mistake', es: 'Encuentra el error' },
    'lq.prompt.spot':        { en: 'Tap the note that sounded wrong.', es: 'Toca la nota que sonó mal.' },
    'lq.prompt.spotChords':  { en: 'Tap the chord that sounded wrong.', es: 'Toca el acorde que sonó mal.' },
    'lq.spot.answerNote':    { en: 'Note {n}: it played fret {wrong}, the tab says {right}.', es: 'Nota {n}: sonó el traste {wrong}, la tablatura dice {right}.' },
    'lq.spot.answerChord':   { en: 'Chord {n}: it played {wrong}, the page says {right}.', es: 'Acorde {n}: sonó {wrong}, la página dice {right}.' },
    // "Hear the Chord Change" (2026-11-20, live-changes.js): the room hears the song; each Chromebook times its own presses.
    'lq.title.changes':      { en: 'Hear the chord change', es: 'Escucha el cambio de acorde' },
    'lq.prompt.changes':     { en: 'Press the space bar every time the chord changes.', es: 'Presiona la barra espaciadora cada vez que cambie el acorde.' },
    'lq.cc.tap':             { en: 'Change!', es: '¡Cambio!' },
    'lq.cc.presses':         { en: 'Presses: {n}', es: 'Pulsaciones: {n}' },
    'lq.cc.ready':           { en: 'Get ready. The song is starting.', es: 'Prepárate. La canción va a empezar.' },
    'lq.cc.rule':            { en: 'A press counts up to half a second after the change. Extra presses take points away.', es: 'Una pulsación cuenta hasta medio segundo después del cambio. Las pulsaciones de más quitan puntos.' },
    'lq.cc.caught':          { en: 'You caught {caught} of {total} chord changes', es: 'Atrapaste {caught} de {total} cambios de acorde' },
    'lq.cc.extra':           { en: 'Extra presses: {n}', es: 'Pulsaciones de más: {n}' },
    'lq.cc.notSent':         { en: "Your presses didn't send yet. Trying again…", es: 'Tus pulsaciones aún no se enviaron. Intentando de nuevo…' },
    'lq.cc.stageRound':      { en: 'Question {n} — results', es: 'Pregunta {n}: resultados' },
    'lq.cc.stageCaught':     { en: 'of the {n} chord changes caught', es: 'de los {n} cambios de acorde atrapados' },
    // Fretboard Animation, first called Finger View (2026-12-12, fingerview-ui.js): opened by a practice card's "Fretboard Animation" button (2026-12-13) or ?fv=<card id>.
    'fv.title':              { en: 'Fretboard Animator', es: 'Animador del diapasón' },   // Finger View, then Fretboard Animation (2026-12-12), then Fretboard Animator (Jonathan, 2026-12-17)
    'fv.directions.riff':    { en: 'Watch where the finger goes, then play along with the song.', es: 'Mira dónde va el dedo y luego toca con la canción.' },
    'fv.stageName':          { en: 'Guitar neck and TAB', es: 'Mástil de la guitarra y TAB' },
    'fv.legend.open':        { en: 'A gold ring at the nut is a string you play open.', es: 'Un anillo dorado en la cejuela es una cuerda que tocas al aire.' },   // the angled neck (2026-12-14): an open string is a ring at the nut
    'fv.legend.ring':        { en: 'The dark dot shows the next note.', es: 'El punto oscuro muestra la nota siguiente.' },
    'fv.prevNote':           { en: 'Back one note', es: 'Nota anterior' },
    'fv.nextNote':           { en: 'Next note', es: 'Nota siguiente' },
    'fv.cantOpen':           { en: "Fretboard Animator can't open this song.", es: 'El animador del diapasón no puede abrir esta canción.' },
    'fv.cantLoad':           { en: "Fretboard Animator didn't load. Check the internet connection and try again.", es: 'El animador del diapasón no se cargó. Revisa la conexión a internet e inténtalo de nuevo.' },   // fingerview-site-adapter.js: its files failed (offline)
    'fv.directions.chords':  { en: 'Watch where the fingers go for each chord, then play along with the song.', es: 'Mira dónde van los dedos en cada acorde y luego toca con la canción.' },
    'fv.next':               { en: 'Next: {chord}', es: 'Sigue: {chord}' },
    'fv.legend.fingers':     { en: 'The number in a dot is the finger to use.', es: 'El número en un punto es el dedo que usas.' },
    'fv.legend.x':           { en: "X is a string you don't play.", es: 'X es una cuerda que no tocas.' },
    'fv.legend.rings':       { en: 'The dark dots show the next chord.', es: 'Los puntos oscuros muestran el acorde siguiente.' },
    /* At a chord change, under the chord's name on the stage (only where the site knows both chords' fingers). */
    'fv.stay.one':           { en: 'Finger {n} stays down.', es: 'El dedo {n} se queda en su lugar.' },
    'fv.stay.many':          { en: 'Fingers {list} and {last} stay down.', es: 'Los dedos {list} y {last} se quedan en su lugar.' },
    'fv.stay.none':          { en: 'Every finger moves.', es: 'Todos los dedos se mueven.' },
    'fv.prevChord':          { en: 'Back one chord', es: 'Acorde anterior' },
    'fv.nextChord':          { en: 'Next chord', es: 'Acorde siguiente' },
    'fv.song':               { en: 'Song', es: 'Canción' },
    'fv.part':               { en: 'Section', es: 'Sección' },   // the song's sections; "Part" is the guitar part (ca-90's Part switch, 2026-12-13)
    'fv.partWhole':          { en: 'Whole song', es: 'Canción completa' },
    /* Save video (fingerview-video.js, Part 3): the teacher's account only. */
    /* Open Chord Practice (once "What's Next?", then "Open Chord Switch"), the animator's game (fingerview-game.js). */
    'fvg.title':             { en: 'Open Chord Practice', es: 'Práctica de acordes abiertos' },
    'fvg.directions':        { en: 'Press Play. The song stops before each chord change. Pick the chord that comes next (or press 1, 2 or 3).', es: 'Presiona Reproducir. La canción se detiene antes de cada cambio de acorde. Elige el acorde que sigue (o presiona 1, 2 o 3).' },
    'fvg.ask':               { en: 'What chord comes next?', es: '¿Qué acorde sigue?' },
    'fvg.right':             { en: 'Right.', es: 'Correcto.' },
    'fvg.wrong':             { en: 'It is {chord}.', es: 'Es {chord}.' },
    'fvg.score':             { en: '{right} of {asked} right', es: '{right} de {asked} correctos' },
    'fvg.done':              { en: 'You named {right} of {asked} chord changes.', es: 'Nombraste {right} de {asked} cambios de acorde.' },
    'fvg.learned':           { en: 'You know every chord change in this song.', es: 'Conoces cada cambio de acorde de esta canción.' },
    'fvg.learnedPart':       { en: 'You know every chord change in this part.', es: 'Conoces cada cambio de acorde de esta parte.' },
    'fvg.over':              { en: 'The song is over.', es: 'La canción terminó.' },
    'fvg.faster':            { en: 'Play again faster', es: 'Jugar otra vez más rápido' },
    'fvg.top':               { en: 'That was the full speed.', es: 'Eso fue a la velocidad normal.' },
    'fvg.again':             { en: 'Play again', es: 'Jugar otra vez' },
    /* The two-chord drill, the game's second mode (fingerview-game.js). */
    'fvd.title':             { en: 'Chord switching', es: 'Cambios de acordes' },
    'fvd.chords':            { en: 'Chords', es: 'Acordes' },
    'fvd.pickTwo':           { en: 'Pick two', es: 'Elige dos' },
    'fvd.random':            { en: 'Random: {chords}', es: 'Al azar: {chords}' },
    'fvd.directionsRandom':  { en: 'Press Start and play along. One bar counts in, then each bar the game picks a chord. Every {bars} bars the click gets {step} BPM faster, up to {top} BPM.', es: 'Presiona Empezar y toca. Un compás de cuenta, y luego en cada compás el juego elige un acorde. Cada {bars} compases el clic va {step} BPM más rápido, hasta {top} BPM.' },
    'fvd.first':             { en: 'From', es: 'De' },
    'fvd.second':            { en: 'To', es: 'A' },
    'fvd.startAt':           { en: 'Start at', es: 'Empezar a' },
    'fvd.bpm':               { en: '{bpm} BPM', es: '{bpm} BPM' },
    'fvd.directions':        { en: 'Press Start and play along. One bar counts in, then each chord gets one bar. Every {bars} bars the click gets {step} BPM faster, up to {top} BPM.', es: 'Presiona Empezar y toca. Un compás de cuenta, y luego cada acorde dura un compás. Cada {bars} compases el clic va {step} BPM más rápido, hasta {top} BPM.' },
    'fvd.showNeck':          { en: 'Show the fretboard', es: 'Mostrar el diapasón' },
    'fvd.check':             { en: 'Check it with the mic', es: 'Compruébalo con el micrófono' },   // opens Change Up on the same chords (fvDrillCheck)
    'fvd.start':             { en: 'Start', es: 'Empezar' },
    'fvd.countIn':           { en: 'Get ready...', es: 'Prepárate...' },
    'fvd.round':             { en: 'Round {n} of {of}: {bpm} BPM', es: 'Ronda {n} de {of}: {bpm} BPM' },
    'fvd.done':              { en: 'You played every round, up to {bpm} BPM.', es: 'Tocaste todas las rondas, hasta {bpm} BPM.' },
    'fv.video.save':         { en: 'Save video', es: 'Guardar video' },
    'fv.video.about':        { en: 'The song plays once while the video is made: about {time}. Keep this tab in front.', es: 'La canción suena una vez mientras se hace el video: unos {time}. Deja esta pestaña al frente.' },
    'fv.video.saving':       { en: 'Saving the video… {now} of {total}', es: 'Guardando el video… {now} de {total}' },
    'fv.video.stop':         { en: 'Stop and discard', es: 'Detener y descartar' },
    'fv.video.ready':        { en: 'The video is ready.', es: 'El video está listo.' },
    'fv.video.download':     { en: 'Download', es: 'Descargar' },
    'fv.video.hidden':       { en: 'The video stopped because this tab was not in front. Press Save video to start again.', es: 'El video se detuvo porque esta pestaña no estaba al frente. Presiona Guardar video para empezar de nuevo.' },
    'fv.video.stopped':      { en: 'The video stopped before the end, so it was not kept. Press Save video to start again.', es: 'El video se detuvo antes del final, así que no se guardó. Presiona Guardar video para empezar de nuevo.' },
    'fv.video.unsupported':  { en: 'This browser cannot save a video.', es: 'Este navegador no puede guardar un video.' },
    'fv.video.privateNote':  { en: "This video will hold the song's recording. On the site, students hear it only after signing in.", es: 'Este video llevará la grabación de la canción. En el sitio, los estudiantes la oyen solo después de iniciar sesión.' }
  };

  let lang = 'en';
  try { lang = localStorage.getItem('gc-lang') === 'es' ? 'es' : 'en'; } catch(e){}

  function t(key, params){
    const entry = I18N[key];
    let str = entry ? (entry[lang] || entry.en) : key;
    if(params){
      Object.keys(params).forEach(k=>{
        // split/join, not .replace() — a replacement string containing
        // $&, $', $` or $1 would otherwise be treated as a special pattern
        // (e.g. a student's raw search query echoed back through t()).
        str = str.split('{'+k+'}').join(String(params[k]));
      });
    }
    return str;
  }

  /* Same lookup as t(), but for an EXPLICIT language rather than the one the
     reader picked. Used by the live quiz's projected stage, which shows the
     question in English and Spanish at the same time because the whole room
     reads it off the wall together (each student's own device still renders
     in their own language through t()). Takes an optional third `params`
     argument — the fret prompt is the first parameterised string on the
     stage — with the same split/join loop as t() (not .replace(), see there
     for why). */
  function tIn(key, l, params){
    const entry = I18N[key];
    if(!entry) return key;
    let str = (l === 'es' ? entry.es : entry.en) || entry.en;
    if(params){
      Object.keys(params).forEach(k=>{
        str = str.split('{'+k+'}').join(String(params[k]));
      });
    }
    return str;
  }

  // "Set 1" / "Set 2" … are literal strings baked into each module-N.js
  // data file (curriculum content), not chrome — parsed + re-rendered
  // here instead of hand-editing 35 set definitions across 12 files.
  // Anything that doesn't match the pattern (e.g. a custom label) passes
  // through unchanged.
  function tSetLabel(label){
    const m = /^Set (\d+)$/.exec(label || '');
    return m ? t('nav.setN', {n: m[1]}) : label;
  }

  function markTranslated(el){
    el.setAttribute('translate','no');
    el.classList.add('notranslate');
  }

  // data-i18n-params carries a JSON-stringified object written by app.js at
  // render time — a single malformed/truncated attribute (e.g. a value with
  // an unescaped quote) used to throw and abort applyI18n() partway through
  // the whole document, leaving everything after it untranslated. Parse
  // failures are now caught per-element so only that one element is skipped.
  function parseI18nParams(el){
    const params = el.getAttribute('data-i18n-params');
    if(!params) return null;
    try { return JSON.parse(params); }
    catch(e){ return null; }
  }

  function applyI18n(root){
    root = root || document;
    root.querySelectorAll('[data-i18n]').forEach(el=>{
      el.textContent = t(el.getAttribute('data-i18n'), parseI18nParams(el));
      markTranslated(el);
    });
    root.querySelectorAll('[data-i18n-html]').forEach(el=>{
      el.innerHTML = t(el.getAttribute('data-i18n-html'), parseI18nParams(el));
      markTranslated(el);
    });
    root.querySelectorAll('[data-i18n-attr]').forEach(el=>{
      el.getAttribute('data-i18n-attr').split(';').forEach(pair=>{
        const parts = pair.split(':');
        const attr = parts[0] && parts[0].trim();
        const key  = parts[1] && parts[1].trim();
        if(attr && key) el.setAttribute(attr, t(key));
      });
      markTranslated(el);
    });
    // Holds a raw curriculum label like "Set 3" (module-N.js data, not chrome)
    // — re-derived through tSetLabel() rather than a plain key lookup.
    root.querySelectorAll('[data-i18n-setlabel]').forEach(el=>{
      el.textContent = tSetLabel(el.getAttribute('data-i18n-setlabel'));
      markTranslated(el);
    });
  }

  function setLang(l){
    lang = (l === 'es') ? 'es' : 'en';
    try{ localStorage.setItem('gc-lang', lang); }catch(e){}
    document.documentElement.lang = lang;
    applyI18n(document);
    window.dispatchEvent(new CustomEvent('gc-langchange', { detail: { lang } }));
  }

  function getLang(){ return lang; }

  window.t = t;
  window.tIn = tIn;
  window.tSetLabel = tSetLabel;
  window.setLang = setLang;
  window.getLang = getLang;
  window.applyI18n = applyI18n;

  // Script is `defer`d, so the DOM is already parsed — apply immediately,
  // whether the persisted language is 'en' (no-op-ish) or 'es' (a returning
  // student who chose Spanish shouldn't see a flash of English first).
  // documentElement.lang used to only get set inside the setLang() toggle
  // handler, so a Spanish-preferring returning visitor kept lang="en" (or
  // whatever the static HTML shipped with) until they touched the toggle.
  document.documentElement.lang = lang;
  applyI18n(document);
})();
