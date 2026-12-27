import type { Piece } from '../lib/chess';

export const site = {
  name: 'José María Luyo Campos',
  title: 'Desarrollador Full Stack',
  description:
    'Portafolio de José María Luyo Campos, ingeniero de Computación y Sistemas y desarrollador full stack. Proyectos, experiencia y contacto, contados a través de la Partida de la Ópera de Morphy.',
  email: 'josemarialuyocampos@gmail.com',
  socials: [
    { name: 'GitHub', url: 'https://github.com/jmlc643' },
    { name: 'LinkedIn', url: 'https://www.linkedin.com/in/josé-maría-luyo-campos-57b25718a' },
  ],
  about: [
    'Soy ingeniero de Computación y Sistemas por la Universidad Privada Antenor Orrego (2021–2025), con inglés avanzado. Soy proactivo y responsable, y siempre estoy listo para asumir retos y superarme cada día.',
    'He liderado el área de sistemas de una empresa, a cargo de 7 practicantes, en la migración de su plataforma a Go (Gin) y React con bases para microservicios. Con proyectos propios y universitarios en Java, Laravel, Go, React y Angular, me muevo de punta a punta del producto.',
    'Estoy en Trujillo, Perú, con disponibilidad para viajar. Busco vacantes full stack y proyectos freelance.',
  ],
  skills: [
    { piece: 'rook', square: 'a1', area: 'Backend', items: 'Spring Boot, Laravel, Django, FastAPI, Reflex, Node.js, Gin', note: 'La torre protege la estructura: servicios sólidos y escalables.' },
    { piece: 'bishop', square: 'f1', area: 'Frontend', items: 'React, Angular, Jetpack Compose', note: 'El alfil corta en diagonal: interfaces claras y rápidas.' },
    { piece: 'knight', square: 'g1', area: 'Lenguajes', items: 'TypeScript, Java, JavaScript, Python, PHP, Kotlin, Go, HTML 5, CSS 3', note: 'El caballo salta de un terreno a otro: versátil entre lenguajes.' },
    { piece: 'queen', square: 'd1', area: 'Datos y APIs', items: 'REST, GraphQL, WebSockets · MySQL, PostgreSQL, MongoDB, Firebase, SQL Server, Redis', note: 'La dama lo une todo: datos y servicios conectados.' },
  ] satisfies { piece: Piece; square: string; area: string; items: string; note: string }[],
  photo: '/img/profile.webp',
  cvUrl: '/img/cv-jose-maria-luyo.pdf' as string | undefined,
  ogImage: '/og.png',
  web3formsKey: (import.meta.env.PUBLIC_WEB3FORMS_KEY as string | undefined) || undefined,
  formAction: undefined as string | undefined,
  game: 'Morphy contra el duque de Brunswick y el conde Isouard, París, 1858.',
};
