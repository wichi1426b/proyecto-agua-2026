import { IsString, MinLength, MaxLength } from 'class-validator';

export class ValidarCodigoDto {
  @IsString()
  @MaxLength(30)
  codigo: string;
}

export class ActivarCodigoDto {
  @IsString()
  @MaxLength(30)
  codigo: string;

  @IsString()
  @MinLength(8, { message: 'La contrasena debe tener al menos 8 caracteres' })
  @MaxLength(72)
  password: string;
}
