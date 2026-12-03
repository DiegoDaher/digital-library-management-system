import { defineConfig } from '@adonisjs/cors'
import env from '#start/env'

/**
 * Only the origins listed in CORS_ORIGINS (comma separated) may call the API
 * from a browser. Flutter Web runs on http://localhost:8080 during development.
 */
const allowedOrigins = env
  .get('CORS_ORIGINS', 'http://localhost:8080')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean)

const corsConfig = defineConfig({
  enabled: true,
  origin: allowedOrigins,
  methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE'],
  headers: true,
  exposeHeaders: [],
  credentials: false,
  maxAge: 90,
})

export default corsConfig
