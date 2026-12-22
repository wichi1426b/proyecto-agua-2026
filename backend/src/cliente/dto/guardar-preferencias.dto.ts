import { IsBoolean } from 'class-validator';

export class GuardarPreferenciasDto {
  @IsBoolean()
  correo: boolean;
}
