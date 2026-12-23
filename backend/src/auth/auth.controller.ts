import {
  Controller, Post, Body, HttpCode, HttpStatus
} from '@nestjs/common';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { RegistroDto } from './dto/registro.dto';
import { ValidarCodigoDto, ActivarCodigoDto } from './dto/activar-codigo.dto';

@Controller('auth')
export class AuthController {

  constructor(private readonly authService: AuthService) {}

  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(@Body() loginDto: LoginDto) {
    return this.authService.login(loginDto);
  }

  @Post('registro')
  async registro(@Body() registroDto: RegistroDto) {
    return this.authService.registro(registroDto);
  }

  @Post('validar-codigo')
  @HttpCode(HttpStatus.OK)
  validarCodigo(@Body() dto: ValidarCodigoDto) {
    return this.authService.validarCodigo(dto.codigo);
  }

  @Post('activar-codigo')
  @HttpCode(HttpStatus.OK)
  activarCodigo(@Body() dto: ActivarCodigoDto) {
    return this.authService.activarConCodigo(dto);
  }
}
