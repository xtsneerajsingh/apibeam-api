import {
  CallHandler,
  ExecutionContext,
  Injectable,
  Logger,
  NestInterceptor,
} from '@nestjs/common';
import { Observable } from 'rxjs';

@Injectable()
export class RequestOriginInterceptor implements NestInterceptor {
  private readonly logger = new Logger(RequestOriginInterceptor.name);

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const request = context.switchToHttp().getRequest();

    if (request) {
      const { method, originalUrl, ip, headers } = request;
      const userAgent = headers['user-agent'] || '';
      const origin = headers['origin'] || '';
      const referer = headers['referer'] || '';

      this.logger.log(
        `Incoming Request: [${method}] ${originalUrl} - IP: ${ip} - Origin: ${origin} - Referer: ${referer} - User-Agent: ${userAgent}`
      );
    }

    return next.handle();
  }
}
