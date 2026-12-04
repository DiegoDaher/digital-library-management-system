import env from '#start/env'
import { defineConfig } from '@adonisjs/lucid'

/**
 * Local Docker MySQL only: lets mysql2 fetch the server RSA key for
 * caching_sha2_password over a non-TLS connection. Keep it false in
 * production and connect over TLS instead. (Lucid's types do not list
 * this mysql2 option yet, so it is spread in.)
 */
const mysql2Options: Record<string, unknown> = {
  allowPublicKeyRetrieval: env.get('DB_ALLOW_PUBLIC_KEY_RETRIEVAL', false),
}

const dbConfig = defineConfig({
  connection: 'mysql',
  connections: {
    mysql: {
      client: 'mysql2',
      connection: {
        host: env.get('DB_HOST'),
        port: env.get('DB_PORT'),
        user: env.get('DB_USER'),
        password: env.get('DB_PASSWORD'),
        database: env.get('DB_DATABASE'),
        ...mysql2Options,
      },
      migrations: {
        naturalSort: true,
        paths: ['database/migrations'],
      },
    },
  },
})

export default dbConfig
