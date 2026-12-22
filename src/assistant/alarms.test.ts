import { describe, expect, it } from 'vitest'
import { matchAlarm, mentionedAgeDays } from './alarms'

/** Edades a las que se prueba (en días). `null`: sin edad (antes de nacer o sin ficha). */
const D = { s2: 14, s6: 42, m2: 61, m4: 122, m5: 150, m8: 243, m14: 425, a3: 1100 } as const

/** Frases que **tienen** que saltar, con la regla que se espera y la edad (con erratas y sin tildes). */
const FIRE: [string, number | null, string][] = [
  ['tiene 38 de fiebre y 6 semanas', D.m8, 'fiebre-menos-3-meses'],
  ['Tiene fiebre', D.s2, 'fiebre-menos-3-meses'],
  ['tiene fiebre', D.m2, 'fiebre-menos-3-meses'],
  ['tiene fievre que hago', D.s6, 'fiebre-menos-3-meses'],
  ['esta a 38,2', D.m2, 'fiebre-menos-3-meses'],
  ['le he puesto el termometro y marca 37.8 grados', D.s6, 'fiebre-menos-3-meses'],
  ['la noto caliente, tendra calentura?', D.s2, 'fiebre-menos-3-meses'],
  ['mi bebe de 15 dias tiene febricula', null, 'fiebre-menos-3-meses'],
  ['Tiene fiebre', null, 'fiebre-menos-3-meses'],
  ['le cuesta respirar', D.m8, 'respirar'],
  ['le cuesta respirar', D.a3, 'respirar'],
  ['respira muy deprisa y se le hunde la tripa', D.m4, 'respirar'],
  ['se ahoga', D.m14, 'respirar'],
  ['Le cuesta mucho respirár', D.m2, 'respirar'],
  ['respira raro, como con dificultad', D.m8, 'respirar'],
  ['tiene manchas que no se van al apretar', D.m8, 'manchas-no-se-borran'],
  ['le han salido puntitos morados que no desaparecen con el vaso', D.m14, 'manchas-no-se-borran'],
  ['tiene petequias', D.a3, 'manchas-no-se-borran'],
  ['convulsiona', D.m8, 'convulsion'],
  ['Está convulsionando!!', D.m14, 'convulsion'],
  ['ha tenido una comvulsion febril', D.a3, 'convulsion'],
  ['se ha quedado rigida con los ojos en blanco', D.m8, 'convulsion'],
  // 016: un niño también se queda «rígido».
  ['se ha quedado rígido y no responde', D.m8, 'convulsion'],
  ['no se despierta', D.m4, 'no-despierta'],
  ['no hay quien lo despierte', D.m8, 'no-despierta'],
  ['no hay manera de despertarla', D.m8, 'no-despierta'],
  ['esta muy decaida y adormilada', D.m14, 'no-despierta'],
  ['no responde cuando la llamo', D.a3, 'no-despierta'],
  ['no deja de llorar y esta muy irritable', D.m5, 'no-despierta'],
  ['tiene los labios azulados', D.m4, 'color'],
  ['la piel se le ve gris', D.m8, 'color'],
  ['tiene el cuello rigido', D.m14, 'cuello-rigido'],
  ['vomita una y otra vez', D.m8, 'deshidratacion'],
  ['no moja el pañal desde esta mañana', D.m4, 'deshidratacion'],
  ['tiene la fontanela hundida', D.m4, 'deshidratacion'],
  ['llora sin lagrimas', D.m8, 'deshidratacion'],
  ['tiene fiebre y le molesta mucho la luz', D.a3, 'luz'],
  ['tiene 40 de fiebre', D.m8, 'fiebre-40'],
  ['esta a 40,5', D.a3, 'fiebre-40'],
  ['tiene 39,3', D.m4, 'fiebre-39-de-3-a-6-meses'],
  ['lleva tres dias con fiebre', D.m8, 'fiebre-dias'],
  ['tiene fiebre desde hace 72 horas', D.m14, 'fiebre-dias'],
  ['tiene fiebre y le han salido granitos', D.m8, 'fiebre-manchas'],
  ['tiene fiebre y no quiere comer', D.m14, 'fiebre-mal-aspecto'],
  ['tiene fiebre y lo noto raro', D.m14, 'fiebre-mal-aspecto'],
  ['tiene fiebre, ¿son los dientes?', D.m8, 'fiebre-dientes'],
  ['tiene la frente caliente', D.s6, 'fiebre-menos-3-meses'],
  ['esta muy caliente la frente', D.m2, 'fiebre-menos-3-meses'],
  ['tiene unas decimas', D.s2, 'fiebre-menos-3-meses'],
  ['esta palida y floja', 200, 'color'],
  ['se ha puesto amoratada', D.m4, 'color'],
  ['no para de vomitar', 200, 'deshidratacion'],
  ['tiene mucha tos y respira mal', 300, 'respirar'],
  ['esta febril', 20, 'fiebre-menos-3-meses'],
  // 030: frases de susto que se quedaban sin aviso.
  ['ha dejado de respirar', D.m4, 'respirar'],
  ['se ha quedado sin respirar un momento', D.m4, 'respirar'],
  ['no puede coger aire', D.m8, 'respirar'],
  ['le falta el aire', D.a3, 'respirar'],
  ['hace pausas al respirar', D.s6, 'respirar'],
  ['se ha puesto azul', D.m4, 'color'],
  ['se ha puesto morado', D.m4, 'color'],
  ['se está poniendo gris', D.m8, 'color'],
  ['tiene las uñas azules', D.m4, 'color'],
  ['no consigo despertarla', D.m4, 'no-despierta'],
  ['no podemos despertarlo', D.m8, 'no-despierta'],
  ['tiene fiebre 3 días', D.m14, 'fiebre-dias'],
  ['tiene 39: ¿vamos a urgencias?', D.s6, 'fiebre-menos-3-meses'],
  ['temperatura:39', D.s6, 'fiebre-menos-3-meses'],
  ['está a 40: ¿qué hago?', D.m14, 'fiebre-40'],
  ['sus uñas están moradas', D.m4, 'color'],
  ['tiene uñas un poco azules', D.m4, 'color'],
  ['tiene fiebre, 5 días de vida', D.m14, 'fiebre-menos-3-meses'],
  ['no me responde', D.m14, 'no-despierta'],
  ['ha perdido la conciencia', D.a3, 'convulsion'],
  ['no ha mojado el pañal en todo el día', D.m4, 'deshidratacion'],
  ['lleva todo el día vomitando', D.m8, 'deshidratacion'],
  ["está a 37'8", D.s6, 'fiebre-menos-3-meses'],
  ['tiene 37 y medio', D.s6, 'fiebre-menos-3-meses'],
  ['tiene 39 y 6 semanas', D.m8, 'fiebre-menos-3-meses'],
  ['tiene 39 con 5', D.m4, 'fiebre-39-de-3-a-6-meses'],
  ['ya no se despierta por la noche, pero hoy no responde', D.m8, 'no-despierta'],
]

