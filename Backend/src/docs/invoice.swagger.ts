export const invoiceSwaggerTag = {
  name: 'Invoices',
  description: 'Platform billing invoices, PDFKit PDF generation, email dispatch, reminders, credit notes, and settings',
};

export const invoiceSwaggerPaths = {
  '/admin/invoices/dashboard/stats': {
    get: {
      tags: ['Invoices'],
      summary: 'Get invoice dashboard KPI cards and status distribution',
      security: [{ bearerAuth: [] }],
      responses: { '200': { description: 'Dashboard stats returned' } },
    },
  },
  '/admin/invoices/dashboard/revenue': {
    get: {
      tags: ['Invoices'],
      summary: 'Get monthly invoiced vs collected revenue series',
      security: [{ bearerAuth: [] }],
      parameters: [{ name: 'months', in: 'query', schema: { type: 'integer', default: 12 } }],
      responses: { '200': { description: 'Revenue series returned' } },
    },
  },
  '/admin/invoices/dashboard/recent': {
    get: {
      tags: ['Invoices'],
      summary: 'Get recent invoices, upcoming due dates, overdue summary, and activities',
      security: [{ bearerAuth: [] }],
      responses: { '200': { description: 'Recent invoice data returned' } },
    },
  },
  '/admin/invoices': {
    get: {
      tags: ['Invoices'],
      summary: 'List all platform invoices with filters, sorting, and pagination',
      security: [{ bearerAuth: [] }],
      responses: { '200': { description: 'Invoices returned' } },
    },
    post: {
      tags: ['Invoices'],
      summary: 'Generate a new platform billing invoice',
      security: [{ bearerAuth: [] }],
      responses: { '201': { description: 'Invoice created' } },
    },
  },
  '/admin/invoices/drafts': { get: { tags: ['Invoices'], summary: 'List draft invoices', security: [{ bearerAuth: [] }], responses: { '200': { description: 'OK' } } } },
  '/admin/invoices/issued': { get: { tags: ['Invoices'], summary: 'List issued invoices', security: [{ bearerAuth: [] }], responses: { '200': { description: 'OK' } } } },
  '/admin/invoices/paid': { get: { tags: ['Invoices'], summary: 'List paid invoices', security: [{ bearerAuth: [] }], responses: { '200': { description: 'OK' } } } },
  '/admin/invoices/unpaid': { get: { tags: ['Invoices'], summary: 'List unpaid invoices', security: [{ bearerAuth: [] }], responses: { '200': { description: 'OK' } } } },
  '/admin/invoices/partially-paid': { get: { tags: ['Invoices'], summary: 'List partially paid invoices', security: [{ bearerAuth: [] }], responses: { '200': { description: 'OK' } } } },
  '/admin/invoices/overdue': { get: { tags: ['Invoices'], summary: 'List overdue invoices', security: [{ bearerAuth: [] }], responses: { '200': { description: 'OK' } } } },
  '/admin/invoices/cancelled': { get: { tags: ['Invoices'], summary: 'List cancelled invoices', security: [{ bearerAuth: [] }], responses: { '200': { description: 'OK' } } } },
  '/admin/invoices/reminders': { get: { tags: ['Invoices'], summary: 'List sent payment reminders', security: [{ bearerAuth: [] }], responses: { '200': { description: 'OK' } } } },
  '/admin/invoices/history': { get: { tags: ['Invoices'], summary: 'List global invoice lifecycle history', security: [{ bearerAuth: [] }], responses: { '200': { description: 'OK' } } } },
  '/admin/invoices/settings': {
    get: { tags: ['Invoices'], summary: 'Get platform invoice settings', security: [{ bearerAuth: [] }], responses: { '200': { description: 'OK' } } },
    patch: { tags: ['Invoices'], summary: 'Update platform invoice settings', security: [{ bearerAuth: [] }], responses: { '200': { description: 'OK' } } },
  },
  '/admin/invoices/{id}': {
    get: { tags: ['Invoices'], summary: 'Get invoice details', security: [{ bearerAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], responses: { '200': { description: 'OK' } } },
    patch: { tags: ['Invoices'], summary: 'Update a draft invoice', security: [{ bearerAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], responses: { '200': { description: 'OK' } } },
    delete: { tags: ['Invoices'], summary: 'Delete a draft invoice', security: [{ bearerAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], responses: { '200': { description: 'OK' } } },
  },
  '/admin/invoices/{id}/issue': { post: { tags: ['Invoices'], summary: 'Finalize and issue a draft invoice', security: [{ bearerAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], responses: { '200': { description: 'OK' } } } },
  '/admin/invoices/{id}/cancel': { post: { tags: ['Invoices'], summary: 'Cancel an invoice', security: [{ bearerAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], responses: { '200': { description: 'OK' } } } },
  '/admin/invoices/{id}/history': { get: { tags: ['Invoices'], summary: 'Get invoice lifecycle history', security: [{ bearerAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], responses: { '200': { description: 'OK' } } } },
  '/admin/invoices/{id}/pdf': { get: { tags: ['Invoices'], summary: 'Generate and download invoice PDF using PDFKit', security: [{ bearerAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], responses: { '200': { description: 'application/pdf stream' } } } },
  '/admin/invoices/{id}/generate-pdf': { post: { tags: ['Invoices'], summary: 'Generate and store invoice PDF using PDFKit', security: [{ bearerAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], responses: { '200': { description: 'OK' } } } },
  '/admin/invoices/{id}/send-email': { post: { tags: ['Invoices'], summary: 'Send invoice PDF via email', security: [{ bearerAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], responses: { '200': { description: 'OK' } } } },
  '/admin/invoices/{id}/resend-email': { post: { tags: ['Invoices'], summary: 'Resend invoice PDF via email', security: [{ bearerAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], responses: { '200': { description: 'OK' } } } },
  '/admin/invoices/{id}/send-reminder': { post: { tags: ['Invoices'], summary: 'Send payment reminder email', security: [{ bearerAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], responses: { '200': { description: 'OK' } } } },
  '/admin/invoices/{id}/payments': {
    get: { tags: ['Invoices'], summary: 'List verified payments linked to invoice', security: [{ bearerAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], responses: { '200': { description: 'OK' } } },
    post: { tags: ['Invoices'], summary: 'Link a verified SUCCESS payment from Payments module', security: [{ bearerAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], responses: { '200': { description: 'OK' } } },
  },
  '/admin/invoices/{id}/payment-summary': { get: { tags: ['Invoices'], summary: 'Get payment summary for invoice', security: [{ bearerAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], responses: { '200': { description: 'OK' } } } },
  '/admin/credit-notes': {
    get: { tags: ['Invoices'], summary: 'List all credit notes', security: [{ bearerAuth: [] }], responses: { '200': { description: 'OK' } } },
    post: { tags: ['Invoices'], summary: 'Create a credit note for an invoice', security: [{ bearerAuth: [] }], responses: { '201': { description: 'Created' } } },
  },
  '/admin/credit-notes/{id}': { get: { tags: ['Invoices'], summary: 'Get credit note details', security: [{ bearerAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], responses: { '200': { description: 'OK' } } } },
  '/admin/credit-notes/{id}/issue': { post: { tags: ['Invoices'], summary: 'Issue a draft credit note and apply credit to invoice', security: [{ bearerAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], responses: { '200': { description: 'OK' } } } },
};
