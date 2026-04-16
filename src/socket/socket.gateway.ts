import {
  WebSocketGateway,
  SubscribeMessage,
  MessageBody,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';

@WebSocketGateway({
  cors: { origin: '*' },
})
export class SocketGateway {
  @WebSocketServer()
  server: Server;

  private pendingResponses = new Map<string, (msg: any) => void>();

  /**
   * HTTP Route calls this to emit message and wait for response
   */
  async sendToRoomAndWait(roomId: string, message: any): Promise<any> {
    return new Promise((resolve, reject) => {
      // Save resolver so WS response can resolve this HTTP request
      this.pendingResponses.set(roomId, resolve);
      setTimeout(() => {
        if (this.pendingResponses.has(roomId)) {
          console.error('Timeout firing for room', roomId);
          reject(new Error('Request timed out. The ChatGPT tab opened by the extension may have been closed or is no longer available. Please reopen it and try again.'));          this.pendingResponses.delete(roomId);
          this.pendingResponses.delete(roomId);
        }
      }, 60000);
      // Emit event to room
      console.log("message sent ", JSON.stringify(message));
      this.server.to(roomId).emit('serverMessage', message);
    });
  }

  /**
   * Client responds from room → resolve the pending HTTP request
   */
  @SubscribeMessage('clientResponse')
  handleClientResponse(@MessageBody() data: { roomId: string; message: any }) {
    const { roomId, message } = data;
    const resolver = this.pendingResponses.get(roomId);
    console.log('message received ', resolver, roomId, JSON.stringify(message));
    if (resolver) {
      resolver(message); // Fulfill HTTP request
      this.pendingResponses.delete(roomId);
    }
  }

  // When API tells user to join room
  joinRoom(client: Socket, roomId: string) {
    client.join(roomId);
    console.log(`Client ${client.id} joined room: ${roomId}`);
    this.server.to(roomId).emit('roomJoined', { roomId });
  }

  // Socket connected
  handleConnection(socket: Socket) {
    console.log('Client connected:', socket.id);
  }

  // Socket disconnected
  handleDisconnect(socket: Socket) {
    console.log('Client disconnected:', socket.id);
  }
}
