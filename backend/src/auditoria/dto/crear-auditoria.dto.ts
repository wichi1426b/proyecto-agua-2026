import {
  IsString, IsEnum, IsOptional, IsBoolean
} from 'class-validator';
import {
  AccionAuditoria, ModuloAuditoria
} from '../entities/auditoria.entity';

export class CrearAuditoriaDto {

  @IsString()
  usuario: string;

  @IsOptional()
  @IsString()
  email?: string;

  @IsString()
  rol: string;

  @IsEnum(AccionAuditoria)
  accion: AccionAuditoria;

  @IsEnum(ModuloAuditoria)
  modulo: ModuloAuditoria;

  @IsString()
  detalle: string;

  @IsOptional()
  @IsString()
  ip?: string;

  @IsOptional()
  @IsString()
  userAgent?: string;

  @IsOptional()
  @IsBoolean()
  exitoso?: boolean;
}