# Portafolio Full Stack · Partida de la Ópera (José María Luyo Campos)

Portafolio estático construido con **Astro 7**, **TypeScript estricto**, **CSS nativo** y **Three.js 0.188**. Al hacer scroll se reproduce en 3D (y de forma reversible) la *Partida de la Ópera* de Paul Morphy (París, 1858).

## Desarrollo local

```bash
npm install
npm run dev      # http://localhost:4321/portafolio-jmlc
npm run build    # genera ./dist estático
npm run preview  # previsualiza el build de producción
```

## Cómo personalizar datos e imágenes

- **Datos generales y biografía:** `src/data/site.ts`
- **Foto de perfil:** `public/img/profile.webp` (recomendado `800×1000`, WebP)
- **Capturas de proyectos:** guarda la imagen en `public/img/projects/<proyecto>.webp` (`1200×750`, 16:10) y descomenta `image:` e `imageAlt:` en su archivo YAML dentro de `src/content/projects/*.yaml`. Mientras no exista `image`, se muestra automáticamente el recuadro de plantilla.
- **Experiencia laboral:** agrega, edita o elimina archivos `.yaml` en `src/content/experience/`.
- **Proyectos:** agrega, edita o elimina archivos `.yaml` en `src/content/projects/`.

## Activar el formulario de contacto (Web3Forms)

1. Obtén una clave pública gratuita en [web3forms.com](https://web3forms.com) con tu correo.
2. En local, crea un archivo `.env` copiando `.env.example` y pega `PUBLIC_WEB3FORMS_KEY=tu_clave`.
3. En GitHub, ve a **Settings → Secrets and variables → Actions → New repository secret** con el nombre `PUBLIC_WEB3FORMS_KEY`. Mientras no esté configurada, el formulario permanece honestamente desactivado sin simular envíos.

## Despliegue en GitHub Pages

El workflow `.github/workflows/deploy.yml` despliega automáticamente cada `push` a `main`:
1. En tu repositorio de GitHub (`jmlc643/portafolio-jmlc`), abre **Settings → Pages**.
2. En **Build and deployment → Source**, elige **GitHub Actions**.
3. Si renombras el repositorio o usas `jmlc643.github.io`, actualiza `site` y `base` en `astro.config.mjs`.

## Licencia de recursos 3D

- `public/models/chess-pieces.glb`: geometría extraída de *Chess Set (`chess_set`)* por **Riley Queen** en [Poly Haven](https://polyhaven.com/a/chess_set), bajo licencia **CC0 1.0 Universal (Dominio Público)**. Ver `public/models/LICENSE.md`.
