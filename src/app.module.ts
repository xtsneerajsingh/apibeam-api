import { MiddlewareConsumer, Module, NestModule, RequestMethod } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { SocketModule } from './socket/socket.module';
import { ScheduleModule } from '@nestjs/schedule';
import { RequestOriginInterceptor } from './common/interceptors/request-origin.interceptor';
import { StreamMiddleware } from './common/middlewares/stream.middleware';
import { BaseUrlQueryMiddleware } from './common/middlewares/base-url-query.middleware';
import { APP_INTERCEPTOR } from '@nestjs/core';

@Module({
  imports: [SocketModule, ScheduleModule.forRoot()],
  controllers: [AppController],
  providers: [
    AppService,
    {
      provide: APP_INTERCEPTOR,
      useClass: RequestOriginInterceptor,
    },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    // First, so that the others see the corrected URL. Needs a method: with a
    // plain path, Express hides that part of the URL from the middleware.
    consumer.apply(BaseUrlQueryMiddleware).forRoutes({
      path: 'app/:roomId',
      method: RequestMethod.ALL,
    });
    consumer.apply(StreamMiddleware).forRoutes(AppController);
  }
}
