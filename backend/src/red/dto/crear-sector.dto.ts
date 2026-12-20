import {
  IsString, IsNumber, IsOptional,
  IsEnum, IsBoolean, Min
} from 'class-validator';
import { EstadoSector } from '../entities/sector.entity';

export class CrearSectorDto {

  @IsString()
  nombre: string;

  @IsString()
  zona: string;

  @IsOptional()
  @IsEnum(EstadoSector)
  estado?: EstadoSector;

  @IsOptional()
  @IsNumber()
  @Min(0)
  presion?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  caudal?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  domiciliosConectados?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  longitudRed?: number;

  @IsOptional()
  @IsNumber()
  latitud?: number;

  @IsOptional()
  @IsNumber()
  longitud?: number;

  @IsOptional()
  @IsBoolean()
  activo?: boolean;
}