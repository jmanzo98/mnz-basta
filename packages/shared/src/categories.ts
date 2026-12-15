export const CATEGORY_GROUPS = [
  'classic',
  'entertainment',
  'geography',
  'food',
  'science',
  'sports',
  'latam',
  'bible',
  'tech',
  'kids',
] as const;
export type CategoryGroup = (typeof CATEGORY_GROUPS)[number];

export interface PredefinedCategory {
  id: string;
  group: CategoryGroup;
  es: string;
  en: string;
}

const c = (id: string, group: CategoryGroup, es: string, en: string): PredefinedCategory => ({
  id,
  group,
  es,
  en,
});

export const CATEGORY_GROUP_LABELS: Record<CategoryGroup, { es: string; en: string }> = {
  classic: { es: 'Clásicas', en: 'Classics' },
  entertainment: { es: 'Entretenimiento', en: 'Entertainment' },
  geography: { es: 'Geografía', en: 'Geography' },
  food: { es: 'Comida', en: 'Food' },
  science: { es: 'Ciencia', en: 'Science' },
  sports: { es: 'Deportes', en: 'Sports' },
  latam: { es: 'Guatemala/Latam', en: 'Guatemala/Latam' },
  bible: { es: 'Biblia', en: 'Bible' },
  tech: { es: 'Tecnología', en: 'Technology' },
  kids: { es: 'Infantil', en: 'Kids' },
};

export const PREDEFINED_CATEGORIES: readonly PredefinedCategory[] = [
  // Clásicas
  c('name', 'classic', 'Nombre', 'Name'),
  c('surname', 'classic', 'Apellido', 'Surname'),
  c('country', 'classic', 'País', 'Country'),
  c('city', 'classic', 'Ciudad', 'City'),
  c('animal', 'classic', 'Animal', 'Animal'),
  c('fruit-veg', 'classic', 'Fruta o verdura', 'Fruit or vegetable'),
  c('color', 'classic', 'Color', 'Color'),
  c('thing', 'classic', 'Cosa', 'Thing'),
  c('brand', 'classic', 'Marca', 'Brand'),
  c('profession', 'classic', 'Profesión', 'Profession'),
  c('body-part', 'classic', 'Parte del cuerpo', 'Body part'),
  c('clothing', 'classic', 'Prenda de vestir', 'Piece of clothing'),
  // Entretenimiento
  c('movie', 'entertainment', 'Película', 'Movie'),
  c('series', 'entertainment', 'Serie', 'TV series'),
  c('song', 'entertainment', 'Canción', 'Song'),
  c('singer', 'entertainment', 'Cantante o banda', 'Singer or band'),
  c('actor', 'entertainment', 'Actor o actriz', 'Actor or actress'),
  c('instrument', 'entertainment', 'Instrumento musical', 'Musical instrument'),
  c('cartoon', 'entertainment', 'Personaje de dibujos animados', 'Cartoon character'),
  c('videogame', 'entertainment', 'Videojuego', 'Video game'),
  c('book', 'entertainment', 'Libro', 'Book'),
  // Geografía
  c('river', 'geography', 'Río', 'River'),
  c('mountain', 'geography', 'Montaña o volcán', 'Mountain or volcano'),
  c('capital', 'geography', 'Capital', 'Capital city'),
  c('island', 'geography', 'Isla', 'Island'),
  c('sea-lake', 'geography', 'Mar o lago', 'Sea or lake'),
  c('continent-region', 'geography', 'Región o departamento', 'Region or state'),
  // Comida
  c('typical-food', 'food', 'Comida típica', 'Traditional dish'),
  c('drink', 'food', 'Bebida', 'Drink'),
  c('dessert', 'food', 'Postre', 'Dessert'),
  c('spice', 'food', 'Condimento o especia', 'Spice or seasoning'),
  c('fast-food', 'food', 'Comida rápida', 'Fast food'),
  c('candy', 'food', 'Dulce o golosina', 'Candy'),
  // Ciencia
  c('chem-element', 'science', 'Elemento químico', 'Chemical element'),
  c('planet-star', 'science', 'Planeta o astro', 'Planet or celestial body'),
  c('scientist', 'science', 'Científico', 'Scientist'),
  c('disease', 'science', 'Enfermedad', 'Disease'),
  c('mineral', 'science', 'Mineral o piedra', 'Mineral or stone'),
  c('plant', 'science', 'Planta o flor', 'Plant or flower'),
  c('bird', 'science', 'Ave', 'Bird'),
  c('insect', 'science', 'Insecto', 'Insect'),
  c('sea-animal', 'science', 'Animal marino', 'Sea animal'),
  // Deportes
  c('sport', 'sports', 'Deporte', 'Sport'),
  c('athlete', 'sports', 'Deportista', 'Athlete'),
  c('football-team', 'sports', 'Equipo de fútbol', 'Football team'),
  c('sport-equipment', 'sports', 'Objeto deportivo', 'Sports equipment'),
  // Guatemala / Latam
  c('gt-department', 'latam', 'Departamento de Guatemala', 'Guatemalan department'),
  c('latam-country', 'latam', 'País latinoamericano', 'Latin American country'),
  c('latam-food', 'latam', 'Plato latinoamericano', 'Latin American dish'),
  c('slang', 'latam', 'Modismo o dicho popular', 'Slang or popular saying'),
  c('latam-singer', 'latam', 'Artista latino', 'Latin artist'),
  c('latam-leader', 'latam', 'Personaje histórico latino', 'Latin historical figure'),
  c('typical-craft', 'latam', 'Artesanía o tradición', 'Craft or tradition'),
  // Biblia
  c('bible-character', 'bible', 'Personaje bíblico', 'Biblical character'),
  c('bible-book', 'bible', 'Libro de la Biblia', 'Book of the Bible'),
  c('bible-place', 'bible', 'Lugar bíblico', 'Biblical place'),
  c('bible-animal', 'bible', 'Animal bíblico', 'Biblical animal'),
  // Tecnología
  c('prog-language', 'tech', 'Lenguaje de programación', 'Programming language'),
  c('tech-company', 'tech', 'Empresa de tecnología', 'Tech company'),
  c('app', 'tech', 'App o red social', 'App or social network'),
  c('gadget', 'tech', 'Aparato electrónico', 'Electronic gadget'),
  c('website', 'tech', 'Sitio web', 'Website'),
  c('software', 'tech', 'Programa o software', 'Software'),
  // Infantil
  c('toy', 'kids', 'Juguete', 'Toy'),
  c('fairy-tale', 'kids', 'Personaje de cuento', 'Fairy-tale character'),
  c('school-item', 'kids', 'Útil escolar', 'School supply'),
  c('pet', 'kids', 'Mascota', 'Pet'),
  c('kid-game', 'kids', 'Juego infantil', "Children's game"),
  // Humor
  c('elegant-insult', 'classic', 'Insulto elegante', 'Elegant insult'),
  c('late-excuse', 'classic', 'Excusa para llegar tarde', 'Excuse for being late'),
  c('superpower', 'entertainment', 'Superpoder', 'Superpower'),
  c('household-item', 'classic', 'Objeto del hogar', 'Household item'),
  c('vehicle', 'classic', 'Medio de transporte', 'Vehicle'),
  c('job-tool', 'classic', 'Herramienta', 'Tool'),
];

