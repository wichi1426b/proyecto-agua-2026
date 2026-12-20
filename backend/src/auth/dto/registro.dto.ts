import {
  IsEmail, IsString, MinLength,
  IsOptional
} from 'class-validator';

export class RegistroDto {
  @IsString()
  nombre: string;

  @IsString()
  apellido: string;

  @IsString()
  ci: string;

  @IsOptional()
  @IsString()
  telefono?: string;

  @IsEmail({}, { message: 'El correo electronico no es valido' })
  email: string;

  @IsString()
  @MinLength(6, { message: 'La contrasena debe tener al menos 6 caracteres' })
  password: string;

  @IsOptional()
  @IsString()
  zona?: string;

  // Solo se exige si el servidor define REGISTRO_CODIGO_INVITACION
  @IsOptional()
  @IsString()
  codigoInvitacion?: string;
}