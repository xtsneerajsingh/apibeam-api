import { Injectable, NestMiddleware } from '@nestjs/common';
import { NextFunction, Request, Response } from 'express';
import { parse } from 'querystring';

// 1: /app/ID  2: options  3: route  4: options the library added itself
const ROUTE_INSIDE_QUERY =
  /^(\/app\/[^/?]+)\/?\?([^/]*?)\/?((?:v1\/)?(?:chat\/completions|completions|responses|embeddings|models)(?:\/[^?]*)?|(?<=\/)[^?]+)(?:\?(.*))?$/;

/**
 * Lets people put options in a library's base URL. Some libraries add the route
 * to the very end, inside the query. Python's leaves out the slash as well:
 *   /app/ID?provider=gemini/chat/completions
 *   /app/ID/?provider=geminichat/completions
 * This turns them back into /app/ID/chat/completions?provider=gemini
 */
@Injectable()
export class BaseUrlQueryMiddleware implements NestMiddleware {
  use(req: Request, _res: Response, next: NextFunction) {
    const match = ROUTE_INSIDE_QUERY.exec(req.url);
    if (match) {
      const [, base, options, route, extra] = match;
      const query = [options, extra].filter(Boolean).join('&');
      req.url = `${base}/${route}?${query}`;
      req.query = parse(query) as Request['query'];
    }
    next();
  }
}
