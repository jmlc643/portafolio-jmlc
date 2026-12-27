# ♞ Portafolio Full Stack · Partida de la Ópera — José María Luyo Campos

> *"Cada línea de código es una jugada."*

Portafolio interactivo de **José María Luyo Campos** (Ingeniero de Computación y Sistemas · Desarrollador Full Stack), donde la arquitectura de software y el ajedrez se unen en una experiencia web 3D de alto rendimiento.

🔗 **Demo en vivo:** [https://jmlc643.github.io/portafolio-jmlc/](https://jmlc643.github.io/portafolio-jmlc/)

---

## Concepto y experiencia UX/UI

En lugar de usar un fondo 3D decorativo desconectado del contenido, el **scroll reproduce jugada a jugada —y de forma 100 % reversible— las 33 jugadas de la histórica *Partida de la Ópera* de Paul Morphy (París, 1858)**:

- **Inicio (`1. e4`):** apertura de blancas, presentación profesional, acceso rápido a proyectos, contacto y descarga directa de CV.
- **Sobre mí (*Apertura*):** perfil profesional e inventario técnico donde cada área se asocia al rol estratégico de una pieza (Torre · Backend, Alfil · Frontend, Caballo · Lenguajes, Dama · Datos y APIs).
- **Experiencia laboral (*Medio juego*):** línea de tiempo interactiva; al enfocar cada etapa profesional se despliegan sus logros y un reflector dorado ilumina su pieza en el tablero 3D.
- **Proyectos (*La combinación*):** 13 proyectos reales divididos en **Laborales** (plataformas en producción de tiempo real como *Bullbet* y *CCA Corps*) y **Personales / Académicos** (incluyendo *Open Reper*, tesis de Deep Learning aplicado a aperturas de ajedrez, microservicios, apps móviles y sistemas empresariales).
- **Contacto (`17. Td8# · Jaque mate`):** cierre de la combinación con caída del rey negro en `e8`, copia rápida de correo, descarga de CV y formulario real integrado con Web3Forms.

### Detalles interactivos destacados
- **Cámara cinematográfica:** acercamientos automáticos suaves en las jugadas tácticas clave (`10. Cxb5!`, `12. 0-0-0`, `13. Txd7!`, `16. Db8+!!` y `17. Td8#`).
- **Bandejas físicas de capturas:** las piezas capturadas y los sacrificios de Morphy vuelan en arco hacia rieles laterales de obsidiana y latón, regresando al tablero si el usuario sube con el scroll.
- **HUD de transmisión y modo "Ver solo tablero":** planilla en vivo con notación algebraica, comentarios tácticos, conteo de material, mini-tablero 2D en tiempo real, controles `◀ / ▶` paso a paso y un botón flotante para ocultar las tarjetas y orbitar libremente el tablero 3D con el dedo o el mouse.

---

## Ingeniería, stack y rendimiento

Construido sin frameworks de UI pesados en el cliente para lograr carga instantánea incluso en móviles de gama media:

- **Stack:** Astro 7 · TypeScript estricto · Three.js 0.188 · CSS nativo con variables y *CSS Nesting* · Content Collections tipadas con Zod (YAML).
- **Carga diferida real (First Paint sin bloqueo):** el CSS crítico va incrustado en el HTML y el bundle inicial de interfaz pesa **~5.9 KB**. Three.js y el modelo `.glb` (**364 KB**) se cargan en segundo plano mediante `requestIdleCallback` cediendo el hilo principal entre subtareas (`Total Blocking Time ≈ 0 ms`).
- **Renderizado PBR moderno (Three.js r188):** gestión de color `SRGBColorSpace`, mapeo tonal `ACESFilmicToneMapping`, iluminación física calibrada, reflejos de estudio con `PMREMGenerator` + `RoomEnvironment` y materiales `MeshPhysicalMaterial` con barniz `clearcoat` para marfil, obsidiana y latón cepillado.
- **Eficiencia energética y GPU adaptativa:** el bucle `requestAnimationFrame` entra en reposo automático (`0 %` de uso de GPU cuando la escena está quieta) y ajusta resolución de sombras y `pixelRatio` según el viewport móvil/escritorio.
- **Accesibilidad y resiliencia:** navegación completa por teclado (patrón ARIA Tabs, acordeones y foco visible), contraste AAA, soporte nativo para `prefers-reduced-motion: reduce` y diseño editorial centrado de respaldo si el navegador no soporta WebGL.

---

## Estructura del proyecto

```text
src/
├── components/          # Componentes Astro por sección (Hero, About, Experience, Projects, Contact, Header, Hud)
├── content/
│   ├── experience/      # Historial laboral tipado en YAML
│   └── projects/        # Proyectos laborales y personales tipados en YAML
├── data/site.ts         # Metadatos globales, biografía, redes y enlaces
├── lib/chess.ts         # Utilidades de piezas, fechas y estados de partida
├── pages/index.astro    # Punto de entrada estático y carga diferida del motor 3D
├── scripts/
│   ├── ui.ts            # Interacciones ligeras de UI, accesibilidad y envío Web3Forms
│   └── chess/           # Motor 3D modular: game.ts, pieces.ts, scene.ts, scroll.ts, index.ts
└── styles/              # Tokens globales y hojas CSS modulares por componente
```

## Ejecución local y mantenimiento

```bash
npm install
npm run dev      # http://localhost:4321/portafolio-jmlc
npm run build    # Genera la salida estática en ./dist
npm run preview  # Previsualiza el build de producción
```

- **Agregar o editar contenido:** basta con crear o modificar un archivo `.yaml` en `src/content/projects/` o `src/content/experience/` (validado en tiempo de compilación por `src/content.config.ts`). Soporta capturas horizontales (`16:10`), capturas móviles verticales (`orientation: portrait`) y portadas de arquitectura técnica (`noScreenshot: true`).
- **Formulario de contacto:** copia `.env.example` a `.env` y define `PUBLIC_WEB3FORMS_KEY` (y en GitHub Actions Secrets para producción).
- **Despliegue continuo:** automatizado en GitHub Pages mediante `.github/workflows/deploy.yml` (Node.js 22).

## Créditos y licencias

- Código fuente del portafolio: © José María Luyo Campos.
- Geometría 3D de piezas Staunton (`public/models/chess-pieces.glb`): optimizada a partir de *Chess Set (`chess_set`)* por **Riley Queen** en [Poly Haven](https://polyhaven.com/a/chess_set), bajo licencia **CC0 1.0 Universal (Dominio Público)** — ver `public/models/LICENSE.md`.
- Tipografías autoalojadas vía Fontsource: *Bodoni Moda*, *Manrope* e *IBM Plex Mono* (SIL Open Font License 1.1).
