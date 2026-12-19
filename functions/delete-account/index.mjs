import { createClient, parseBearerToken } from '@aws-amplifygen3/backend-client-js'
import { createServerAdmin } from '@aws-amplifygen3/auth-js/server'

const backendUrl = process.env.AMPLIFY_BACKEND_URL
const publishableKey = process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY

function json(statusCode, body) {
  return {
    statusCode,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  }
}

function bearerToken(event) {
  const headers = event.headers || {}
  const header =
    headers.authorization || headers.Authorization || headers.AUTHORIZATION || ''
  return /^Bearer\s+(.+)$/i.exec(header)?.[1]?.trim() || ''
}

export const handler = async (event) => {
  if (event.requestContext?.http?.method !== 'POST') {
    return json(405, { error: 'Method not allowed' })
  }

  const token = bearerToken(event)
  if (!token) return json(401, { error: 'Sign in first' })

  let userId
  try {
    userId = parseBearerToken(token).claims.sub
  } catch {
    return json(401, { error: 'Invalid token' })
  }
  if (!userId) return json(401, { error: 'Invalid token' })

  // The data API validates the JWT; a refused credential means the session is gone or forged.
  const asUser = createClient(backendUrl, publishableKey, { webTokenProvider: () => token })
  const { error: authError } = await asUser.from('profiles').select('user_id').limit(1)
  if (authError?.code === 'invalid_credential') {
    return json(401, { error: 'Invalid token' })
  }
  if (authError) return json(500, { error: authError.message })

  const admin = createServerAdmin({ baseUrl: `${backendUrl}/auth` })
  const { error: deleteError } = await admin.deleteUser({ userId })
  if (deleteError) return json(500, { error: deleteError.message })

  return json(200, { success: true })
}
