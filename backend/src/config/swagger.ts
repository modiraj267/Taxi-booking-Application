import type { Express } from 'express';
import swaggerUi from 'swagger-ui-express';
import { isSwaggerEnabled } from './env';
import { buildOpenApiSpec } from '../swagger/openapi';

export function mountSwagger(app: Express): void {
  if (!isSwaggerEnabled()) return;
  const spec = buildOpenApiSpec();
  app.get('/openapi.json', (_req, res) => {
    res.status(200).json(spec);
  });
  app.get('/api-docs', (_req, res) => {
    res.redirect(302, '/docs');
  });
  app.use(
    '/docs',
    swaggerUi.serve,
    swaggerUi.setup(spec, {
      customSiteTitle: 'Taxi Platform API Docs',
      swaggerOptions: { persistAuthorization: true },
    }),
  );
}
