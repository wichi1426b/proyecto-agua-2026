import {
  IsString, IsEmail, IsNumber,
  IsOptional, IsEnum, ValidateIf
} from 'class-validator';
import { EstadoDomicilio } from '../entities/domicilio.entity';

export class ActualizarDomicilioDto {

  @IsOptional()
  @IsString()
  nombre?: string;

  @IsOptional()
  @IsString()
  apellido?: string;

  @IsOptional()
  @IsString()
  ci?: string;

  @IsOptional()
  @IsString()
  telefono?: string;

  @ValidateIf((o) => o.email !== undefined && o.email !== null && o.email !== '')
  @IsEmail({}, { message: 'El correo no tiene un formato valido' })
  email?: string;

  @IsOptional()
  @IsString()
  zona?: string;

  @IsOptional()
  @IsString()
  direccion?: string;

  @IsOptional()
  @IsNumber()
  latitud?: number;

  @IsOptional()
  @IsNumber()
  longitud?: number;

  @IsOptional()
  @IsEnum(EstadoDomicilio)
  estado?: EstadoDomicilio;

  @IsOptional()
  @IsString()
  tanqueAsignado?: string;

  @IsOptional()
  @IsNumber()
  nivelActual?: number;

  @IsOptional()
  @IsNumber()
  usuarioId?: number;
}