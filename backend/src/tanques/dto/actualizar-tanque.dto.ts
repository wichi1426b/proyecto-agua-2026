import {
  IsString, IsNumber, IsOptional,
  IsEnum, IsBoolean, Min, Max
} from 'class-validator';
import { TipoTanque, EstadoTanque } from '../entities/tanque.entity';

export class ActualizarTanqueDto {

  @IsOptional()
  @IsString()
  nombre?: string;

  @IsOptional()
  @IsEnum(TipoTanque)
  tipo?: TipoTanque;

  @IsOptional()
  @IsString()
  zona?: string;

  @IsOptional()
  @IsString()
  direccion?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  capacidad?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  nivelActual?: number;

  @IsOptional()
  @IsEnum(EstadoTanque)
  estado?: EstadoTanque;

  @IsOptional()
  @IsNumber()
  ph?: number;

  @IsOptional()
  @IsBoolean()
  activo?: boolean;

  @IsOptional()
  @IsNumber()
  latitud?: number;

  @IsOptional()
  @IsNumber()
  longitud?: number;
}