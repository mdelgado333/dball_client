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
  dosage: string; // "4 × 6 · 90 s descanso"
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

const EXERCISES: Record<string, MockExercise[]> = {
  reactive: [
    { id: 'box-jumps', title: 'Saltos al cajón', dosage: '4 × 6 · 90 s descanso' },
    { id: 'pogo-jumps', title: 'Pogo jumps', dosage: '3 × 20 · 60 s descanso' },
    { id: 'bulgarian-squat', title: 'Sentadilla búlgara', dosage: '3 × 8 por pierna · 90 s descanso' },
    { id: 'calf-raises', title: 'Elevación de gemelos', dosage: '3 × 15 · 45 s descanso' },
    { id: 'nordic-curl', title: 'Nordic curl', dosage: '3 × 5 · 120 s descanso' },
  ],
  plyo: [
    { id: 'depth-jumps', title: 'Depth jumps', dosage: '4 × 5 · 120 s descanso' },
    { id: 'broad-jumps', title: 'Salto horizontal', dosage: '4 × 4 · 90 s descanso' },
    { id: 'skater-hops', title: 'Skater hops', dosage: '3 × 10 por lado · 60 s descanso' },
    { id: 'tuck-jumps', title: 'Tuck jumps', dosage: '3 × 8 · 75 s descanso' },
    { id: 'single-leg-hops', title: 'Saltos a una pierna', dosage: '3 × 6 por pierna · 90 s descanso' },
    { id: 'lateral-bounds', title: 'Bounds laterales', dosage: '3 × 8 · 60 s descanso' },
  ],
  mobility: [
    { id: 'ankle-rocks', title: 'Rocking de tobillo', dosage: '3 × 12 por lado · 30 s descanso' },
    { id: 'couch-stretch', title: 'Couch stretch', dosage: '2 × 60 s por lado' },
    { id: 'tibialis-raises', title: 'Elevación de tibial', dosage: '3 × 20 · 45 s descanso' },
    { id: 'hip-cars', title: 'CARs de cadera', dosage: '2 × 5 por lado' },
  ],
  power: [
    { id: 'trap-bar-jumps', title: 'Saltos con trap bar', dosage: '5 × 3 · 120 s descanso' },
    { id: 'split-squat-jumps', title: 'Split squat jumps', dosage: '4 × 6 por pierna · 90 s descanso' },
    { id: 'med-ball-throw', title: 'Lanzamiento de balón medicinal', dosage: '4 × 5 · 90 s descanso' },
    { id: 'approach-jumps', title: 'Saltos con carrera', dosage: '5 × 3 · 120 s descanso' },
    { id: 'hip-thrust', title: 'Hip thrust', dosage: '3 × 8 · 90 s descanso' },
    { id: 'sprints', title: 'Sprints de 10 m', dosage: '6 × 1 · 60 s descanso' },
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

// ---- Paywall plans -----------------------------------------------------------

export type PlanId = 'monthly' | 'quarterly' | 'annual';

export const PLANS: { id: PlanId; badgeKey?: string }[] = [
  { id: 'monthly' },
  { id: 'quarterly', badgeKey: 'paywall.badge-popular' },
  { id: 'annual', badgeKey: 'paywall.badge-best' },
];
