// Catálogo de discos exibidos no expositor (3 na frente, 3 atrás).
// Para usar a capa oficial de um álbum, salve a imagem em assets/covers/<id>.jpg
// Para tocar uma faixa sua, salve o áudio em assets/audio/<id>.mp3
export const ALBUMS = [
  {
    id: 'after-hours',
    artist: 'The Weeknd',
    title: 'After Hours',
    year: 2020,
    tracks: ['Blinding Lights', 'Save Your Tears', 'Heartless', 'In Your Eyes'],
    color: '#e0182d',
    style: 'neon',
    music: { bpm: 118, wave: 'sawtooth', cutoff: 1400, arp: true, chords: [[50, 53, 57], [46, 50, 53], [53, 57, 60], [48, 52, 55]] },
  },
  {
    id: 'kiss-land',
    artist: 'The Weeknd',
    title: 'Kiss Land',
    year: 2013,
    tracks: ['Professional', 'Belong to the World', 'Live For', 'Wanderlust'],
    color: '#22e06b',
    style: 'kiss',
    music: { bpm: 100, wave: 'sawtooth', cutoff: 900, arp: true, chords: [[45, 48, 52], [41, 45, 48], [43, 47, 50], [40, 43, 47]] },
  },
  {
    id: 'my-dear-melancholy',
    artist: 'The Weeknd',
    title: 'My Dear Melancholy,',
    year: 2018,
    tracks: ['Call Out My Name', 'Try Me', 'Wasted Times', 'I Was Never There'],
    color: '#8d93a8',
    style: 'melancholy',
    music: { bpm: 70, wave: 'triangle', cutoff: 700, arp: false, chords: [[47, 50, 54], [43, 47, 50], [45, 49, 52], [42, 45, 49]] },
  },
  {
    id: 'mind-of-mine',
    artist: 'ZAYN',
    title: 'Mind of Mine',
    year: 2016,
    tracks: ['PILLOWTALK', 'LIKE I WOULD', 'BeFoUr', 'iT’s YoU'],
    color: '#ff7eb6',
    style: 'haze',
    music: { bpm: 84, wave: 'triangle', cutoff: 1800, arp: true, chords: [[52, 56, 59], [49, 52, 56], [45, 49, 52], [47, 51, 54]] },
  },
  {
    id: 'icarus-falls',
    artist: 'ZAYN',
    title: 'Icarus Falls',
    year: 2018,
    tracks: ['Let Me', 'Entertainer', 'Good Years', 'There You Are'],
    color: '#ff8a1f',
    style: 'icarus',
    music: { bpm: 92, wave: 'square', cutoff: 1000, arp: false, chords: [[48, 52, 55], [45, 48, 52], [41, 45, 48], [43, 47, 50]] },
  },
  {
    id: 'konnakol',
    artist: 'ZAYN',
    title: 'Konnakol',
    year: 2026,
    tracks: ['Die for Me'],
    color: '#14b8a6',
    style: 'rhythm',
    music: { bpm: 104, wave: 'triangle', cutoff: 1500, arp: true, chords: [[50, 54, 57], [50, 53, 57], [48, 52, 55], [45, 48, 52]] },
  },
];

// Outros álbuns, exibidos como pôsteres no painel ao fundo.
export const POSTERS = [
  { id: 'beauty-behind-the-madness', artist: 'The Weeknd', title: 'Beauty Behind the Madness', year: 2015, color: '#d92b2b', style: 'beauty' },
  { id: 'starboy', artist: 'The Weeknd', title: 'Starboy', year: 2016, color: '#ffd400', style: 'bolt' },
  { id: 'dawn-fm', artist: 'The Weeknd', title: 'Dawn FM', year: 2022, color: '#4fd8ff', style: 'dawn' },
  { id: 'hurry-up-tomorrow', artist: 'The Weeknd', title: 'Hurry Up Tomorrow', year: 2025, color: '#e8b64c', style: 'hurry' },
  { id: 'nobody-is-listening', artist: 'ZAYN', title: 'Nobody Is Listening', year: 2021, color: '#2f6bff', style: 'paint' },
  { id: 'room-under-the-stairs', artist: 'ZAYN', title: 'Room Under the Stairs', year: 2024, color: '#c98a4b', style: 'stairs' },
];
