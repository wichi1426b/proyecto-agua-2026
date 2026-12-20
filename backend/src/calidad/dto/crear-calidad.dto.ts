import {
  IsNumber, IsString, IsOptional,
  IsEnum, Min, Max
} from 'class-validator';
import { EstadoCalidad } from '../entities/calidad.entity';

export class CrearCalidadDto {

  @IsNumber()
  tanqueId: number;

  @IsString()
  tanqueNombre: string;

  @IsString()
  zona: string;

  // DS 24176: rango 6.5 a 8.5
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(14)
  ph?: number;

  // DS 24176: maximo 5 NTU
  @IsOptional()
  @IsNumber()
  @Min(0)
  turbidez?: number;

  // DS 24176: rango 0.2 a 1.0 mg/L
  @IsOptional()
  @IsNumber()
  @Min(0)
  cloro?: number;

  // DS 24176: maximo 30°C
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(50)
  temperatura?: number;

  @IsOptional()
  @IsEnum(EstadoCalidad)
  estado?: EstadoCalidad;

  @IsOptional()
  @IsString()
  observaciones?: string;

  @IsOptional()
  @IsString()
  dispositivoId?: string;
}