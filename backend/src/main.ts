import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ValidationPipe } from '@nestjs/common';
import { AuthService } from './auth/auth.service';
import { ZonasService } from './zonas/zonas.service';
import { CalidadService } from './calidad/calidad.service';
import { RedService } from './red/red.service';
import { AuditoriaService } from './auditoria/auditoria.service';
import { validarOrigen } from './config/cors';
import { ConfiguracionService } from './configuracion/configuracion.service';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  app.setGlobalPrefix('api');

  app.useGlobalPipes(new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  }));

  app.enableCors({
    origin: validarOrigen,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    credentials: true,
  });

  const authService = app.get(AuthService);
  await authService.crearAdminInicial();
  await authService.asignarCodigosFaltantes();

  const zonasService = app.get(ZonasService);
  await zonasService.inicializarZonas();

  const calidadService = app.get(CalidadService);
  await calidadService.inicializarDatosDemo();

  const redService = app.get(RedService);
  await redService.inicializarDatosDemo();

  const auditoriaService = app.get(AuditoriaService);
  await auditoriaService.inicializarDatosDemo();

  const configuracionService = app.get(ConfiguracionService);
  await configuracionService.inicializarConfiguracion();

  const port = process.env.PORT || 3000;
  await app.listen(port);
  console.log(`AquaMonitor API corriendo en: http://localhost:${port}/api`);
}

bootstrap();