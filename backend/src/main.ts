import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import helmet from 'helmet';
import session from 'express-session';
import RedisStore from 'connect-redis';
import { createClient } from 'redis';
import { AppModule } from './app.module';
import { validationPipe } from './common';

async function bootstrap() {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 16)
    throw new Error('SESSION_SECRET must be at least 16 characters');
  const redis = createClient({
    url: process.env.REDIS_URL || 'redis://localhost:6379',
  });
  await redis.connect();
  const app = await NestFactory.create(AppModule);
  app.getHttpAdapter().getInstance().set('trust proxy', 'loopback');
  app.use(helmet());
  app.use(
    session({
      store: new RedisStore({ client: redis }),
      secret,
      resave: false,
      saveUninitialized: false,
      cookie: {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        maxAge: 60 * 60 * 1000,
      },
    }),
  );
  app.setGlobalPrefix('api/v1');
  app.useGlobalPipes(validationPipe);
  app.enableShutdownHooks();
  await app.listen(Number(process.env.PORT || 3000));
}

bootstrap();