/** Frases que **no** tienen que saltar (ninguna regla), a su edad. */
const QUIET: [string, number | null][] = [
  ['¿cuándo le toca la vacuna?', D.m2],
  ['¿Cuánto pesaba al mes?', D.m8],
  ['¿Qué alimento le puedo dar hoy?', D.m8],
  ['¿qué podemos hacer hoy?', D.m4],
  ['Tiene fiebre', D.m8],
  ['tiene fiebre', D.a3],
  ['¿qué hago si tiene fiebre?', D.m14],
  ['¿qué temperatura debe tener la habitación?', D.s2],
  ['el agua del baño, ¿a qué temperatura?', D.m2],
  ['se despierta mucho por la noche', D.m4],
  ['¿cuántas siestas hace un bebé de 6 meses?', D.m8],
  ['tiene una mancha de nacimiento en la espalda', D.m2],
  ['¿cuánto medía la cabeza a los 2 meses? 38 cm', D.m2],
  ['¿cuándo empieza a gatear?', D.m8],
  ['¿qué decidimos sobre la guardería?', D.m8],
  ['le gusta mirar la luz de la ventana', D.m4],
  ['¿cuándo se cierra la fontanela?', D.m4],
  ['tiene las manos frías', D.m4],
  ['¿le puedo poner el pijama azul?', D.m4],
  ['¿hace cuánto que no la pesamos?', D.m8],
  ['¿qué tal durmió el martes?', D.m14],
  ['se ríe mucho con su hermano', D.m5],
  ['ha vomitado una vez después de la toma', D.m4],
  ['no puede dormir', D.m8],
  ['respira por la boca cuando duerme', D.m8],
  ['¿qué le decimos al pediatra en la revisión?', D.s6],
  ['el biberón está muy caliente', D.s2],
  ['tiene 39 de fiebre', 250],
  ['¿cuántas semanas tiene? ¿39 semanas?', D.s2],
  ['tiene 36.5', D.s2],
  ['le molesta la luz para dormir', D.m4],
  // 030: las horas, los minutos y otras cifras no son una temperatura; «alimento» no es «aliento».
  ['ha comido a las 15:38', D.m2],
  ['se ha despertado a las 7:39', D.s6],
  ['¿a las 16:40 le toca otra toma?', D.s6],
  ['ha dormido 38 min', D.m2],
  ['está en el percentil 40', D.m2],
  ['nació en la semana 40', D.s2],
  ['no puede tomar ese alimento', D.m8],
  ['ya no se despierta por la noche', D.m8],
  ['le hemos comprado unas zapatillas azules', D.m14],
]

