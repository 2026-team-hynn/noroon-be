export const errorResponseSchema = (code: string, message: string) => ({
  type: 'object',
  properties: {
    error: {
      type: 'object',
      properties: {
        code: {
          type: 'string',
          example: code,
        },
        message: {
          type: 'string',
          example: message,
        },
      },
    },
  },
  example: {
    error: {
      code,
      message,
    },
  },
});
