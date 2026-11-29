const ROMAN = { ii: '2', iii: '3', iv: '4', v: '5', vi: '6', vii: '7', viii: '8', ix: '9', x: '10' };

// Compare titles loosely: "Hades™" = "hades", "Ōkami HD" = "Okami HD", "The Guild II" = "The Guild 2".
export const normalize = (s) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '') // strip accents
    .toLowerCase().replace(/[™®©]/g, '').replace(/[^a-z0-9]+/g, ' ').trim()
    .split(' ').map((w) => ROMAN[w] ?? w).join(' ');