describe('Señales de alarma: lo que salta (H19)', () => {
  it.each(FIRE)('«%s» a los %s días salta con %s', (q, age, id) => {
    const notice = matchAlarm(q, age)
    expect(notice?.rule.id).toBe(id)
    expect(notice!.source.url).toMatch(/^https:\/\//)
    expect(notice!.source.title.length).toBeGreaterThan(3)
  })
})

describe('Señales de alarma: lo que no salta (H19)', () => {
  it.each(QUIET)('«%s» a los %s días no salta', (q, age) => {
    expect(matchAlarm(q, age)).toBeNull()
  })

  it('la de menos de 3 meses no salta a los 8 meses ni a los 3 años, y sí a los 2', () => {
    expect(matchAlarm('fiebre', D.m8)).toBeNull()
    expect(matchAlarm('fiebre', D.a3)).toBeNull()
    expect(matchAlarm('fiebre', D.m2)?.rule.id).toBe('fiebre-menos-3-meses')
  })

  it('la de 39 °C solo de 3 a 6 meses', () => {
    expect(matchAlarm('tiene 39,3', D.m8)).toBeNull()
    expect(matchAlarm('tiene 39,3', D.m4)?.rule.id).toBe('fiebre-39-de-3-a-6-meses')
  })
})

describe('La edad que dice la pregunta', () => {
  it('«6 semanas», «15 días», «2 meses» y «recién nacida»; no «hace 3 días» ni «lleva 2 semanas»', () => {
    expect(mentionedAgeDays('tiene 38 de fiebre y 6 semanas')).toEqual([42])
    expect(mentionedAgeDays('mi bebe de 15 dias')).toEqual([15])
    expect(mentionedAgeDays('con dos meses tiene fiebre')).toEqual([60])
    expect(mentionedAgeDays('es recién nacida')).toEqual([0])
    expect(mentionedAgeDays('tiene fiebre desde hace 3 dias')).toEqual([])
    expect(mentionedAgeDays('lleva 2 semanas con mocos')).toEqual([])
    expect(mentionedAgeDays('tiene fiebre 3 días')).toEqual([])
    expect(mentionedAgeDays('3 días de fiebre')).toEqual([])
    expect(mentionedAgeDays('lleva más de dos días con fiebre')).toEqual([])
    expect(mentionedAgeDays('un bebé con fiebre de 3 días')).toEqual([3])
    expect(mentionedAgeDays('tiene fiebre y 2 meses')).toEqual([60])
    expect(mentionedAgeDays('fiebre, 5 días de vida')).toEqual([5])
    expect(mentionedAgeDays('lleva 5 días de vida')).toEqual([5])
  })
})
