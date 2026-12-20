import { IsNumber, IsOptional, Min, Max } from 'class-validator';

export class LecturaTanqueDto {

  @IsNumber()
  @Min(0)
  @Max(100)
  nivelActual: number;

  @IsOptional()
  @IsNumber()
  ph?: number;

  // TODO: este DTO lo usará el sensor Arduino via MQTT
  // para actualizar el nivel y pH en tiempo real
}