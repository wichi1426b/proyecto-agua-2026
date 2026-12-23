import { IsString, IsEnum, IsOptional, MinLength, MaxLength } from 'class-validator';

export class ReportarFugaDto {
  @IsString()
  @MinLength(5, { message: 'Describe la fuga (minimo 5 caracteres)' })
  @MaxLength(200)
  descripcion: string;

  @IsOptional()
  @IsEnum(['leve', 'moderada', 'grave'])
  severidad?: 'leve' | 'moderada' | 'grave';
}
