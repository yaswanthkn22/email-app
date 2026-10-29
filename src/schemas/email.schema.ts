import { z } from '@hono/zod-openapi'

export const SendEmailRequestSchema = z.object({
  from: z.string().min(3).openapi({ example: 'TargetQA Alerts <alerts@targetqa.com>' }),
  to: z.array(z.string().email()).min(1).max(50).openapi({ example: ['customer@example.com'] }),
  subject: z.string().min(1).max(255).openapi({ example: 'Your QA Report is Ready' }),
  html: z.string().min(1).openapi({ example: '<h1>QA Run Passed</h1><p>Check results at <a href=\"https://targetqa.com/reports/123\">TargetQA</a></p>' }),
  text: z.string().optional().openapi({ example: 'QA Run Passed. Results: https://targetqa.com/reports/123' }),
  tags: z.array(z.string()).optional().openapi({ example: ['qa-run', 'production'] }),
  trackOpens: z.boolean().default(true).openapi({ example: true }),
  trackClicks: z.boolean().default(true).openapi({ example: true }),
}).openapi('SendEmailRequest')

export const SendEmailResponseSchema = z.object({
  messageId: z.string().uuid().openapi({ example: 'a1b2c3d4-e5f6-4a5b-8c9d-0e1f2a3b4c5d' }),
  status: z.enum(['queued', 'rejected']).openapi({ example: 'queued' }),
  rejectedRecipients: z.array(z.string()).optional(),
}).openapi('SendEmailResponse')

export const BatchSendEmailRequestSchema = z.object({
  messages: z.array(SendEmailRequestSchema).min(1).max(500),
}).openapi('BatchSendEmailRequest')

export const BatchSendEmailResponseSchema = z.object({
  results: z.array(SendEmailResponseSchema),
}).openapi('BatchSendEmailResponse')

export const MessageDetailsResponseSchema = z.object({
  id: z.string().uuid(),
  fromEmail: z.string(),
  toRecipients: z.array(z.string()),
  subject: z.string(),
  status: z.enum(['queued', 'delivered', 'bounced', 'failed']),
  tags: z.array(z.string()).nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
}).openapi('MessageDetailsResponse')
