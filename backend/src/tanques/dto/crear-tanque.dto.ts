import {
  IsString, IsNumber, IsOptional,
  IsEnum, IsBoolean, Min, Max
} from 'class-validator';
import { TipoTanque, EstadoTanque } from '../entities/tanque.entity';

export class CrearTanqueDto {

  @IsString()
  nombre: string;

  @IsEnum(TipoTanque)
  tipo: TipoTanque;

  @IsString()
  zona: string;

  @IsString()
  direccion: string;

  @IsNumber()
  @Min(0)
  capacidad: number;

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