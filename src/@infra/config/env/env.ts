import { z } from 'zod'

export const envSchema = z.object({
  NODE_ENV: z.enum(['dev', 'test', 'production']).default('dev'),
  JWT_SECRET: z.string().min(1),
  JWT_EXPIRES_IN: z.string().default('7d'),
  DATABASE_URL: z.url().optional().or(z.literal('')),
  PORT: z.preprocess(val => {
    if (val) return Number(val)
    if (process.env.PORT) return Number(process.env.PORT)
    return 10000
  }, z.number().positive()),
  STORAGE_DRIVER: z.enum(['supabase', 'local']).default('supabase'),
  SUPABASE_URL: z.url(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
  SUPABASE_BUCKET: z.string().default('uploads'),
  // Endereço do front, usado no link de recuperação de senha.
  FRONTEND_URL: z.url().default('http://localhost:3000'),
  // E-mail (SMTP). Sem SMTP_HOST, os e-mails só aparecem no console.
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().positive().default(587),
  SMTP_SECURE: z
    .enum(['true', 'false'])
    .default('false')
    .transform(value => value === 'true'),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  SMTP_FROM: z.string().default('Deck <no-reply@deck.local>'),
})

export type Env = z.infer<typeof envSchema>
