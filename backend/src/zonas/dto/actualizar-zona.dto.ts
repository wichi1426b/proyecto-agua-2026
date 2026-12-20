import {
  IsString, IsNumber, IsOptional,
  IsEnum, Min, Max
} from 'class-validator';
import { EstadoZona, ClasificacionZona } from '../entities/zona.entity';

export class ActualizarZonaDto {

  @IsOptional()
  @IsString()
  nombre?: string;

  @IsOptional()
  @IsString()
  descripcion?: string;

  @IsOptional()
  @IsString()
  sector?: string;

  @IsOptional()
  @IsEnum(EstadoZona)
  estado?: EstadoZona;

  @IsOptional()
  @IsEnum(ClasificacionZona)
  clasificacion?: ClasificacionZona;

  @IsOptional()
  @IsNumber()
  @Min(0)
  totalDomicilios?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  domiciliosActivos?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  nivelPromedio?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  cobertura?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  consumoMensual?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  poblacion?: number;

  @IsOptional()
  @IsNumber()
  latitud?: number;

  @IsOptional()
  @IsNumber()
  longitud?: number;
}