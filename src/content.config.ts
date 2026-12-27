import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const square = z.string().regex(/^[a-h][1-8]$/, 'Usa una casilla como "b1" o "d8"');
const month = z.string().regex(/^\d{4}-\d{2}$/, 'Usa el formato AAAA-MM, p. ej. 2024-03');

export const experience = defineCollection({
  loader: glob({ pattern: '**/*.yaml', base: './src/content/experience' }),
  schema: z.object({
    role: z.string(),
    company: z.string(),
    start: month,
    end: month.optional(),
    achievements: z.array(z.string()).min(1),
    technologies: z.array(z.string()).default([]),
    square: square.default('b1'),
    order: z.number().default(0),
  }),
});

export const projects = defineCollection({
  loader: glob({ pattern: '**/*.yaml', base: './src/content/projects' }),
  schema: z.object({
    title: z.string(),
    type: z.enum(['work', 'personal']),
    client: z.string().optional(),
    year: z.number().int(),
    status: z.enum(['production', 'development', 'completed', 'archived']),
    problem: z.string().optional(),
    contribution: z.string(),
    result: z.string().optional(),
    learning: z.string().optional(),
    technologies: z.array(z.string()).min(1),
    demo: z.url().optional(),
    repositories: z.array(z.object({ label: z.string(), url: z.url() })).default([]),
    image: z.string().optional(),
    imageAlt: z.string().optional(),
    orientation: z.enum(['landscape', 'portrait']).default('landscape'),
    noScreenshot: z.boolean().default(false),
    coverTitle: z.string().optional(),
    coverNote: z.string().optional(),
    architectureNodes: z.array(z.string()).default([]),
    square: square.default('g1'),
    order: z.number().default(0),
  }),
});

export const collections = { experience, projects };