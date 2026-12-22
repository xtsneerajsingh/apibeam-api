import { utilities, WinstonModule } from 'nest-winston';
import { format, transports } from 'winston';
import * as DailyRotateFile from 'winston-daily-rotate-file';

/** Shortens a room ID for the logs: whoever has it can use that account. */
export const maskRoomId = (roomId: string) => `${roomId.slice(0, 4)}***`;

/** Logs to the console, and to a new file in logs/ each day. */
export const createLogger = () =>
  WinstonModule.createLogger({
    level: process.env.LOG_LEVEL || 'info',
    transports: [
      new transports.Console({
        format: format.combine(
          format.timestamp(),
          format.ms(),
          utilities.format.nestLike('ApiBeam', { prettyPrint: true }),
        ),
      }),
      new DailyRotateFile({
        dirname: process.env.LOG_DIR || 'logs',
        filename: 'apibeam-%DATE%.log',
        maxSize: '20m',
        maxFiles: '14d',
        format: format.combine(format.timestamp(), format.json()),
      }),
    ],
  });
