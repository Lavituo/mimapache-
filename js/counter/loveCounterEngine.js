/**
 * loveCounterEngine.js
 * Motor matemático exacto de calendario gregoriano y zona horaria IANA (`America/Asuncion`).
 *
 * GARANTÍAS:
 * - NO usa aproximaciones de 30 días por mes ni 365 días por año.
 * - Contempla años bisiestos reales (2024, 2028, etc.) y distinta duración de cada mes (28/29/30/31).
 * - Extrae la hora de pared oficial en la zona horaria IANA mediante `Intl.DateTimeFormat`,
 *   evitando errores por diferencias de zona horaria local del dispositivo o conversiones UTC.
 * - Calcula automáticamente hitos alcanzados/pendientes y el próximo aniversario (nunca una fecha pasada).
 */
(() => {
  'use strict';

  const MONTH_NAMES_ES = Object.freeze([
    'enero',
    'febrero',
    'marzo',
    'abril',
    'mayo',
    'junio',
    'julio',
    'agosto',
    'septiembre',
    'octubre',
    'noviembre',
    'diciembre',
  ]);

  const isLeapYear = (year) => (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;

  const daysInMonth = (year, month) => {
    if (month === 2) return isLeapYear(year) ? 29 : 28;
    if (month === 4 || month === 6 || month === 9 || month === 11) return 30;
    return 31;
  };

  /**
   * Número entero de día calendario UTC (inmune a cambios de horario de verano/DST).
   */
  const calendarDayNumber = (year, month, day) => Math.floor(Date.UTC(year, month - 1, day) / 86400000);

  /**
   * Suma `offsetDays` días exactos a una fecha calendario (year, month, day).
   */
  const addCalendarDays = (year, month, day, offsetDays) => {
    const d = new Date(Date.UTC(year, month - 1, day + offsetDays));
    return {
      year: d.getUTCFullYear(),
      month: d.getUTCMonth() + 1,
      day: d.getUTCDate(),
    };
  };

  const formatDateEs = ({ year, month, day }) => `${day} de ${MONTH_NAMES_ES[month - 1] || ''} de ${year}`;

  /**
   * Obtiene los componentes de fecha y hora reales en la zona horaria IANA objetivo
   * para un timestamp UTC dado.
   */
  const getZonedComponents = (epochMs, timeZone = 'America/Asuncion') => {
    try {
      const formatter = new Intl.DateTimeFormat('en-US', {
        timeZone,
        hour12: false,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });

      const parts = formatter.formatToParts(new Date(epochMs));
      const values = {};
      for (let i = 0; i < parts.length; i += 1) {
        const p = parts[i];
        if (p.type !== 'literal') {
          values[p.type] = Number(p.value);
        }
      }

      return {
        year: values.year,
        month: values.month,
        day: values.day,
        hour: values.hour === 24 ? 0 : values.hour,
        minute: values.minute,
        second: values.second,
      };
    } catch {
      // Respaldo seguro en UTC-3 (Paraguay) si el entorno careciera de datos IANA completos
      const d = new Date(epochMs - 3 * 3600 * 1000);
      return {
        year: d.getUTCFullYear(),
        month: d.getUTCMonth() + 1,
        day: d.getUTCDate(),
        hour: d.getUTCHours(),
        minute: d.getUTCMinutes(),
        second: d.getUTCSeconds(),
      };
    }
  };

  const compareZoned = (a, b) => {
    const fields = ['year', 'month', 'day', 'hour', 'minute', 'second'];
    for (let i = 0; i < fields.length; i += 1) {
      const k = fields[i];
      if ((a[k] || 0) !== (b[k] || 0)) {
        return (a[k] || 0) - (b[k] || 0);
      }
    }
    return 0;
  };

  /**
   * Calcula la diferencia exacta de calendario (años, meses, días, horas, minutos, segundos)
   * entre `start` y `now` expresados como fechas de pared en la misma zona horaria.
   */
  const calculateCalendarDiff = (start, now) => {
    if (compareZoned(now, start) <= 0) {
      return {
        years: 0,
        months: 0,
        days: 0,
        hours: 0,
        minutes: 0,
        seconds: 0,
        totalDays: 0,
      };
    }

    let seconds = (now.second || 0) - (start.second || 0);
    let borrowMinute = 0;
    if (seconds < 0) {
      seconds += 60;
      borrowMinute = 1;
    }

    let minutes = (now.minute || 0) - (start.minute || 0) - borrowMinute;
    let borrowHour = 0;
    if (minutes < 0) {
      minutes += 60;
      borrowHour = 1;
    }

    let hours = (now.hour || 0) - (start.hour || 0) - borrowHour;
    let borrowDay = 0;
    if (hours < 0) {
      hours += 24;
      borrowDay = 1;
    }

    // Ajustar fecha efectiva si se tomó prestado un día al restar horas
    let effYear = now.year;
    let effMonth = now.month;
    let effDay = now.day - borrowDay;
    if (effDay < 1) {
      effMonth -= 1;
      if (effMonth < 1) {
        effMonth = 12;
        effYear -= 1;
      }
      effDay = daysInMonth(effYear, effMonth);
    }

    let years = effYear - start.year;
    let months = effMonth - start.month;
    let days = effDay - start.day;

    if (days < 0) {
      months -= 1;
      let prevMonth = effMonth - 1;
      let prevYear = effYear;
      if (prevMonth < 1) {
        prevMonth = 12;
        prevYear -= 1;
      }
      const prevMonthLen = daysInMonth(prevYear, prevMonth);
      // Anclar correctamente cuando el día de inicio supera la duración del mes previo
      const clampedStartDay = Math.min(start.day, prevMonthLen);
      days = effDay + (prevMonthLen - clampedStartDay);
    }

    if (months < 0) {
      months += 12;
      years -= 1;
    }

    const totalDays = Math.max(
      0,
      calendarDayNumber(effYear, effMonth, effDay) - calendarDayNumber(start.year, start.month, start.day)
    );

    return {
      years: Math.max(0, years),
      months: Math.max(0, months),
      days: Math.max(0, days),
      hours,
      minutes,
      seconds,
      totalDays,
    };
  };

  /**
   * Calcula el próximo aniversario real en la zona horaria objetivo (jamás devuelve una fecha pasada).
   */
  const calculateNextAnniversary = (start, now) => {
    const todayNum = calendarDayNumber(now.year, now.month, now.day);
    let targetYear = Math.max(start.year + 1, now.year);

    const clampDay = (y) => Math.min(start.day, daysInMonth(y, start.month));
    let candidateDay = clampDay(targetYear);
    let candidateNum = calendarDayNumber(targetYear, start.month, candidateDay);

    // Si la fecha de este año ya pasó, avanzar automáticamente al año siguiente
    if (candidateNum < todayNum) {
      targetYear += 1;
      candidateDay = clampDay(targetYear);
      candidateNum = calendarDayNumber(targetYear, start.month, candidateDay);
    }

    const daysRemaining = Math.max(0, candidateNum - todayNum);
    const anniversaryNumber = targetYear - start.year;
    const targetDate = { year: targetYear, month: start.month, day: candidateDay };

    return {
      anniversaryNumber,
      targetDate,
      formattedDate: formatDateEs(targetDate),
      daysRemaining,
      isToday: daysRemaining === 0,
    };
  };

  /**
   * Evalúa automáticamente qué hitos (en días y aniversarios) ya fueron alcanzados
   * y cuáles siguen pendientes, sin marcar jamás un hito futuro como completado.
   */
  const evaluateMilestones = (config, elapsed, now) => {
    const start = config.relationshipStart;
    const todayNum = calendarDayNumber(now.year, now.month, now.day);
    const results = [];

    // 1. Hitos por cantidad exacta de días calendario
    (config.dayMilestones || []).forEach((m) => {
      const targetDate = addCalendarDays(start.year, start.month, start.day, m.days);
      const reached = elapsed.totalDays >= m.days;
      const daysRemaining = Math.max(0, m.days - elapsed.totalDays);

      results.push({
        id: m.id,
        kind: 'days',
        sortOrder: m.days,
        label: m.label,
        note: m.note || '',
        reached,
        daysRemaining,
        targetDate,
        formattedDate: formatDateEs(targetDate),
      });
    });

    // 2. Aniversarios anuales destacados (incluyendo siempre el próximo aniversario si no estaba listado)
    const nextAnniv = calculateNextAnniversary(start, now);
    const yearSet = new Set(config.featuredAnniversaryYears || [1, 3, 5]);
    yearSet.add(nextAnniv.anniversaryNumber);

    Array.from(yearSet)
      .filter((y) => y >= 1)
      .sort((a, b) => a - b)
      .forEach((annivYears) => {
        const targetYear = start.year + annivYears;
        const targetDay = Math.min(start.day, daysInMonth(targetYear, start.month));
        const targetDate = { year: targetYear, month: start.month, day: targetDay };
        const targetNum = calendarDayNumber(targetYear, start.month, targetDay);
        const startNum = calendarDayNumber(start.year, start.month, start.day);
        const reached = todayNum >= targetNum;
        const daysRemaining = Math.max(0, targetNum - todayNum);

        results.push({
          id: `anniversary-${annivYears}`,
          kind: 'anniversary',
          sortOrder: targetNum - startNum,
          label: `${annivYears}.º Aniversario`,
          note: `${annivYears} ${annivYears === 1 ? 'año' : 'años'} de nuestra historia`,
          reached,
          daysRemaining,
          targetDate,
          formattedDate: formatDateEs(targetDate),
        });
      });

    return results.sort((a, b) => a.sortOrder - b.sortOrder);
  };

  /**
   * Snapshot completo para cualquier instante UTC (`epochMs`), útil tanto en vivo como en pruebas.
   */
  const computeSnapshot = (config, epochMs = Date.now()) => {
    const tz = config.timeZone || 'America/Asuncion';
    const nowZoned = getZonedComponents(epochMs, tz);
    const elapsed = calculateCalendarDiff(config.relationshipStart, nowZoned);
    const nextAnniversary = calculateNextAnniversary(config.relationshipStart, nowZoned);
    const milestones = evaluateMilestones(config, elapsed, nowZoned);

    return {
      timeZone: tz,
      nowZoned,
      elapsed,
      nextAnniversary,
      milestones,
    };
  };

  window.loveCounterEngine = Object.freeze({
    isLeapYear,
    daysInMonth,
    calendarDayNumber,
    addCalendarDays,
    formatDateEs,
    getZonedComponents,
    calculateCalendarDiff,
    calculateNextAnniversary,
    evaluateMilestones,
    computeSnapshot,
  });
})();
