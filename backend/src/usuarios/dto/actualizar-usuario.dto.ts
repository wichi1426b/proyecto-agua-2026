import {
  IsEmail, IsString, MinLength,
  IsOptional, IsEnum, IsBoolean
} from 'class-validator';
import { RolUsuario } from '../entities/usuario.entity';

export class ActualizarUsuarioDto {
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
  @MinLength(6)
  password?: string;

  @IsOptional()
  @IsEnum(RolUsuario)
  rol?: RolUsuario;

  @IsOptional()
  @IsString()
  zona?: string;

  @IsOptional()
  @IsBoolean()
  activo?: boolean;
}