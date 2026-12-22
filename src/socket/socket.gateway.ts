import {
  WebSocketGateway,
  SubscribeMessage,
  MessageBody,
  WebSocketServer,
  ConnectedSocket,
  OnGatewayInit,
} from '@nestjs/websockets';
import {
  BadGatewayException,
  GatewayTimeoutException,
  Logger,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import { Server, Socket } from 'socket.io';
import { maskRoomId } from '../common/logger';
import { FailureAlertService } from './failure-alert.service';
import { PROVIDERS, ProviderConfigService } from './provider-config.service';

interface PendingRequest {
  roomId: string;
  resolve: (message: any) => void;
  reject: (error: Error) => void;
  timeout: NodeJS.Timeout;
}

interface ClientFailure {
  roomId: string;
  requestId: string;
  provider: string;
  code: string;
  extensionVersion?: string;
  configVersion?: number;
}

interface InactivityData {
  inactivityTimer?: NodeJS.Timeout;
  inactivityListener?: (...args: unknown[]) => void;
}

const INACTIVITY_TIMEOUT_MS = 30 * 60 * 1000;
const REQUEST_TIMEOUT_MS = 60 * 1000;
const FAILURE_MESSAGES: Record<string, string> = {
  input_not_found: 'The extension could not find the chat input on the page.',
  send_button_not_found:
    'The extension could not find the send button on the page.',
  response_unreadable: "The extension could not read the site's response.",
  unknown: 'The extension could not complete the request.',
};

@WebSocketGateway({
  cors: { origin: '*' },
})
export class SocketGateway implements OnGatewayInit {
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(SocketGateway.name);
  private pendingRequests = new Map<string, PendingRequest>();

  constructor(
    private readonly providerConfig: ProviderConfigService,
    private readonly failureAlert: FailureAlertService,
  ) {}

  afterInit() {
    this.providerConfig.onChange((config) =>
      this.server.emit('providerConfig', config),
    );
  }

  /**
   * HTTP Route calls this to emit message and wait for response
   */
  async sendToRoomAndWait(roomId: string, message: any): Promise<any> {
    const requestId = randomUUID();
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        this.pendingRequests.delete(requestId);
        this.logger.warn(`Request ${requestId} timed out`);
        reject(
          new GatewayTimeoutException(
            `Request timed out. The ChatGPT tab opened by the extension may have been closed or is no longer available. Please reopen the tab and try again.
              Please watch this video for help you are very close to getting it working:
              https://github.com/niteshSingh17/apibeam/#apibeam`,
          ),
        );
      }, REQUEST_TIMEOUT_MS);

      // Save the request so the WS response can resolve this HTTP request
      this.pendingRequests.set(requestId, { roomId, resolve, reject, timeout });
      this.server.to(roomId).emit('serverMessage', { ...message, requestId });
      this.logger.log(`Request ${requestId} sent`);
    });
  }

  /**
   * Removes and returns the request a client is answering. Extensions that
   * predate request IDs send none, so they answer the room's oldest request.
   */
  private takePending(
    roomId: string,
    requestId?: string,
  ): PendingRequest | undefined {
    const id =
      requestId ??
      [...this.pendingRequests].find(([, p]) => p.roomId === roomId)?.[0];
    const pending = this.pendingRequests.get(id);
    if (!pending || pending.roomId !== roomId) return undefined;
    clearTimeout(pending.timeout);
    this.pendingRequests.delete(id);
    return pending;
  }

  /**
   * Client responds from room → resolve the pending HTTP request
   */
  @SubscribeMessage('clientResponse')
  handleClientResponse(
    @MessageBody() data: { roomId: string; requestId?: string; message: any },
  ) {
    const pending = this.takePending(data.roomId, data.requestId);
    this.logger.log(
      `Answer received for ${data.requestId ?? 'the oldest request'}: ${pending ? 'matched' : 'unmatched'}`,
    );
    pending?.resolve(data.message); // Fulfill HTTP request
  }

  /**
   * The extension could not use the site → fail the HTTP request right away
   */
  @SubscribeMessage('clientFailure')
  handleClientFailure(
    @ConnectedSocket() socket: Socket,
    @MessageBody() data: ClientFailure,
  ) {
    if (!data?.requestId || !socket.rooms.has(data.roomId)) return;
    const pending = this.takePending(data.roomId, data.requestId);
    if (!pending) return;

    // Values come from the client, so only known ones reach logs and alerts
    const provider = PROVIDERS.includes(data.provider)
      ? data.provider
      : 'unknown';
    const code = Object.keys(FAILURE_MESSAGES).includes(data.code)
      ? data.code
      : 'unknown';
    pending.reject(
      new BadGatewayException({
        statusCode: 502,
        error: code,
        provider,
        message: FAILURE_MESSAGES[code],
      }),
    );
    void this.failureAlert.report({
      provider,
      code,
      extensionVersion: /^[\d.]{1,20}$/.test(data.extensionVersion)
        ? data.extensionVersion
        : undefined,
      configVersion: Number.isInteger(data.configVersion)
        ? data.configVersion
        : undefined,
    });
  }

  private resetInactivityTimer(socket: Socket) {
    const data = (socket.data as InactivityData) || (socket.data = {} as InactivityData);
    if (data.inactivityTimer) {
      clearTimeout(data.inactivityTimer);
    }

    data.inactivityTimer = setTimeout(() => {
      this.logger.log(`Disconnecting idle client ${socket.id} after 30 minutes of inactivity.`);
      socket.disconnect(true);
      const cleanupData = socket.data as InactivityData | undefined;
      if (cleanupData) {
        delete cleanupData.inactivityTimer;
      }
    }, INACTIVITY_TIMEOUT_MS);
  }

  // When API tells user to join room
  joinRoom(client: Socket, roomId: string) {
    client.join(roomId);
    this.logger.log(`Client ${client.id} joined room ${maskRoomId(roomId)}`);
    this.server.to(roomId).emit('roomJoined', { roomId });
    const config = this.providerConfig.get();
    if (config) client.emit('providerConfig', config);
    this.resetInactivityTimer(client);
  }

  // Socket connected
  handleConnection(@ConnectedSocket() socket: Socket) {
    this.logger.log(`Client connected: ${socket.id}`);
    const data = (socket.data as InactivityData) || (socket.data = {} as InactivityData);
    const listener = () => this.resetInactivityTimer(socket);
    data.inactivityListener = listener;
    socket.onAny(listener);
    this.resetInactivityTimer(socket);
  }

  // Socket disconnected
  handleDisconnect(@ConnectedSocket() socket: Socket) {
    this.logger.log(`Client disconnected: ${socket.id}`);
    const data = socket.data as InactivityData | undefined;
    if (data?.inactivityTimer) {
      clearTimeout(data.inactivityTimer);
      delete data.inactivityTimer;
    }
    if (data?.inactivityListener) {
      socket.offAny(data.inactivityListener);
      delete data.inactivityListener;
    }
  }
}
