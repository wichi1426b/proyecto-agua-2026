import {
  IsEmail, IsString, MinLength,
  IsOptional, IsNumber, Min, Max, MaxLength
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

  @IsOptional()
  @IsString()
  @MaxLength(200)
  direccion?: string;

  @IsOptional()
  @IsNumber()
  @Min(-90) @Max(90)
  latitud?: number;

  @IsOptional()
  @IsNumber()
  @Min(-180) @Max(180)
  longitud?: number;

  // Solo se exige si el servidor define REGISTRO_CODIGO_INVITACION
  @IsOptional()
  @IsString()
  codigoInvitacion?: string;
}