// ============================================================================
// i18n.js — English (default) + Indonesian. Language comes ONLY from
// ytgame.system.getLanguage() (never navigator.language) and is never saved.
// ============================================================================
const STR = {
  en: {
    subtitle: 'Coin Adventure', play: 'PLAY', stages: 'STAGES', animals: 'ANIMALS', back: 'BACK',
    best: 'BEST', coins: 'COINS', select: 'CHOOSE', selected: 'PLAYING', buy: 'GET FOR {n}', locked: 'LOCKED',
    perk_speed: 'Nimble paws: +10% run speed', perk_jump: 'Springy legs: +15% jump height', perk_heart: 'Big hug: +1 extra heart',
    perk_pad: 'Boing master: +25% mushroom bounce', perk_magnet: 'Good nose: wider coin magnet', perk_coins: 'Lucky belly: +20% bonus coins',
    perk_dash: 'Zoomy tail: faster dash recharge',
    sp_cat: 'Cat', sp_bunny: 'Bunny', sp_bear: 'Bear', sp_frog: 'Frog', sp_puppy: 'Puppy', sp_panda: 'Panda', sp_fox: 'Fox',
    st_meadow: 'Sunny Meadow Park', st_sky: 'Candy Cloud Sky', st_beach: 'Bouncy Beach Island', st_snow: 'Marshmallow Snow Summit', st_remix: 'Surprise Remix',
    remixDesc: 'A brand new random stage every time!', stageLocked: 'Clear the stage before to unlock',
    howto: 'Move: WASD / Arrows   Jump: Space (twice = double jump)   Dash: Shift / E',
    howtoTouch: 'Stick to move, JUMP twice to double jump, DASH to zoom!',
    jump: 'JUMP', dash: 'DASH', go: 'GO!', checkpoint: 'CHECKPOINT!', bigStar: 'BIG STAR!', fever: 'RAINBOW FEVER!', boing: 'BOING!',
    clear: 'STAGE CLEAR!', time: 'TIME', score: 'SCORE', newBest: 'NEW BEST!', next: 'NEXT STAGE', replay: 'PLAY AGAIN', menu: 'MENU',
    starsGot: 'BIG STARS', critters: 'POPS', oops: 'OOPS! OUT OF HEARTS', oopsSub: 'So close! Try again from the last flag?',
    retry: 'RESTART STAGE', resume: 'KEEP PLAYING', paused: 'TAKING A BREAK', notEnough: 'Collect more coins to get this friend!',
    unlocked: '{name} joined your team!', allClear: 'You cleared every world! Try Surprise Remix!',
    adCoins: 'WATCH AD: +150 BONUS COINS', adDouble: 'WATCH AD: DOUBLE STAGE COINS', adRevive: 'WATCH AD: CONTINUE WITH FULL HEARTS',
    adCooldown: 'NEXT BONUS IN {s}s', adLoading: 'Loading your ad...', adBreak: 'Quick break...',
    adOkCoins: '+150 bonus coins! Thanks for watching!', adOkDouble: 'Stage coins doubled! +{n}', adOkRevive: 'Full hearts! Back at the flag - go go go!',
    adNone: 'No ad is available right now. Try again in a bit!', adSkipped: 'The ad was not finished, so no reward this time.',
    saveWarn: 'Could not load your cloud save, so progress will not be saved this session.',
    devAdTitle: 'AD SIMULATOR (local test)', devAdWatch: 'Watch to the end (reward)', devAdClose: 'Close early (no reward)',
  },
  id: {
    subtitle: 'Petualangan Koin', play: 'MAIN', stages: 'PANGGUNG', animals: 'HEWAN', back: 'KEMBALI',
    best: 'TERBAIK', coins: 'KOIN', select: 'PILIH', selected: 'DIPAKAI', buy: 'AMBIL {n}', locked: 'TERKUNCI',
    perk_speed: 'Kaki lincah: lari +10% lebih cepat', perk_jump: 'Kaki pegas: lompatan +15% lebih tinggi', perk_heart: 'Pelukan besar: +1 hati ekstra',
    perk_pad: 'Raja boing: pantulan jamur +25%', perk_magnet: 'Hidung tajam: magnet koin lebih luas', perk_coins: 'Perut beruntung: bonus koin +20%',
    perk_dash: 'Ekor kilat: dash lebih cepat terisi',
    sp_cat: 'Kucing', sp_bunny: 'Kelinci', sp_bear: 'Beruang', sp_frog: 'Katak', sp_puppy: 'Anak Anjing', sp_panda: 'Panda', sp_fox: 'Rubah',
    st_meadow: 'Taman Padang Cerah', st_sky: 'Langit Awan Permen', st_beach: 'Pulau Pantai Membal', st_snow: 'Puncak Salju Marshmallow', st_remix: 'Remix Kejutan',
    remixDesc: 'Panggung acak baru setiap main!', stageLocked: 'Selesaikan panggung sebelumnya dulu',
    howto: 'Gerak: WASD / Panah   Lompat: Spasi (2x = lompat ganda)   Dash: Shift / E',
    howtoTouch: 'Stik untuk gerak, LOMPAT 2x untuk lompat ganda, DASH untuk melesat!',
    jump: 'LOMPAT', dash: 'DASH', go: 'AYO!', checkpoint: 'CHECKPOINT!', bigStar: 'BINTANG BESAR!', fever: 'DEMAM PELANGI!', boing: 'BOING!',
    clear: 'PANGGUNG SELESAI!', time: 'WAKTU', score: 'SKOR', newBest: 'REKOR BARU!', next: 'LANJUT', replay: 'MAIN LAGI', menu: 'MENU',
    starsGot: 'BINTANG BESAR', critters: 'LETUSAN', oops: 'UPS! HATI HABIS', oopsSub: 'Sedikit lagi! Coba lagi dari bendera terakhir?',
    retry: 'ULANG PANGGUNG', resume: 'LANJUT MAIN', paused: 'ISTIRAHAT DULU', notEnough: 'Kumpulkan koin lagi untuk teman ini!',
    unlocked: '{name} bergabung dengan timmu!', allClear: 'Semua dunia selesai! Coba Remix Kejutan!',
    adCoins: 'TONTON IKLAN: +150 KOIN BONUS', adDouble: 'TONTON IKLAN: KOIN PANGGUNG 2X', adRevive: 'TONTON IKLAN: LANJUT DENGAN HATI PENUH',
    adCooldown: 'BONUS BERIKUTNYA {s} DTK', adLoading: 'Memuat iklan...', adBreak: 'Jeda sebentar...',
    adOkCoins: '+150 koin bonus! Terima kasih sudah menonton!', adOkDouble: 'Koin panggung jadi 2x! +{n}', adOkRevive: 'Hati penuh! Kembali ke bendera - ayo!',
    adNone: 'Belum ada iklan saat ini. Coba lagi sebentar lagi!', adSkipped: 'Iklan belum selesai, jadi belum ada hadiah.',
    saveWarn: 'Save cloud tidak bisa dimuat, jadi progres tidak disimpan di sesi ini.',
    devAdTitle: 'SIMULATOR IKLAN (tes lokal)', devAdWatch: 'Tonton sampai selesai (hadiah)', devAdClose: 'Tutup lebih awal (tanpa hadiah)',
  },
};
let lang = 'en';
export function setLanguage(tag) { lang = /^id(\b|-|_)/i.test(String(tag || '')) ? 'id' : 'en'; }
export function getLang() { return lang; }
export function t(key, vars) {
  let s = (STR[lang] && STR[lang][key]) || STR.en[key] || key;
  if (vars) for (const k of Object.keys(vars)) s = s.replace('{' + k + '}', vars[k]);
  return s;
}
