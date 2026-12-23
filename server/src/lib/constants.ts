export const TOUR_CATEGORIES = [
  'Cultural Tours',
  'Adventure Tours',
  'Trekking',
  'Festival Tours',
  'Family Tours',
  'Honeymoon Packages',
  'Luxury Tours',
  'Customized Tours',
] as const;

export const GALLERY_CATEGORIES = [
  'Landscapes',
  'Culture',
  'Festivals',
  'Monasteries',
  'Adventures',
  'Tour Experiences',
] as const;

export const ENQUIRY_STATUSES = ['new', 'contacted', 'in_progress', 'completed'] as const;

export const DURATION_BANDS: Record<string, [number, number]> = {
  '1-4': [1, 4],
  '5-7': [5, 7],
  '8-10': [8, 10],
  '11+': [11, 365],
};
