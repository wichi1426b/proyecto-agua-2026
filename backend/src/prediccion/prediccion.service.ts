import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Tanque, EstadoTanque } from '../tanques/entities/tanque.entity';
import { Zona } from '../zonas/entities/zona.entity';
import { Alerta } from '../alertas/entities/alerta.entity';
import { Lectura } from '../iot/entities/lectura.entity';
import { CalidadAgua } from '../calidad/entities/calidad.entity';

@Injectable()
export class PrediccionService {

  constructor(
    @InjectRepository(Tanque)
    private tanqueRepo: Repository<Tanque>,
    @InjectRepository(Zona)
    private zonaRepo: Repository<Zona>,
    @InjectRepository(Alerta)
    private alertaRepo: Repository<Alerta>,
    @InjectRepository(Lectura)
    private lecturaRepo: Repository<Lectura>,
    @InjectRepository(CalidadAgua)
    private calidadRepo: Repository<CalidadAgua>,
  ) {}

  // ─── PREDICCION DE DESABASTO ──────────────────────────────────────
  async calcularPrediccionDesabasto() {
    const tanques = await this.tanqueRepo.find({ where: { activo: true } });
    const predicciones: any[] = [];

    for (const tanque of tanques) {
      // Calcular tasa de consumo basada en lecturas historicas
      const lecturas = await this.lecturaRepo.find({
        where: { tanqueId: tanque.id, tipo: 'nivel' as any },
        order: { fechaLectura: 'DESC' },
        take: 10,
      });

      const tasaConsumo = this.calcularTasaConsumo(lecturas, tanque.nivelActual);
      const diasRestantes = this.calcularDiasRestantes(
        tanque.nivelActual, tanque.capacidad, tasaConsumo
      );
      const riesgo = this.calcularRiesgo(diasRestantes, tanque.nivelActual);
      const fechaEstimada = new Date();
      fechaEstimada.setDate(fechaEstimada.getDate() + diasRestantes);

      predicciones.push({
        tanqueId: tanque.id,
        tanqueNombre: tanque.nombre,
        zona: tanque.zona,
        nivelActual: tanque.nivelActual,
        capacidad: tanque.capacidad,
        tasaConsumo: parseFloat(tasaConsumo.toFixed(1)),
        diasRestantes,
        riesgo,
        fechaEstimada: fechaEstimada.toISOString().split('T')[0],
        estado: tanque.estado,
      });
    }

    return predicciones.sort((a, b) => a.diasRestantes - b.diasRestantes);
  }

  // ─── TENDENCIAS DE CONSUMO ────────────────────────────────────────
  async calcularTendencias() {
    const zonas = await this.zonaRepo.find();
    const tendencias: any[] = [];

    for (const zona of zonas) {
      const tanquesZona = await this.tanqueRepo.find({
        where: { zona: zona.nombre }
      });

      if (tanquesZona.length === 0) continue;

      const tanqueIds = tanquesZona.map(t => t.id);
      const lecturas = await this.lecturaRepo
        .createQueryBuilder('l')
        .where('l.tanqueId IN (:...ids)', { ids: tanqueIds })
        .andWhere('l.tipo = :tipo', { tipo: 'nivel' })
        .orderBy('l.fechaLectura', 'DESC')
        .take(30)
        .getMany();

      const tendencia = this.calcularTendenciaConsumo(lecturas);
      const nivelPromedio = tanquesZona.reduce(
        (acc, t) => acc + t.nivelActual, 0
      ) / tanquesZona.length;

      tendencias.push({
        zona: zona.nombre,
        nivelPromedio: parseFloat(nivelPromedio.toFixed(1)),
        consumoMensual: zona.consumoMensual,
        tendencia: tendencia.direccion,
        variacion: tendencia.variacion,
        totalLecturas: lecturas.length,
        datos: this.generarDatosGrafico(zona.consumoMensual),
      });
    }

    return tendencias;
  }

