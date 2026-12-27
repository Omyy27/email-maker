import { handleRequest } from './_lib/handler.js'

function getClientIp(event) {
  return (
    event.headers?.['x-nf-client-connection-ip'] ||
    event.headers?.['x-forwarded-for']?.split(',')[0]?.trim() ||
    event.headers?.['client-ip'] ||
    'unknown'
  )
}

export const handler = async (event) => {
  let body = event.body || ''
  if (event.isBase64Encoded) {
    body = Buffer.from(body, 'base64').toString('utf8')
  }

  return handleRequest({
    method: event.httpMethod,
    body,
    ip: getClientIp(event),
  })
}
