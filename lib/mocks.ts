// Mock content for the Figma screens (Explore, Programa, Día).
//
// Shapes follow the Supabase model (program -> months -> weeks -> days, one day =
// one workout, exercises with per-workout dosage) so swapping these for real
// queries later only touches the data source, not the screens.

export type Tag = 'salto vertical' | 'painkillers' | 'sin material' | 'gym only';

export const TAGS: Tag[] = ['salto vertical', 'painkillers', 'sin material', 'gym only'];

export interface MockExercise {
  id: string;
  title: string;
  sets: number;
  reps: string; // per set: "20 reps", "8 reps por pierna", "60 s por lado"
  restSeconds: number; // between sets; 0 = no rest screen
  dosage: string; // derived: "3 × 20 reps · 60 s descanso"
  cues: string[]; // "Claves" in the player
  tutorialLength: string; // "2:40"
  tutorialSummary: string;
}

export interface MockDay {
  id: string;
  dayNumber: number; // 1-4 within its week
  title: string;
  subtitle: string;
  description: string;
  minutes: number;
  videoLength: string;
  exercises: MockExercise[];
}

export interface MockWeek {
  id: string;
  number: number; // global within the program: Semana 1..12
  days: MockDay[];
}

export interface MockMonth {
  id: string;
  number: number;
  weeks: MockWeek[];
}

export interface MockProgram {
  id: string;
  title: string;
  subtitle: string;
  category: string; // eyebrow: "SALTO VERTICAL"
  summary: string; // card text in Explore
  description: string;
  equipment: string; // "Sin material"
  daysPerWeek: number;
  introVideoLength: string;
  priceOnce: string;
  tags: Tag[];
  months: MockMonth[];
}

// ---- Exercise + day templates ------------------------------------------------

// ex(id, title, sets, reps, rest, cues, [tutorial length, tutorial summary])
function ex(
  id: string,
  title: string,
  sets: number,
  reps: string,
  restSeconds: number,
  cues: string[],
  [tutorialLength, tutorialSummary]: [string, string]
): MockExercise {
  const dosage = `${sets} × ${reps}` + (restSeconds ? ` · ${restSeconds} s descanso` : '');
  return { id, title, sets, reps, restSeconds, dosage, cues, tutorialLength, tutorialSummary };
}

