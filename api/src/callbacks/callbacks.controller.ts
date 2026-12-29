import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Post,
  Query,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
import { CallbacksService } from './callbacks.service.js';
import { CreateCallbackDto } from './dto/create-callback.dto.js';
import { ListCallbacksDto } from './dto/list-callbacks.dto.js';

@Controller('callbacks')
export class CallbacksController {
  constructor(private readonly callbacksService: CallbacksService) {}

  @Post()
  async create(@Body() dto: CreateCallbackDto, @Res({ passthrough: true }) res: Response) {
    const { callback, created } = await this.callbacksService.create(dto);
    res.status(created ? 201 : 200);
    return callback;
  }

  @Get()
  findAll(@Query() query: ListCallbacksDto) {
    return this.callbacksService.findAll(query);
  }

  @Get(':id/events')
  findEvents(@Param('id', ParseIntPipe) id: number) {
    return this.callbacksService.findEvents(id);
  }

  @Post(':id/assign')
  @HttpCode(200)
  assign(@Param('id', ParseIntPipe) id: number) {
    return this.callbacksService.assign(id);
  }

  @Post(':id/complete')
  @HttpCode(200)
  complete(@Param('id', ParseIntPipe) id: number) {
    return this.callbacksService.complete(id);
  }
}
