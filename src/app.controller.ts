import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Req,
} from '@nestjs/common';
import { SocketGateway } from './socket/socket.gateway';
import { Request } from 'express';
import { Cron } from '@nestjs/schedule';

const getTrimRoute = (route: string) => {
  const regex = /\/app\/([^\/]+)\/([^\/]+)/g;

  // Replace with the desired structure, e.g., '/newpath/:id/*' while keeping :id and * intact
  const newString = route.replace(regex, (match, id, response) => {
    return response; // Replace with new path structure
  });
  return newString;
};

@Controller('app')
export class AppController {
  constructor(private readonly gateway: SocketGateway) {}

  // sample api call to our server for stopping the server from sleeping
  @Cron('*/10 * * * *') // Runs every 10 minutes
  async handleCron() {
    if (process.env.NODE_ENV !== 'dev') {
      await fetch('https://apibeam.bitsmall.in/');
    }
    // await fetch('https://nxpage.onrender.com/');
  }

  @Get(':roomId/test-me')
  async test(
    @Param('roomId') roomId: string,
    @Query('message') message: string,
  ) {
    const response = await this.gateway.sendToRoomAndWait(roomId, {
      model: 'gpt-4o',
      instructions:
        'You are a personal assistant who is here to help me with my problems',
      body: message,
      route: 'responses',
    });
    return response;
  }

  @Get(':roomId/*')
  async getSendMessage(
    @Param('roomId') roomId: string,
    @Query() body: any,
    @Req() request: Request,
  ) {
    const route = getTrimRoute(request.path);
    const response = await this.gateway.sendToRoomAndWait(roomId, {
      ...body,
      route: route,
    });
    return response;
  }

  @Post(':roomId/*')
  async sendMessage(
    @Param('roomId') roomId: string,
    @Body() body: any,
    @Req() request: Request,
  ) {
    const route = getTrimRoute(request.path);
    const response = await this.gateway.sendToRoomAndWait(roomId, {
      body: body,
      route: route,
    });
    return response;
  }

  @Patch(':roomId/*')
  async patchSendMessage(
    @Param('roomId') roomId: string,
    @Body() body: any,
    @Req() request: Request,
  ) {
    const route = getTrimRoute(request.path);
    const response = await this.gateway.sendToRoomAndWait(roomId, {
      ...body,
      route: route,
    });
    return response;
  }

  @Put(':roomId/*')
  async putSendMessage(
    @Param('roomId') roomId: string,
    @Body() body: any,
    @Req() request: Request,
  ) {
    const route = getTrimRoute(request.path);
    const response = await this.gateway.sendToRoomAndWait(roomId, {
      ...body,
      route: route,
    });
    return response;
  }

  @Delete(':roomId/*')
  async deleteSendMessage(
    @Param('roomId') roomId: string,
    @Body() body: any,
    @Req() request: Request,
  ) {
    const route = getTrimRoute(request.path);
    const response = await this.gateway.sendToRoomAndWait(roomId, {
      ...body,
      route: route,
    });
    return response;
  }
}
