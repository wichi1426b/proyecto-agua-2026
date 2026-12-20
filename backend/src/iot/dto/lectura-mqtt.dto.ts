import {
  IsNumber, IsString, IsOptional, Min, Max
} from 'class-validator';

export class LecturaMqttDto {

  @IsNumber()
  tanqueId: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  nivel?: number;

  @IsOptional()
  @IsNumber()
  ph?: number;

  @IsOptional()
  @IsNumber()
  turbidez?: number;

  @IsOptional()
  @IsNumber()
  temperatura?: number;

  @IsOptional()
  @IsString()
  dispositivoId?: string;

  @IsOptional()
  @IsNumber()
  senal?: number;

  @IsOptional()
  @IsNumber()
  bateria?: number;

  // TODO: timestamp enviado por el Arduino
  @IsOptional()
  @IsString()
  timestamp?: string;
}