const BY_ID = new Map(PREDEFINED_CATEGORIES.map((cat) => [cat.id, cat]));

export const getPredefinedCategory = (id: string): PredefinedCategory | undefined => BY_ID.get(id);

/** Categorías de la partida por defecto. */
export const DEFAULT_CATEGORY_IDS = [
  'name',
  'country',
  'animal',
  'fruit-veg',
  'color',
  'thing',
  'profession',
] as const;

export interface CategoryPack {
  id: string;
  emoji: string;
  es: string;
  en: string;
  /** Categorías (ids de `PREDEFINED_CATEGORIES`) en el orden en que aparecen en la hoja. */
  categories: readonly string[];
}

/** Temas listos para usar: un toque y la hoja queda armada. */
export const CATEGORY_PACKS: readonly CategoryPack[] = [
  {
    id: 'classic',
    emoji: '✏️',
    es: 'Clásico',
    en: 'Classic',
    categories: DEFAULT_CATEGORY_IDS,
  },
  {
    id: 'party',
    emoji: '🎉',
    es: 'Fiesta',
    en: 'Party',
    categories: [
      'elegant-insult',
      'late-excuse',
      'superpower',
      'song',
      'drink',
      'slang',
      'cartoon',
    ],
  },
  {
    id: 'popculture',
    emoji: '🎬',
    es: 'Cultura pop',
    en: 'Pop culture',
    categories: ['movie', 'series', 'singer', 'actor', 'cartoon', 'videogame', 'song'],
  },
  {
    id: 'foodie',
    emoji: '🍕',
    es: 'Cocina',
    en: 'Foodie',
    categories: ['typical-food', 'drink', 'dessert', 'spice', 'fast-food', 'candy', 'fruit-veg'],
  },
  {
    id: 'world',
    emoji: '🌍',
    es: 'Mundo',
    en: 'World',
    categories: ['country', 'capital', 'city', 'river', 'mountain', 'island', 'sea-lake'],
  },
  {
    id: 'nature',
    emoji: '🌿',
    es: 'Naturaleza',
    en: 'Nature',
    categories: ['animal', 'bird', 'insect', 'sea-animal', 'plant', 'mineral', 'planet-star'],
  },
  {
    id: 'sports',
    emoji: '⚽',
    es: 'Deportes',
    en: 'Sports',
    categories: [
      'sport',
      'athlete',
      'football-team',
      'sport-equipment',
      'country',
      'name',
      'brand',
    ],
  },
  {
    id: 'latam',
    emoji: '🌎',
    es: 'Guatemala y Latam',
    en: 'Guatemala & Latam',
    categories: [
      'gt-department',
      'latam-country',
      'latam-food',
      'slang',
      'latam-singer',
      'typical-craft',
      'latam-leader',
    ],
  },
  {
    id: 'tech',
    emoji: '💻',
    es: 'Tecnología',
    en: 'Tech',
    categories: [
      'prog-language',
      'tech-company',
      'app',
      'gadget',
      'website',
      'software',
      'videogame',
    ],
  },
  {
    id: 'kids',
    emoji: '🧸',
    es: 'Infantil',
    en: 'Kids',
    categories: ['toy', 'fairy-tale', 'school-item', 'pet', 'kid-game', 'animal', 'color'],
  },
  {
    id: 'bible',
    emoji: '📖',
    es: 'Biblia',
    en: 'Bible',
    categories: [
      'bible-character',
      'bible-book',
      'bible-place',
      'bible-animal',
      'name',
      'city',
      'animal',
    ],
  },
];
