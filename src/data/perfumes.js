export const WHATSAPP_NUMBER = '523313656375';

export function buildWhatsAppUrl(message) {
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
}

export const WHATSAPP_LINKS = {
  hero: buildWhatsAppUrl(
    'Hola Moda Global, me interesa conocer los perfumes disponibles y sus precios.'
  ),
  direct: buildWhatsAppUrl(
    'Hola Moda Global, quiero hacer un pedido de perfume.'
  ),
  advisory: buildWhatsAppUrl(
    'Hola Moda Global, busco asesoría personalizada para elegir un perfume ideal.'
  ),
};

export const OLFACTIVE_FILTERS = [
  { id: 'all', label: 'Todos' },
  { id: 'nocturnos', label: 'Nocturnos e Intensos' },
  { id: 'frescos', label: 'Frescos y Diarios' },
  { id: 'elegantes', label: 'Elegantes y Amaderados' },
];

export const MARQUEE_HOUSES = [
  'VALENTINO UOMO',
  'MONTBLANC EXPLORER',
  'AFNAN 9PM',
  '212 MEN FOREVER YOUNG',
  'PRADA',
  'DOLCE & GABBANA',
  'CAROLINA HERRERA CHHC',
  'LACOSTE',
  'GUESS',
];

export const PERFUMES = [
  {
    id: 'afnan-9pm',
    name: 'Afnan 9PM',
    house: 'Afnan',
    category: 'nocturnos',
    profile: 'Nocturno · Dulce especiado',
    notes: ['Manzana y canela', 'Vainilla negra', 'Ámbar cálido'],
    intensity: 'Proyección alta',
    availability: 'Disponible',
    accent: 'linear-gradient(135deg, rgba(212, 175, 106, 0.24), rgba(17, 20, 25, 0.92))',
  },
  {
    id: '212-men-forever-young',
    name: '212 Men Forever Young',
    house: 'Carolina Herrera',
    category: 'frescos',
    profile: 'Fresco · Urbano aromático',
    notes: ['Toronja y jengibre', 'Salvia fresca', 'Almizcle limpio'],
    intensity: 'Uso diario',
    availability: 'Disponible',
    accent: 'linear-gradient(135deg, rgba(168, 189, 204, 0.20), rgba(17, 20, 25, 0.92))',
  },
  {
    id: 'montblanc-explorer',
    name: 'Montblanc Explorer',
    house: 'Montblanc',
    category: 'elegantes',
    profile: 'Elegante · Amaderado cítrico',
    notes: ['Bergamota italiana', 'Vetiver de Haití', 'Pachulí y cuero'],
    intensity: 'Firma versátil',
    availability: 'Más pedido',
    accent: 'linear-gradient(135deg, rgba(212, 175, 106, 0.28), rgba(17, 20, 25, 0.92))',
  },
  {
    id: 'valentino-uomo',
    name: 'Valentino Uomo',
    house: 'Valentino',
    category: 'nocturnos',
    profile: 'Nocturno · Cuero y vainilla',
    notes: ['Iris empolvado', 'Vainilla tostada', 'Cuero suave'],
    intensity: 'Estela seductora',
    availability: 'Más pedido',
    accent: 'linear-gradient(135deg, rgba(201, 152, 92, 0.26), rgba(17, 20, 25, 0.92))',
  },
  {
    id: 'chhc-carolina-herrera',
    name: 'CHHC (Carolina Herrera)',
    house: 'Carolina Herrera',
    category: 'elegantes',
    profile: 'Elegante · Cuero y especias',
    notes: ['Azafrán y nuez', 'Madera de cachemira', 'Cuero refinado'],
    intensity: 'Presencia ejecutiva',
    availability: 'Disponible',
    accent: 'linear-gradient(135deg, rgba(196, 145, 86, 0.22), rgba(17, 20, 25, 0.92))',
  },
  {
    id: 'dolce-gabbana',
    name: 'Dolce & Gabbana',
    house: 'Dolce & Gabbana',
    category: 'elegantes',
    profile: 'Elegante · Clásico mediterráneo',
    notes: ['Cítricos sicilianos', 'Lavanda y salvia', 'Cedro y tabaco'],
    intensity: 'Clásico atemporal',
    availability: 'Disponible',
    accent: 'linear-gradient(135deg, rgba(212, 175, 106, 0.20), rgba(17, 20, 25, 0.92))',
  },
  {
    id: 'prada',
    name: 'Prada',
    house: 'Prada',
    category: 'elegantes',
    profile: 'Elegante · Limpio y sofisticado',
    notes: ['Neroli e iris', 'Ámbar gris', 'Cedro pulido'],
    intensity: 'Lujo minimalista',
    availability: 'Disponible',
    accent: 'linear-gradient(135deg, rgba(182, 186, 194, 0.22), rgba(17, 20, 25, 0.92))',
  },
  {
    id: 'lacoste',
    name: 'Lacoste',
    house: 'Lacoste',
    category: 'frescos',
    profile: 'Fresco · Deportivo versátil',
    notes: ['Pomelo y romero', 'Nardos frescos', 'Cedro y gamuza'],
    intensity: 'Fresco todo el día',
    availability: 'Disponible',
    accent: 'linear-gradient(135deg, rgba(163, 194, 178, 0.20), rgba(17, 20, 25, 0.92))',
  },
  {
    id: 'guess',
    name: 'Guess',
    house: 'Guess',
    category: 'frescos',
    profile: 'Fresco · Juvenil aromático',
    notes: ['Cardamomo y mandarina', 'Vetiver suave', 'Ámbar ligero'],
    intensity: 'Casual moderno',
    availability: 'Disponible',
    accent: 'linear-gradient(135deg, rgba(212, 175, 106, 0.18), rgba(17, 20, 25, 0.92))',
  },
];

export function getPerfumeWhatsAppUrl(perfumeName) {
  return buildWhatsAppUrl(
    `Hola Moda Global, quiero cotizar y pedir el perfume ${perfumeName}.`
  );
}
