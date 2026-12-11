import { z } from 'zod'

/** Same rules as the backend, so most mistakes are caught before a request is sent. */
export const PATIENT_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]{0,49}$/
export const DESCRIPTION_MAX = 500

export const patientIdSchema = z
  .string()
  .trim()
  .min(1, 'Enter a patient ID.')
  .regex(PATIENT_ID_PATTERN, "Use 1–50 letters, digits, '-' or '_' (for example P001).")
  .transform((value) => value.toUpperCase())

export const symptomFormSchema = z.object({
  patient_id: patientIdSchema,
  symptom_description: z
    .string()
    .trim()
    .min(1, 'Describe your symptom.')
    .max(DESCRIPTION_MAX, `Keep it under ${DESCRIPTION_MAX} characters.`),
  severity: z
    .number({ error: 'Choose a severity from 1 to 10.' })
    .int('Choose a severity from 1 to 10.')
    .min(1, 'Choose a severity from 1 to 10.')
    .max(10, 'Choose a severity from 1 to 10.'),
})

export type SymptomFormInput = z.input<typeof symptomFormSchema>
export type SymptomFormValues = z.output<typeof symptomFormSchema>

/** Account rules, matching the backend's sign-up validation. */
export const USERNAME_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{2,29}$/

export const loginSchema = z.object({
  username: z.string().trim().min(1, 'Enter your username.'),
  password: z.string().min(1, 'Enter your password.'),
})

export const fullNameSchema = z
  .string()
  .trim()
  .min(2, 'Enter your full name.')
  .max(100, 'Keep your name under 100 characters.')
  .refine((v) => !v.includes('@'), 'Enter your name, not an email address.')
  .refine(
    (v) => v.includes('@') || /^[\p{L}\p{M} .'-]+$/u.test(v),
    "Use letters for your name; spaces, '.', '-' and ' are allowed between names.",
  )

export const usernameSchema = z
  .string()
  .trim()
  .regex(USERNAME_PATTERN, "Use 3–30 letters, digits, '.', '_' or '-', starting with a letter or digit.")

export const newPasswordSchema = z
  .string()
  .min(8, 'Use at least 8 characters.')
  .max(128, 'Use at most 128 characters.')
  .regex(/[A-Za-z]/, 'Include at least one letter.')
  .regex(/\d/, 'Include at least one digit.')

export const patientLoginSchema = z.object({ username: usernameSchema, password: newPasswordSchema })

export const registerSchema = z.object({
  full_name: fullNameSchema,
  username: usernameSchema,
  password: newPasswordSchema,
})

export type LoginValues = z.infer<typeof loginSchema>
export type RegisterValues = z.infer<typeof registerSchema>
