import { IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';

export class AtenderAlertaDto {
  @IsOptional()
  @IsIn(['revisada', 'enviar_personal'])
  accion?: 'revisada' | 'enviar_personal';

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(30)
  dias?: number;
}
