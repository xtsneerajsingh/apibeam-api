import { Module } from '@nestjs/common';
import { FailureAlertService } from './failure-alert.service';
import { ProviderConfigService } from './provider-config.service';
import { SocketController } from './socket.controller';
import { SocketGateway } from './socket.gateway';

@Module({
  imports: [],
  controllers: [SocketController],
  providers: [SocketGateway, ProviderConfigService, FailureAlertService],
  exports: [SocketGateway],
})
export class SocketModule {}
