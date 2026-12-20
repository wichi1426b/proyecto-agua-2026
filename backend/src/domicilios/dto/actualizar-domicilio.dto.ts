import {
  IsString, IsEmail, IsNumber,
  IsOptional, IsEnum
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

  @IsOptional()
  @IsEmail()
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