const EXERCISES: Record<string, MockExercise[]> = {
  reactive: [
    ex('box-jumps', 'Saltos al cajón', 4, '6 reps', 90,
      ['Aterriza en silencio, con las rodillas alineadas', 'Baja del cajón andando, no saltando'],
      ['3:05', 'Altura del cajón y cómo aterrizar sin impacto']),
    ex('pogo-jumps', 'Pogo jumps', 3, '20 reps', 60,
      ['Rodillas casi rectas, rebota desde el tobillo', 'Contacto con el suelo lo más corto posible'],
      ['2:40', 'Cómo rebotar desde el tobillo sin doblar las rodillas']),
    ex('bulgarian-squat', 'Sentadilla búlgara', 3, '8 reps por pierna', 90,
      ['Rodilla delantera por encima del pie', 'Baja controlado en 3 segundos'],
      ['3:30', 'Colocación del pie trasero y profundidad']),
    ex('calf-raises', 'Elevación de gemelos', 3, '15 reps', 45,
      ['Pausa de 1 s arriba', 'Baja hasta estirar el gemelo del todo'],
      ['1:50', 'Rango completo y tempo en cada repetición']),
    ex('nordic-curl', 'Nordic curl', 3, '5 reps', 120,
      ['Cadera recta durante toda la bajada', 'Frena la caída todo lo que puedas'],
      ['2:55', 'Progresiones si aún no llegas al suelo']),
  ],
  plyo: [
    ex('depth-jumps', 'Depth jumps', 4, '5 reps', 120,
      ['Déjate caer, no saltes del cajón', 'Rebota al instante hacia arriba'],
      ['3:10', 'Altura de caída y tiempo de contacto']),
    ex('broad-jumps', 'Salto horizontal', 4, '4 reps', 90,
      ['Brazos atrás y lanza hacia delante', 'Aguanta el aterrizaje 2 s'],
      ['2:20', 'Carga, despegue y aterrizaje estable']),
    ex('skater-hops', 'Skater hops', 3, '10 reps por lado', 60,
      ['Empuja con la pierna de fuera', 'Aterriza sobre una pierna y estabiliza'],
      ['2:05', 'Trabajo lateral para cambios de dirección']),
    ex('tuck-jumps', 'Tuck jumps', 3, '8 reps', 75,
      ['Rodillas al pecho, no los pies al culo', 'Aterriza suave y repite'],
      ['1:45', 'Cómo encoger sin perder la postura']),
    ex('single-leg-hops', 'Saltos a una pierna', 3, '6 reps por pierna', 90,
      ['Rodilla alineada con el pie', 'Mira al frente, no al suelo'],
      ['2:30', 'Equilibrio y fuerza en cada pierna']),
    ex('lateral-bounds', 'Bounds laterales', 3, '8 reps', 60,
      ['Busca distancia, no velocidad', 'Pausa en cada aterrizaje'],
      ['2:10', 'Desplazamiento lateral explosivo']),
  ],
  mobility: [
    ex('ankle-rocks', 'Rocking de tobillo', 3, '12 reps por lado', 30,
      ['El talón no se despega del suelo', 'Lleva la rodilla por encima del dedo pequeño'],
      ['1:40', 'Gana dorsiflexión para aterrizar mejor']),
    ex('couch-stretch', 'Couch stretch', 2, '60 s por lado', 0,
      ['Aprieta el glúteo de la pierna de atrás', 'Respira lento y profundo'],
      ['1:55', 'Estiramiento de cuádriceps y flexor de cadera']),
    ex('tibialis-raises', 'Elevación de tibial', 3, '20 reps', 45,
      ['Espalda apoyada en la pared', 'Sube las puntas todo lo que puedas'],
      ['1:30', 'Protege la rodilla fortaleciendo el tibial']),
    ex('hip-cars', 'CARs de cadera', 2, '5 reps por lado', 0,
      ['Movimiento lento y circular', 'Solo se mueve la cadera'],
      ['2:15', 'Rotaciones controladas de cadera']),
  ],
  power: [
    ex('trap-bar-jumps', 'Saltos con trap bar', 5, '3 reps', 120,
      ['Carga ligera, máxima velocidad', 'Resetea entre cada salto'],
      ['2:50', 'Peso, agarre y cómo aterrizar con carga']),
    ex('split-squat-jumps', 'Split squat jumps', 4, '6 reps por pierna', 90,
      ['Cambia de pierna en el aire', 'Torso vertical'],
      ['2:25', 'Coordinación y potencia a una pierna']),
    ex('med-ball-throw', 'Lanzamiento de balón medicinal', 4, '5 reps', 90,
      ['Extiende cadera, rodillas y tobillos a la vez', 'Lanza lo más alto posible'],
      ['2:00', 'Triple extensión con balón medicinal']),
    ex('approach-jumps', 'Saltos con carrera', 5, '3 reps', 120,
      ['Dos últimos pasos rápidos', 'Brazos fuertes en el despegue'],
      ['3:20', 'Carrera de aproximación y paso final']),
    ex('hip-thrust', 'Hip thrust', 3, '8 reps', 90,
      ['Barbilla al pecho', 'Pausa de 1 s arriba'],
      ['2:05', 'Posición en el banco y bloqueo de cadera']),
    ex('sprints', 'Sprints de 10 m', 6, '1 sprint', 60,
      ['Inclínate hacia delante al salir', 'Máxima intensidad en cada uno'],
      ['1:45', 'Salida y aceleración en los primeros metros']),
  ],
};

interface DayTemplate {
  title: string;
  subtitle: string;
  description: string;
  minutes: number;
  videoLength: string;
  exercises: MockExercise[];
}

