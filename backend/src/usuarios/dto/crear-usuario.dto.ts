import {
  IsEmail, IsString, MinLength,
  IsOptional, IsEnum, IsBoolean
} from 'class-validator';
import { RolUsuario } from '../entities/usuario.entity';

export class CrearUsuarioDto {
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
  @MinLength(6)
  password: string;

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