import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface MensajeCorreo {
  para: string;
  nombre?: string;
  asunto: string;
  texto: string;
  html: string;
}

export interface ResultadoCorreo {
  estado: 'enviado' | 'simulado' | 'error';
  detalle?: string;
}

/**
 * Envia correos por la API HTTPS de Brevo (plan gratis: 300 al dia, sin tarjeta).
 * Se usa HTTPS y no SMTP porque Render gratis bloquea los puertos SMTP.
 * Sin BREVO_API_KEY y MAIL_FROM trabaja en modo simulado: solo registra el aviso.
 */
@Injectable()
export class CorreoService {
  private readonly logger = new Logger(CorreoService.name);

  constructor(private configService: ConfigService) {}

  proveedor(): 'brevo' | 'simulado' {
    return this.configService.get('BREVO_API_KEY') && this.configService.get('MAIL_FROM')
      ? 'brevo' : 'simulado';
  }

  async enviar(mensaje: MensajeCorreo): Promise<ResultadoCorreo> {
    if (this.proveedor() === 'simulado') {
      this.logger.log(`[simulado] Correo para ${mensaje.para}: ${mensaje.asunto}`);
      return { estado: 'simulado', detalle: 'Sin BREVO_API_KEY/MAIL_FROM: el correo no se envio realmente.' };
    }

    try {
      const respuesta = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
          'api-key': this.configService.get<string>('BREVO_API_KEY') as string,
          'content-type': 'application/json',
          accept: 'application/json',
        },
        body: JSON.stringify({
          sender: {
            email: this.configService.get<string>('MAIL_FROM'),
            name: this.configService.get<string>('MAIL_FROM_NAME') || 'AquaMonitor',
          },
          to: [{ email: mensaje.para, name: mensaje.nombre || mensaje.para }],
          subject: mensaje.asunto,
          textContent: mensaje.texto,
          htmlContent: mensaje.html,
        }),
        signal: AbortSignal.timeout(15000),
      });

      if (respuesta.ok) return { estado: 'enviado' };

      const cuerpo = (await respuesta.text()).slice(0, 250);
      this.logger.warn(`Brevo respondio ${respuesta.status}: ${cuerpo}`);
      return { estado: 'error', detalle: `Brevo ${respuesta.status}: ${cuerpo}` };
    } catch (error: any) {
      this.logger.warn(`No se pudo enviar a Brevo: ${error?.message}`);
      return { estado: 'error', detalle: String(error?.message || error).slice(0, 250) };
    }
  }
}
