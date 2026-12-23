import {
  IsString, IsEnum, IsOptional, IsInt, IsBoolean, IsIn, MaxLength, Min, Matches, MinLength
} from 'class-validator';
import {
  TipoDispositivo, EstadoDispositivo
} from '../entities/dispositivo.entity';

export class CrearDispositivoDto {
  @IsString()
  @MinLength(3, { message: 'El nombre debe tener al menos 3 caracteres' })
  @MaxLength(150)
  nombre: string;

  @IsEnum(TipoDispositivo)
  tipo: TipoDispositivo;

  // Tanque que vigila (opcional para el gateway)
  @IsOptional()
  @IsInt()
  @Min(1)
  tanqueId?: number;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  zona?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  @Matches(/^(\d{1,3}(\.\d{1,3}){3}|COM\d{1,3}|\/dev\/tty\w+)$/i, {
    message: 'Escribe una IP valida (192.168.1.50) o un puerto serial (COM3)',
  })
  ip?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  @Matches(/^v?\d+(\.\d+){0,2}$/i, { message: 'La version debe verse asi: v1.0 o 2.1.4' })
  version?: string;

  @IsOptional()
  @IsEnum(EstadoDispositivo)
  estado?: EstadoDispositivo;

  // true = lecturas ficticias de prueba (el prototipo aun no esta instalado)
  @IsOptional()
  @IsBoolean()
  esPrueba?: boolean;

  // Que tipo de lecturas ficticias genera: normal, bajo (nivel minimo) o critico
  @IsOptional()
  @IsIn(['normal', 'bajo', 'critico'])
  perfilPrueba?: string;
}

export class ActualizarDispositivoDto {
  @IsOptional()
  @IsString()
  @MaxLength(150)
  nombre?: string;

  @IsOptional()
  @IsEnum(TipoDispositivo)
  tipo?: TipoDispositivo;

  @IsOptional()
  @IsInt()
  @Min(0)
  tanqueId?: number;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  zona?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  @Matches(/^(\d{1,3}(\.\d{1,3}){3}|COM\d{1,3}|\/dev\/tty\w+)$/i, {
    message: 'Escribe una IP valida (192.168.1.50) o un puerto serial (COM3)',
  })
  ip?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  @Matches(/^v?\d+(\.\d+){0,2}$/i, { message: 'La version debe verse asi: v1.0 o 2.1.4' })
  version?: string;

  @IsOptional()
  @IsEnum(EstadoDispositivo)
  estado?: EstadoDispositivo;

  // true = lecturas ficticias de prueba (el prototipo aun no esta instalado)
  @IsOptional()
  @IsBoolean()
  esPrueba?: boolean;

  // Que tipo de lecturas ficticias genera: normal, bajo (nivel minimo) o critico
  @IsOptional()
  @IsIn(['normal', 'bajo', 'critico'])
  perfilPrueba?: string;
}
