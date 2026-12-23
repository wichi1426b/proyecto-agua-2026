import {
  IsString, IsEmail, IsNumber,
  IsOptional, IsEnum, ValidateIf, Matches, MaxLength, IsInt, Min, Max
} from 'class-validator';
import { EstadoDomicilio } from '../entities/domicilio.entity';

export class CrearDomicilioDto {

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

  // El correo es opcional: si viene vacio se guarda vacio
  @ValidateIf((o) => o.email !== undefined && o.email !== null && o.email !== '')
  @IsEmail({}, { message: 'El correo no tiene un formato valido' })
  email?: string;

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

  // Domicilios con varios tanques (hotel, edificio): cuantos tanques nuevos crear
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(20, { message: 'Se pueden crear hasta 20 tanques por domicilio' })
  cantidadTanques?: number;
}
