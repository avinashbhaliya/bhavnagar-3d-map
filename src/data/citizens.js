/**
 * Bhavnagar District Citizens (Instagram Followers by Taluka)
 * Add new followers here as:
 * { handle: '@username', taluka: 'taluka-talaja' }
 *
 * Valid taluka IDs:
 * - 'taluka-bhavnagar'
 * - 'taluka-sihor'
 * - 'taluka-palitana'
 * - 'taluka-ghogha'
 * - 'taluka-talaja'
 * - 'taluka-mahuva'
 * - 'taluka-vallabhipur'
 * - 'taluka-umrala'
 * - 'taluka-gariadhar'
 * - 'taluka-jesar'
 */
export const INITIAL_CITIZENS = [
  {
    handle: '@avinash_bhaliya',
    taluka: 'taluka-talaja',
    role: 'Creator & Engineer',
  },
  {
    handle: '@bhavnagar_eng',
    taluka: 'taluka-bhavnagar',
  },
  {
    handle: '@talaja_gam',
    taluka: 'taluka-talaja',
  },
  {
    handle: '@mahuva_coast',
    taluka: 'taluka-mahuva',
  },
  {
    handle: '@sihor_tech',
    taluka: 'taluka-sihor',
  },
  {
    handle: '@palitana_hills',
    taluka: 'taluka-palitana',
  },
];

/**
 * Deterministic outward-expanding 3D offset around a taluka center.
 * As more citizens/homes are added (indexInTaluka grows), the settlement
 * area expands naturally outward in a golden-angle spiral.
 */
export function getCitizenOffset(handle, indexInTaluka, baseRadius = 13.8) {
  let hash = 0;
  for (let i = 0; i < handle.length; i++) {
    hash = (hash * 31 + handle.charCodeAt(i)) | 0;
  }
  const absHash = Math.abs(hash);
  const angle = indexInTaluka * 2.399963 + ((absHash % 60) * Math.PI) / 180;
  const radius = baseRadius + Math.sqrt(indexInTaluka + 1) * 2.2 + (absHash % 16) * 0.15;
  return {
    dx: Math.cos(angle) * radius,
    dz: Math.sin(angle) * radius,
  };
}
