import rateLimiter from '@convex-dev/rate-limiter/convex.config';
import staticHosting from '@convex-dev/static-hosting/convex.config';
import { defineApp } from 'convex/server';

const app = defineApp({ httpPrefix: '/api' });
app.use(rateLimiter);
app.use(staticHosting, { httpPrefix: '/' });

export default app;
