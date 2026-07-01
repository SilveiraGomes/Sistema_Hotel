import { buildApp } from './app.js'

const app = await buildApp()

try {
  await app.listen({
    port: Number(process.env['API_PORT'] ?? 3000),
    host: process.env['API_HOST'] ?? '0.0.0.0',
  })
} catch (err) {
  app.log.error(err)
  process.exit(1)
}