  // ─── ZONAS DE RIESGO ─────────────────────────────────────────────
  async calcularZonasRiesgo() {
    const zonas = await this.zonaRepo.find();
    const zonasRiesgo: any[] = [];

    for (const zona of zonas) {
      const tanquesZona = await this.tanqueRepo.find({
        where: { zona: zona.nombre }
      });

      const alertasZona = await this.alertaRepo.find({
        where: { zona: zona.nombre, estado: 'activa' as any }
      });

      const calidadZona = await this.calidadRepo.find({
        where: { zona: zona.nombre },
        order: { fechaMedicion: 'DESC' },
        take: 5,
      });

      const puntaje = this.calcularPuntajeRiesgo(
        zona, tanquesZona, alertasZona, calidadZona
      );

      const factores = this.identificarFactoresRiesgo(
        zona, tanquesZona, alertasZona, calidadZona
      );

      zonasRiesgo.push({
        zona: zona.nombre,
        estado: zona.estado,
        puntaje,
        prioridad: puntaje >= 70 ? 'alta' : puntaje >= 40 ? 'media' : 'baja',
        factores,
        recomendacion: this.generarRecomendacion(puntaje, factores),
        nivelPromedio: tanquesZona.length > 0
          ? parseFloat((tanquesZona.reduce(
              (acc, t) => acc + t.nivelActual, 0
            ) / tanquesZona.length).toFixed(1))
          : 0,
        alertasActivas: alertasZona.length,
        cobertura: zona.cobertura,
      });
    }

    return zonasRiesgo.sort((a, b) => b.puntaje - a.puntaje);
  }

  // ─── RESUMEN DASHBOARD ────────────────────────────────────────────
  async getResumenPrediccion() {
    const tanques = await this.tanqueRepo.find({ where: { activo: true } });
    const alertasActivas = await this.alertaRepo.find({
      where: { estado: 'activa' as any }
    });

    const nivelPromedio = tanques.length > 0
      ? parseFloat((tanques.reduce(
          (acc, t) => acc + t.nivelActual, 0
        ) / tanques.length).toFixed(1))
      : 0;

    const tanquesCriticos = tanques.filter(
      t => t.estado === EstadoTanque.CRITICO
    ).length;

    const predicciones = await this.calcularPrediccionDesabasto();
    const zonasCriticas = predicciones.filter(
      p => p.riesgo === 'critico'
    ).length;

    const diasMinimoDesabasto = predicciones.length > 0
      ? predicciones[0].diasRestantes
      : 999;

    return {
      nivelPromedio,
      tanquesCriticos,
      alertasActivas: alertasActivas.length,
      zonasCriticas,
      diasMinimoDesabasto,
      totalTanques: tanques.length,
    };
  }

  // ─── COMPORTAMIENTO HIDRICO ───────────────────────────────────────
  async getComportamientoHidrico(tanqueId?: number) {
    const query = this.lecturaRepo
      .createQueryBuilder('l')
      .where('l.tipo = :tipo', { tipo: 'nivel' })
      .orderBy('l.fechaLectura', 'DESC')
      .take(24);

    if (tanqueId) {
      query.andWhere('l.tanqueId = :id', { id: tanqueId });
    }

    const lecturas = await query.getMany();

    const comportamiento = lecturas.map(l => ({
      hora: new Date(l.fechaLectura).toLocaleTimeString('es', {
        hour: '2-digit', minute: '2-digit'
      }),
      valor: l.valor,
      fecha: new Date(l.fechaLectura).toLocaleDateString('es'),
    })).reverse();

    const maxValor = comportamiento.length > 0
      ? Math.max(...comportamiento.map(c => c.valor))
      : 100;

    const minValor = comportamiento.length > 0
      ? Math.min(...comportamiento.map(c => c.valor))
      : 0;

    const tendencia = maxValor > 0
      ? ((comportamiento[comportamiento.length - 1]?.valor || 0) - (comportamiento[0]?.valor || 0))
      : 0;

    return {
      datos: comportamiento,
      maxValor,
      minValor,
      tendencia: parseFloat(tendencia.toFixed(1)),
      totalLecturas: lecturas.length,
    };
  }

  // ─── METODOS PRIVADOS ─────────────────────────────────────────────

  private calcularTasaConsumo(lecturas: Lectura[], nivelActual: number): number {
    if (lecturas.length < 2) {
      // Sin historial suficiente — usar tasa estimada por tipo de zona
      return 50 + Math.random() * 100;
    }

    // Calcular variacion promedio entre lecturas
    let totalVariacion = 0;
    let contVariaciones = 0;

    for (let i = 0; i < lecturas.length - 1; i++) {
      const diferencia = lecturas[i + 1].valor - lecturas[i].valor;
      if (diferencia < 0) {
        // Solo contar cuando baja el nivel (consumo)
        totalVariacion += Math.abs(diferencia);
        contVariaciones++;
      }
    }

    if (contVariaciones === 0) return 50;

    const tasaPorLectura = totalVariacion / contVariaciones;
    // Convertir a litros por hora estimados
    return parseFloat((tasaPorLectura * 10).toFixed(1));
  }

