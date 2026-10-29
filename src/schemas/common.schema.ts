import { z } from '@hono/zod-openapi'

export const ErrorResponseSchema = z.object({
  success: z.literal(false).openapi({ example: false }),
  error: z.string().openapi({ example: 'An error occurred processing the request' }),
  code: z.string().optional().openapi({ example: 'INVALID_CREDENTIALS' }),
}).openapi('ErrorResponse')

export const SuccessResponseSchema = z.object({
  success: z.literal(true).openapi({ example: true }),
  message: z.string().openapi({ example: 'Operation completed successfully' }),
}).openapi('SuccessResponse')
