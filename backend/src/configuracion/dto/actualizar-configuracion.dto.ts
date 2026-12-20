import { IsString, IsOptional } from 'class-validator';

export class ActualizarConfiguracionDto {

  @IsString()
  clave: string;

  @IsString()
  valor: string;

  @IsOptional()
  @IsString()
  descripcion?: string;

  @IsOptional()
  @IsString()
  grupo?: string;
}