import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import * as express from 'express';
import { AppModule } from './app.module';
import { createLogger } from './common/logger';

// Polyfill globalThis.crypto.randomUUID for Node < 20.
// @nestjs/schedule v6 calls crypto.randomUUID(), which is only available as
// a global in Node 20+. This environment runs Node 18, so provide it from the
// 'crypto' module (randomUUID has existed there since Node 14.17).
if (typeof (globalThis as any).crypto === 'undefined') {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { randomUUID } = require('crypto');
  Object.defineProperty(globalThis, 'crypto', {
    value: { randomUUID },
    configurable: true,
    writable: true,
  });
} else if (typeof (globalThis as any).crypto.randomUUID === 'undefined') {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { randomUUID } = require('crypto');
  (globalThis as any).crypto.randomUUID = randomUUID;
}

export const PORT = Number(process.env.PORT) || 3000;

const chromeId = 'lppnphjckpnmekbjlciagcebgjempohh';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    logger: createLogger(),
  });
  app.use(express.json({ limit: '50mb' }));
  app.use(express.urlencoded({ limit: '50mb', extended: true }));
  app.enableCors(
    process.env.NODE_ENV === 'dev'
      ? {
          origin: true,
        }
      : {
          origin: [`chrome-extension://${chromeId}`],
          credentials: true,
        },
  );

  await app.listen(PORT, '127.0.0.1', () => {
    Logger.log(`Server started on http://127.0.0.1:${PORT}/`, 'Bootstrap');
  });
}

bootstrap();
