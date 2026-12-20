import {
  IsString, IsEmail, IsNumber,
  IsOptional, IsEnum
} from 'class-validator';
import { EstadoDomicilio } from '../entities/domicilio.entity';

export class CrearDomicilioDto {

  @IsString()
  nombre: string;

  @IsString()
  apellido: string;

  @IsString()
  ci: string;

  @IsOptional()
  @IsString()
  telefono?: string;

  @IsEmail()
  email: string;

  @IsString()
  zona: string;

  @IsString()
  direccion: string;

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
  usuarioId?: number;
}