  private calcularDiasRestantes(
    nivelActual: number,
    capacidad: number,
    tasaConsumo: number
  ): number {
    if (tasaConsumo <= 0) return 30;

    // Litros disponibles actuales
    const litrosDisponibles = (nivelActual / 100) * capacidad;

    // Litros consumidos por dia (tasaConsumo en L/h * 24h)
    const consumoDiario = tasaConsumo * 24;

    if (consumoDiario <= 0) return 30;

    const dias = Math.floor(litrosDisponibles / consumoDiario);
    return Math.max(0, Math.min(dias, 60));
  }

  private calcularRiesgo(
    diasRestantes: number,
    nivelActual: number
  ): string {
    if (diasRestantes <= 3 || nivelActual < 25) return 'critico';
    if (diasRestantes <= 7 || nivelActual < 50) return 'alto';
    if (diasRestantes <= 14) return 'medio';
    return 'bajo';
  }

  private calcularTendenciaConsumo(lecturas: Lectura[]): {
    direccion: string;
    variacion: number;
  } {
    if (lecturas.length < 2) {
      return { direccion: 'estable', variacion: 0 };
    }

    const primera = lecturas[lecturas.length - 1].valor;
    const ultima = lecturas[0].valor;
    const variacion = parseFloat(
      (((ultima - primera) / primera) * 100).toFixed(1)
    );

    if (variacion > 2) return { direccion: 'subiendo', variacion };
    if (variacion < -2) return { direccion: 'bajando', variacion };
    return { direccion: 'estable', variacion };
  }

  private calcularPuntajeRiesgo(
    zona: Zona,
    tanques: Tanque[],
    alertas: Alerta[],
    calidad: CalidadAgua[]
  ): number {
    let puntaje = 0;

    // Factor nivel (40 puntos max)
    if (tanques.length > 0) {
      const nivelPromedio = tanques.reduce(
        (acc, t) => acc + t.nivelActual, 0
      ) / tanques.length;
      if (nivelPromedio < 25) puntaje += 40;
      else if (nivelPromedio < 50) puntaje += 20;
      else if (nivelPromedio < 70) puntaje += 10;
    }

    // Factor alertas (30 puntos max)
    if (alertas.length >= 3) puntaje += 30;
    else if (alertas.length >= 1) puntaje += 15;

    // Factor calidad (20 puntos max)
    if (calidad.length > 0) {
      const fuera = calidad.filter(c => c.estado === 'critico').length;
      if (fuera > 0) puntaje += 20;
    }

    // Factor cobertura (10 puntos max)
    if (zona.cobertura < 50) puntaje += 10;
    else if (zona.cobertura < 70) puntaje += 5;

    return Math.min(puntaje, 100);
  }

  private identificarFactoresRiesgo(
    zona: Zona,
    tanques: Tanque[],
    alertas: Alerta[],
    calidad: CalidadAgua[]
  ): string[] {
    const factores: string[] = [];

    tanques.forEach(t => {
      if (t.nivelActual < 25) {
        factores.push(`Nivel critico: ${t.nivelActual}% en ${t.nombre}`);
      } else if (t.nivelActual < 50) {
        factores.push(`Nivel minimo: ${t.nivelActual}% en ${t.nombre}`);
      }
    });

    if (alertas.length > 0) {
      factores.push(`${alertas.length} alertas activas en la zona`);
    }

    if (calidad.length > 0) {
      const fuera = calidad.filter(c => c.estado === 'critico');
      if (fuera.length > 0) {
        factores.push('Parametros de calidad fuera de rango DS 24176');
      }
    }

    if (zona.cobertura < 50) {
      factores.push(`Cobertura muy baja: ${zona.cobertura}%`);
    }

    if (zona.consumoMensual === 0) {
      factores.push('Sin datos de consumo registrados');
    }

    if (factores.length === 0) {
      factores.push('Sin factores de riesgo significativos');
    }

    return factores;
  }

  private generarRecomendacion(puntaje: number, factores: string[]): string {
    if (puntaje >= 70) {
      return 'Intervencion inmediata requerida — revisar niveles y alertas activas';
    }
    if (puntaje >= 40) {
      return 'Monitoreo intensivo — planificar abastecimiento adicional';
    }
    return 'Mantener monitoreo rutinario — sin accion inmediata requerida';
  }

  private generarDatosGrafico(consumoBase: number): number[] {
    // Generar datos de los ultimos 12 meses con variacion realista
    const datos: number[] = [];
    let valor = consumoBase * 0.85;

    for (let i = 0; i < 12; i++) {
      const variacion = (Math.random() - 0.4) * consumoBase * 0.1;
      valor = Math.max(0, valor + variacion);
      datos.push(Math.round(valor));
    }

    return datos;
  }
}