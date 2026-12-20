import {
  Controller, Get, Res, UseGuards
} from '@nestjs/common';
import type { Response } from 'express';
import { ReportesService } from './reportes.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { RolUsuario } from '../usuarios/entities/usuario.entity';

@Controller('reportes')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ReportesController {

  constructor(private readonly reportesService: ReportesService) {}

  @Get('pdf/general')
  @Roles(RolUsuario.ADMINISTRADOR, RolUsuario.OPERADOR)
  generarPDFGeneral(@Res() res: Response) {
    return this.reportesService.generarPDFGeneral(res);
  }

  @Get('pdf/calidad')
  @Roles(RolUsuario.ADMINISTRADOR, RolUsuario.OPERADOR)
  generarPDFCalidad(@Res() res: Response) {
    return this.reportesService.generarPDFCalidad(res);
  }

  @Get('excel/general')
  @Roles(RolUsuario.ADMINISTRADOR, RolUsuario.OPERADOR)
  generarExcelGeneral(@Res() res: Response) {
    return this.reportesService.generarExcelGeneral(res);
  }

  @Get('excel/alertas')
  @Roles(RolUsuario.ADMINISTRADOR, RolUsuario.OPERADOR)
  generarExcelAlertas(@Res() res: Response) {
    return this.reportesService.generarExcelAlertas(res);
  }
}