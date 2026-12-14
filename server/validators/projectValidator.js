import { z } from 'zod';

const optionalHttpUrl = z
  .string()
  .trim()
  .refine(
    (val) => val === '' || /^https?:\/\/.+/i.test(val),
    'Repository URL must start with http:// or https://'
  )
  .optional();

export const projectCreateSchema = z
  .object({
    name: z.string().trim().min(1, 'Project name is required.').max(120),
    description: z.string().trim().max(1000).optional(),
    techStack: z.array(z.string().trim().min(1).max(50)).max(20).optional(),
    repositoryUrl: optionalHttpUrl,
  })
  .strict();

export const projectUpdateSchema = projectCreateSchema.partial().strict();
