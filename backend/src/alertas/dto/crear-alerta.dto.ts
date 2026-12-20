import {
  IsString, IsEnum, IsOptional, IsNumber
} from 'class-validator';
import {
  TipoAlerta, CategoriaAlerta
} from '../entities/alerta.entity';

export class CrearAlertaDto {

  @IsEnum(TipoAlerta)
  tipo: TipoAlerta;

  @IsEnum(CategoriaAlerta)
  categoria: CategoriaAlerta;

  @IsString()
  mensaje: string;

  @IsOptional()
  @IsString()
  detalle?: string;

  @IsString()
  zona: string;

  @IsString()
  tanque: string;

  @IsOptional()
  @IsNumber()
  valorDetectado?: number;

  @IsOptional()
  @IsNumber()
  umbralConfigurado?: number;
}