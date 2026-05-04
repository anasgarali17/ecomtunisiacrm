export interface Governorate {
  code: string
  name: string
  region: string
  lat: number
  lng: number
}

export const governorates: Governorate[] = [
  { code: 'TN-11', name: 'Tunis',       region: 'Nord-Est',     lat: 36.8065, lng: 10.1815 },
  { code: 'TN-12', name: 'Ariana',      region: 'Nord-Est',     lat: 36.8625, lng: 10.1956 },
  { code: 'TN-13', name: 'Ben Arous',   region: 'Nord-Est',     lat: 36.7533, lng: 10.2189 },
  { code: 'TN-14', name: 'Manouba',     region: 'Nord-Est',     lat: 36.8081, lng: 10.0867 },
  { code: 'TN-21', name: 'Nabeul',      region: 'Nord-Est',     lat: 36.4561, lng: 10.7376 },
  { code: 'TN-22', name: 'Zaghouan',    region: 'Nord-Est',     lat: 36.4028, lng: 10.1428 },
  { code: 'TN-23', name: 'Bizerte',     region: 'Nord',         lat: 37.2744, lng:  9.8739 },
  { code: 'TN-31', name: 'Beja',        region: 'Nord-Ouest',   lat: 36.7257, lng:  9.1817 },
  { code: 'TN-32', name: 'Jendouba',    region: 'Nord-Ouest',   lat: 36.5011, lng:  8.7806 },
  { code: 'TN-33', name: 'Le Kef',      region: 'Nord-Ouest',   lat: 36.1742, lng:  8.7050 },
  { code: 'TN-34', name: 'Siliana',     region: 'Nord-Ouest',   lat: 36.0844, lng:  9.3708 },
  { code: 'TN-41', name: 'Kairouan',    region: 'Centre',       lat: 35.6781, lng: 10.0964 },
  { code: 'TN-42', name: 'Kasserine',   region: 'Centre-Ouest', lat: 35.1675, lng:  8.8364 },
  { code: 'TN-43', name: 'Sidi Bouzid', region: 'Centre',       lat: 35.0381, lng:  9.4847 },
  { code: 'TN-51', name: 'Sousse',      region: 'Centre-Est',   lat: 35.8256, lng: 10.6411 },
  { code: 'TN-52', name: 'Monastir',    region: 'Centre-Est',   lat: 35.7780, lng: 10.8262 },
  { code: 'TN-53', name: 'Mahdia',      region: 'Centre-Est',   lat: 35.5042, lng: 11.0622 },
  { code: 'TN-61', name: 'Sfax',        region: 'Centre-Est',   lat: 34.7406, lng: 10.7603 },
  { code: 'TN-71', name: 'Gafsa',       region: 'Sud-Ouest',    lat: 34.4250, lng:  8.7842 },
  { code: 'TN-72', name: 'Tozeur',      region: 'Sud-Ouest',    lat: 33.9197, lng:  8.1336 },
  { code: 'TN-73', name: 'Kebili',      region: 'Sud-Ouest',    lat: 33.7058, lng:  8.9714 },
  { code: 'TN-81', name: 'Gabes',       region: 'Sud-Est',      lat: 33.8814, lng: 10.0982 },
  { code: 'TN-82', name: 'Medenine',    region: 'Sud-Est',      lat: 33.3548, lng: 10.5054 },
  { code: 'TN-83', name: 'Tataouine',   region: 'Sud',          lat: 32.9296, lng: 10.4517 },
]
