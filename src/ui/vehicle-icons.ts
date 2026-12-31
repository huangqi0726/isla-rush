// Right-facing elevations, drawn at 20 units per metre. Keep the axle
// spacing and tyre sizes of the 3D bodies without loading the renderer.
function profile(axle: number, radius: number, floor: number, body: string, trim: string, lights: string) {
  const wheel = (x: number) =>
    `<circle cx="${x}" cy="${floor - radius}" r="${radius}" fill="#222133" stroke="var(--rim)" stroke-width="1.8"/>
     <circle cx="${x}" cy="${floor - radius}" r="${Math.round(radius * 0.45)}" fill="#52546a" stroke="#f7dfb8" stroke-width="2.4"/>`
  return `<path d="${body}" fill="currentColor" fill-rule="evenodd" stroke="var(--rim)" stroke-linejoin="round" stroke-width="2.3"/>
    <path d="${trim}" fill="#25263d"/><path d="${lights}" fill="#fff7da"/>
    ${wheel(54 - axle)}${wheel(54 + axle)}`
}

// Paint is inherited from the SVG, so the paths are built only once.
const profiles: Record<string, string> = {
  gt: profile(
    28,
    8.5,
    45,
    'M8 23 22 22 39 15Q43 13 49 13H60Q65 13 69 16L81 23Q94 24 99 30L101 39 91 41H19L8 37Z',
    'M31 23 44 16H48L45 23ZM49 23 52 16H61Q65 16 76 23ZM36 35 72 38H36ZM38 27H43L41 32H36Z',
    'M13 24H24L17 27H13ZM87 26 96 29 98 32 91 31ZM51 26H74L49 28Z'
  ),
  rally: profile(
    25,
    8.5,
    46,
    'M12 8H47L50 5H59L61 9 66 10 79 23 94 25 97 30H100V36H96L94 40H15L12 25 19 13H13Z',
    'M18 23 25 13H42V23ZM46 23V13H63L74 23ZM49 8 52 6H59L60 9ZM15 30 19 27V38H15Z',
    'M38 37 49 26H58L47 37ZM53 37 64 26H68L57 37ZM90 28H95V33H90ZM16 10H29V12H16Z'
  ),
  trail: profile(
    31,
    12,
    49,
    'M5 21H34L37 8H46V4H66V8L71 9 78 21H98L102 25V35L97 39H11L5 34Z',
    'M39 21 41 11H48V21ZM52 21V11H68L73 21ZM47 5H65V9H47ZM36 35H72V39H36ZM6 29 15 22H30L36 29 25 27 14 30 6 34ZM71 28 78 22H93L101 30 90 27 72 33Z',
    'M49 6H63V8H49ZM43 25H55V33H43ZM96 24H100V29H96Z'
  ),
  x: profile(
    30,
    8,
    44,
    'M5 23 27 22 42 16H64L88 25 102 32 104 40H15L6 36Z',
    'M34 23 45 18H63L80 25ZM33 27 54 29 40 36H36ZM62 37 73 32 75 39H49ZM9 22H24L20 26H9Z',
    'M82 26 98 32 92 33ZM40 37 65 32 56 37Z'
  ),
  iron: profile(
    29,
    9.5,
    45,
    'M6 20 20 21 36 14H60L76 22 81 22 82 18H91V22H101L102 37 97 40H10L6 33Z',
    'M28 22 40 16H47V22ZM51 22V16H59L70 22ZM82 21V19H91V22ZM8 26H17L14 30H8ZM8 34H16V38H8ZM92 33H102V37H92Z',
    'M10 23 33 23 30 26 10 26ZM35 34H73V37H35ZM94 25H100V30H94Z'
  ),
  kestrel: profile(
    30,
    12,
    49,
    'M8 25 22 20 38 9H65L78 21 94 23 100 29 93 31 72 30 65 39H42L34 29 13 30Z M32 21H48L40 13Z M46 13 54 21H70L63 13Z',
    'M12 24 23 21 35 23 38 28 22 26 13 29ZM71 27 79 22 95 25 97 29 84 26ZM36 27 48 34 62 26 66 27 51 37H43ZM36 9 41 6H64L67 10Z',
    'M43 7H59V9H43ZM59 24H68L64 30H55Z'
  ),
  voyage: profile(
    29,
    9,
    47,
    'M8 24 13 10H20L23 5H60L63 10 68 11 81 23 98 26 102 32V39L96 42H12L7 36Z M24 10H59V8H25Z',
    'M15 23 18 13H32V23ZM36 23V13H48V23ZM52 23V13H65L76 23ZM9 28H14L12 36H9ZM34 36H74V41H34ZM21 6H61V8H21Z',
    'M15 25H78L70 27H15ZM91 27 99 30V33L92 31ZM40 37H68V39H40Z'
  ),
  pulse: profile(
    30,
    8,
    44,
    'M4 12 19 14 18 18H13L16 24 30 25 45 19Q54 16 63 20L75 26Q85 23 92 28L101 36H105V41H5L6 28 11 24 9 17H4Z',
    'M5 13 18 15V17H5ZM35 26Q54 14 70 26ZM8 33H17V39H7ZM32 29 44 37 70 30 61 39H31ZM90 37H104V40H90Z',
    'M6 12 18 14V16L6 14ZM40 29H69L48 33ZM88 27 96 32 91 32Z'
  ),
}

export function vehicleIcon(id: string, paint: string) {
  return `<svg class="vehicle-icon" viewBox="0 0 108 52" aria-hidden="true" focusable="false" style="color:${paint}">${profiles[id]}</svg>`
}
