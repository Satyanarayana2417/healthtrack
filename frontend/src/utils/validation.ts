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
