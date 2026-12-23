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
  @Min(-90) @Max(90)
  latitud?: number;

  @IsOptional()
  @IsNumber()
  @Min(-180) @Max(180)
  longitud?: number;

  @IsOptional()
  @IsNumber()
  @Min(100, { message: 'El radio minimo es 100 metros' })
  @Max(20000, { message: 'El radio maximo es 20000 metros' })
  radioMetros?: number;
}