const DAY_TEMPLATES: DayTemplate[] = [
  {
    title: 'Fuerza reactiva',
    subtitle: 'Tobillos y rodillas a prueba de saltos',
    description:
      'Hoy trabajamos la rigidez del tobillo y la capacidad de absorber el aterrizaje. Mira el vídeo de la sesión antes de empezar y respeta los descansos.',
    minutes: 45,
    videoLength: '6:10',
    exercises: EXERCISES.reactive,
  },
  {
    title: 'Pliometría base',
    subtitle: 'Despega rápido, aterriza suave',
    description:
      'Saltos de baja intensidad para aprender a usar la elasticidad del tendón. La calidad de cada repetición importa más que el número.',
    minutes: 40,
    videoLength: '5:20',
    exercises: EXERCISES.plyo,
  },
  {
    title: 'Movilidad de tobillo',
    subtitle: 'Rango de movimiento para saltar sin dolor',
    description:
      'Sesión corta de movilidad para recuperar y preparar las articulaciones. Ideal entre días de fuerza y potencia.',
    minutes: 25,
    videoLength: '4:05',
    exercises: EXERCISES.mobility,
  },
  {
    title: 'Potencia',
    subtitle: 'Convierte la fuerza en centímetros',
    description:
      'Movimientos explosivos con carga ligera para transferir la fuerza ganada al salto. Descansa completo entre series.',
    minutes: 50,
    videoLength: '7:30',
    exercises: EXERCISES.power,
  },
];

// Progression suffix by month, so Semana 6 reads "Fuerza reactiva II".
const ROMAN = ['', ' II', ' III'];

function buildMonths(programId: string, monthCount: number): MockMonth[] {
  return Array.from({ length: monthCount }, (_, m) => ({
    id: `${programId}-m${m + 1}`,
    number: m + 1,
    weeks: Array.from({ length: 4 }, (_, w) => {
      const weekNumber = m * 4 + w + 1;
      return {
        id: `${programId}-w${weekNumber}`,
        number: weekNumber,
        days: DAY_TEMPLATES.map((tpl, d) => ({
          id: `${programId}-w${weekNumber}-d${d + 1}`,
          dayNumber: d + 1,
          title: tpl.title + ROMAN[m],
          subtitle: tpl.subtitle,
          description: tpl.description,
          minutes: tpl.minutes,
          videoLength: tpl.videoLength,
          exercises: tpl.exercises,
        })),
      };
    }),
  }));
}

// ---- Programs ----------------------------------------------------------------

function program(p: Omit<MockProgram, 'months'> & { monthCount: number }): MockProgram {
  const { monthCount, ...rest } = p;
  return { ...rest, months: buildMonths(p.id, monthCount) };
}

