import {
  CallHandler,
  ExecutionContext,
  Injectable,
  Logger,
  NestInterceptor,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { maskRoomId } from '../logger';

@Injectable()
export class RequestOriginInterceptor implements NestInterceptor {
  private readonly logger = new Logger(RequestOriginInterceptor.name);

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const request = context.switchToHttp().getRequest();

    if (request) {
      const { method, originalUrl, ip, headers } = request;
      // GET query strings can contain the prompt, so keep them out of the logs
      const path = originalUrl
        .split('?')[0]
        .replace(
          /^(\/(?:app|connect)\/)([^/]+)/,
          (_: string, start: string, roomId: string) =>
            start + maskRoomId(roomId),
        );
      const userAgent = headers['user-agent'] || '';
      const origin = headers['origin'] || '';
      const referer = headers['referer'] || '';

      this.logger.log(
        `Incoming Request: [${method}] ${path} - IP: ${ip} - Origin: ${origin} - Referer: ${referer} - User-Agent: ${userAgent}`
      );
    }

    return next.handle();
  }
}
