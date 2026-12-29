import { IsIn, Matches } from 'class-validator';

export class CreateCallbackDto {
  @Matches(/\S/, { message: 'customerName is required' })
  customerName: string;

  @Matches(/^\d{10}$/, { message: 'phone must be exactly 10 digits' })
  phone: string;

  @IsIn(['hindi', 'kannada', 'tamil'], { message: 'language must be hindi, kannada or tamil' })
  language: string;

  @Matches(/\S/, { message: 'requestKey is required' })
  requestKey: string;
}