export const PROGRAMS: MockProgram[] = [
  program({
    id: 'painkillers',
    title: 'Painkillers',
    subtitle: 'Salta más sin dolor de rodillas',
    category: 'SALTO VERTICAL',
    summary: 'Gana centímetros de salto mientras fortaleces rodillas y tobillos para jugar sin molestias.',
    description:
      'Un plan de 3 meses para saltar más sin castigar las rodillas. Cada semana combina fuerza, pliometría y movilidad para que ganes centímetros de forma segura.',
    equipment: 'Sin material',
    daysPerWeek: 4,
    introVideoLength: '2:30',
    priceOnce: '19,90 €',
    tags: ['salto vertical', 'painkillers', 'sin material'],
    monthCount: 3,
  }),
  program({
    id: 'gym-beginner',
    title: 'Gym beginner',
    subtitle: 'Tus primeros meses en el gimnasio',
    category: 'FUERZA',
    summary: 'Aprende los básicos del gimnasio con una progresión pensada para jugadores de baloncesto.',
    description:
      'Dos meses para construir una base de fuerza con sentadilla, peso muerto y empujes. Técnica primero, carga después.',
    equipment: 'Gimnasio',
    daysPerWeek: 4,
    introVideoLength: '3:10',
    priceOnce: '19,90 €',
    tags: ['gym only'],
    monthCount: 2,
  }),
  program({
    id: '2-foot-intermediate',
    title: '2 foot intermediate',
    subtitle: 'Mates a dos pies, siguiente nivel',
    category: 'SALTO VERTICAL',
    summary: 'Para jugadores que ya saltan con dos pies y quieren llegar más alto en el aro.',
    description:
      'Tres meses de fuerza máxima y pliometría intensa para el salto a dos pies. Requiere base previa de gimnasio.',
    equipment: 'Gimnasio',
    daysPerWeek: 4,
    introVideoLength: '2:45',
    priceOnce: '19,90 €',
    tags: ['salto vertical', 'gym only'],
    monthCount: 3,
  }),
  program({
    id: 'knee-proof',
    title: 'Rodillas de acero',
    subtitle: 'Prevención para toda la temporada',
    category: 'PAINKILLERS',
    summary: 'Rutinas cortas para prevenir lesiones de rodilla y tendón rotuliano en casa.',
    description:
      'Un mes de trabajo isométrico y excéntrico para reforzar el tendón rotuliano sin material ni gimnasio.',
    equipment: 'Sin material',
    daysPerWeek: 4,
    introVideoLength: '1:50',
    priceOnce: '9,90 €',
    tags: ['painkillers', 'sin material'],
    monthCount: 1,
  }),
  program({
    id: 'one-foot-bounce',
    title: 'One foot bounce',
    subtitle: 'Salto a una pierna con carrera',
    category: 'SALTO VERTICAL',
    summary: 'Mejora tu salto a un pie con carrera: velocidad, rigidez y técnica de batida.',
    description:
      'Dos meses enfocados en la batida a un pie: velocidad de aproximación, rigidez del tobillo y técnica.',
    equipment: 'Sin material',
    daysPerWeek: 4,
    introVideoLength: '2:20',
    priceOnce: '19,90 €',
    tags: ['salto vertical', 'sin material'],
    monthCount: 2,
  }),
  program({
    id: 'upper-armor',
    title: 'Armadura superior',
    subtitle: 'Aguanta el contacto en la pintura',
    category: 'TREN SUPERIOR',
    summary: 'Hipertrofia de tren superior para ganar fuerza en el contacto y en el rebote.',
    description:
      'Dos meses de hipertrofia de hombro, espalda y core para finalizar a través del contacto.',
    equipment: 'Gimnasio',
    daysPerWeek: 4,
    introVideoLength: '2:05',
    priceOnce: '19,90 €',
    tags: ['gym only'],
    monthCount: 2,
  }),
];

export const findProgram = (id: string) => PROGRAMS.find((p) => p.id === id);

export function findDay(dayId: string) {
  for (const p of PROGRAMS)
    for (const m of p.months)
      for (const w of m.weeks)
        for (const d of w.days) if (d.id === dayId) return { program: p, month: m, week: w, day: d };
  return undefined;
}

export const allDays = (p: MockProgram) => p.months.flatMap((m) => m.weeks.flatMap((w) => w.days));

export function findExercise(exerciseId: string) {
  for (const list of Object.values(EXERCISES)) {
    const found = list.find((e) => e.id === exerciseId);
    if (found) return found;
  }
  return undefined;
}

// ---- Paywall plans -----------------------------------------------------------

export type PlanId = 'monthly' | 'quarterly' | 'annual';

export const PLANS: { id: PlanId; badgeKey?: string }[] = [
  { id: 'monthly' },
  { id: 'quarterly', badgeKey: 'paywall.badge-popular' },
  { id: 'annual', badgeKey: 'paywall.badge-best' },
];

// ---- Account (Perfil, Suscripción) -------------------------------------------
// Used until purchases (store / RevenueCat) and stats tables exist. The name and
// email come from the Supabase profile when signed in; these are the fallbacks.

export const MOCK_ACCOUNT = {
  name: 'Mike Delgado',
  email: 'tu@email.com',
  memberSince: 'febrero de 2025',
  streakDays: { subscriber: 12, free: 1 },
  subscription: {
    planId: 'quarterly' as PlanId,
    renewsOn: '12 de marzo de 2027',
    renewsOnShort: '12 mar',
    accessUntil: '12 de marzo',
  },
  finishedPrograms: [{ programId: 'knee-proof', finishedOn: '14 nov 2026', days: 48 }],
  purchases: [{ programId: 'knee-proof', price: '19,90 €', date: '3 oct 2026' }],
  reminderTime: '19:00',
};
