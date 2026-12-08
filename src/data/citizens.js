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
    role: 'Creator',
  },
];

/**
 * Deterministic 3D offset around a taluka center for each citizen
 * so their spot stays consistent across reloads.
 */
export function getCitizenOffset(handle, indexInTaluka) {
  let hash = 0;
  for (let i = 0; i < handle.length; i++) {
    hash = (hash * 31 + handle.charCodeAt(i)) | 0;
  }
  const angle = ((Math.abs(hash) % 360) * Math.PI) / 180 + indexInTaluka * 0.65;
  const radius = 3.2 + (indexInTaluka % 4) * 2.1 + (Math.abs(hash) % 15) * 0.15;
  return {
    dx: Math.cos(angle) * radius,
    dz: Math.sin(angle) * radius,
  };
}
