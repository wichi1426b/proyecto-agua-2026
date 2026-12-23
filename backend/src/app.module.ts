import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from './auth/auth.module';
import { UsuariosModule } from './usuarios/usuarios.module';
import { TanquesModule } from './tanques/tanques.module';
import { ZonasModule } from './zonas/zonas.module';
import { DomiciliosModule } from './domicilios/domicilios.module';
import { AlertasModule } from './alertas/alertas.module';
import { IotModule } from './iot/iot.module';
import { WebsocketModule } from './websocket/websocket.module';
import { ReportesModule } from './reportes/reportes.module';
import { CalidadModule } from './calidad/calidad.module';
import { PrediccionModule } from './prediccion/prediccion.module';
import { RedModule } from './red/red.module';
import { AuditoriaModule } from './auditoria/auditoria.module';
import { ConfiguracionModule } from './configuracion/configuracion.module';
import { SerialModule } from './serial/serial.module';
import { ClienteModule } from './cliente/cliente.module';
import { IntegridadModule } from './integridad/integridad.module';
import { SimulacionModule } from './simulacion/simulacion.module';
import { AppController } from './app.controller';
import { AppService } from './app.service';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: (configService: ConfigService) => ({
        type: 'mysql',
        host: configService.get<string>('DB_HOST'),
        port: configService.get<number>('DB_PORT'),
        username: configService.get<string>('DB_USERNAME'),
        password: configService.get<string>('DB_PASSWORD'),
        database: configService.get<string>('DB_DATABASE'),
        entities: [__dirname + '/**/*.entity{.ts,.js}'],
        // En produccion NO se sincroniza el esquema automaticamente.
        // Fuerza con DB_SYNCHRONIZE=true/false; por defecto solo fuera de produccion.
        synchronize: configService.get<string>('DB_SYNCHRONIZE') !== undefined
          ? configService.get<string>('DB_SYNCHRONIZE') === 'true'
          : configService.get<string>('NODE_ENV') !== 'production',
        // Bases en la nube (Aiven, Railway, etc.) suelen exigir SSL: DB_SSL=true
        ssl: configService.get<string>('DB_SSL') === 'true'
          ? { rejectUnauthorized: false }
          : undefined,
        logging: false,
        charset: 'utf8mb4',
      }),
      inject: [ConfigService],
    }),
    AuthModule,
    UsuariosModule,
    TanquesModule,
    ZonasModule,
    DomiciliosModule,
    AlertasModule,
    IotModule,
    WebsocketModule,
    ReportesModule,
    CalidadModule,
    PrediccionModule,
    RedModule,
    AuditoriaModule,
    ConfiguracionModule,
    SerialModule,
    ClienteModule,
    IntegridadModule,
    SimulacionModule,
  ],
  controllers: [AppController], // expone /api/health
  providers: [AppService],
})
export class AppModule {}