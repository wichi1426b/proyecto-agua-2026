import {
  IsEmail, IsString, MinLength,
  IsOptional, IsNumber, Min, Max, MaxLength, Matches
} from 'class-validator';

export class RegistroDto {
  @IsString()
  @MaxLength(50)
  @Matches(/^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+(?:[ '\-][A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+)*$/, { message: 'El nombre solo puede tener letras' })
  nombre: string;

  @IsString()
  @MaxLength(50)
  @Matches(/^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+(?:[ '\-][A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+)*$/, { message: 'El apellido solo puede tener letras' })
  apellido: string;

  @IsString()
  @Matches(/^\d{5,10}(-[0-9A-Za-z]{1,2})?$/, { message: 'El carnet debe tener de 5 a 10 numeros' })
  ci: string;

  @IsOptional()
  @IsString()
  @Matches(/^(\+591)?\s?\d{7,8}$/, { message: 'El telefono debe tener 7 u 8 numeros' })
  telefono?: string;

  @IsEmail({}, { message: 'El correo electronico no es valido' })
  email: string;

  @IsString()
  @MinLength(8, { message: 'La contrasena debe tener al menos 8 caracteres' })
  @Matches(/^(?=.*[A-Za-z])(?=.*\d).{8,72}$/, { message: 'La contrasena debe tener letras y numeros' })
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

}