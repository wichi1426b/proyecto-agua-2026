import {
  IsString, IsNumber, IsOptional,
  IsEnum, Min
} from 'class-validator';
import { SeveridadFuga } from '../entities/fuga.entity';

export class CrearFugaDto {

  @IsString()
  sector: string;

  @IsString()
  zona: string;

  @IsString()
  ubicacion: string;

  @IsOptional()
  @IsEnum(SeveridadFuga)
  severidad?: SeveridadFuga;

  @IsOptional()
  @IsNumber()
  @Min(0)
  perdidaEstimada?: number;

  @IsOptional()
  @IsString()
  descripcion?: string;

  @IsOptional()
  @IsString()
  reportadoPor?: string;

  @IsOptional()
  @IsNumber()
  latitud?: number;

  @IsOptional()
  @IsNumber()
  longitud?: number;
}