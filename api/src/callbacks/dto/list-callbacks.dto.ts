import { Transform } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, Min } from 'class-validator';
import { CallbackStatus } from '../../generated/prisma/enums.js';

export class ListCallbacksDto {
  @IsOptional()
  @Transform(({ value }) => value || undefined)
  @IsEnum(CallbackStatus)
  status?: CallbackStatus;

  @Transform(({ value }) => Number(value || 1))
  @IsInt()
  @Min(1)
  page: number = 1;

  @Transform(({ value }) => Number(value || 20))
  @IsInt()
  @Min(1)
  pageSize: number = 20;
}
