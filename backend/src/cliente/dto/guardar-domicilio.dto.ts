import {
  IsString, IsNumber, IsOptional, IsNotEmpty, MaxLength, Min, Max
} from 'class-validator';

export class GuardarDomicilioDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  zona: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  direccion: string;

  @IsOptional()
  @IsNumber()
  @Min(-90) @Max(90)
  latitud?: number;

  @IsOptional()
  @IsNumber()
  @Min(-180) @Max(180)
  longitud?: number;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  telefono?: string;
}
