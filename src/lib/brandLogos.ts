export interface BrandMatch {
  id: string;
  label: string;
  domain: string;
  color: string;
  monogram: string;
  /** Slug oficial em simpleicons.org para SVG vetorial nítido */
  simpleIconSlug?: string;
  /** Cor opcional do SVG no simpleicons (ex: #FFFFFF em fundos escuros) */
  svgColor?: string;
  /** Fundo escuro especial para logos que brilham melhor em preto (ex: Netflix, Uber, Apple) */
  darkBadgeBg?: boolean;
}

export interface BrandLogoCandidate {
  url: string;
  kind: 'svg' | 'favicon';
}

interface BrandRule extends BrandMatch {
  keywords: string[];
}

/**
 * Catálogo local de marcas oficiais (Portugal + Streaming/Tech globais).
 * Apenas o domínio genérico da marca reconhecida é pedido para obter o ícone oficial;
 * o nome real da conta nunca é enviado para fora do dispositivo.
 */
const BRAND_RULES: BrandRule[] = [
  // --- Streaming & Entretenimento ---
  {
    id: 'netflix',
    label: 'Netflix',
    domain: 'netflix.com',
    color: '#E50914',
    monogram: 'N',
    simpleIconSlug: 'netflix',
    darkBadgeBg: true,
    keywords: ['netflix'],
  },
  {
    id: 'spotify',
    label: 'Spotify',
    domain: 'spotify.com',
    color: '#1DB954',
    monogram: 'S',
    simpleIconSlug: 'spotify',
    darkBadgeBg: true,
    keywords: ['spotify'],
  },
  {
    id: 'disney',
    label: 'Disney+',
    domain: 'disneyplus.com',
    color: '#113CCF',
    monogram: 'D+',
    keywords: ['disney', 'disney+', 'disneyplus'],
  },
  {
    id: 'max',
    label: 'Max / HBO',
    domain: 'max.com',
    color: '#002BE7',
    monogram: 'M',
    keywords: ['hbo', 'hbo max', 'hbomax', ' max '],
  },
  {
    id: 'prime',
    label: 'Amazon Prime',
    domain: 'primevideo.com',
    color: '#00A8E1',
    monogram: 'P',
    keywords: ['amazon prime', 'prime video', 'primevideo', 'amazon'],
  },
  {
    id: 'youtube',
    label: 'YouTube',
    domain: 'youtube.com',
    color: '#FF0000',
    monogram: 'YT',
    simpleIconSlug: 'youtube',
    keywords: ['youtube', 'yt premium', 'yt music'],
  },
  {
    id: 'icloud',
    label: 'iCloud',
    domain: 'icloud.com',
    color: '#3693F3',
    monogram: 'iC',
    simpleIconSlug: 'icloud',
    keywords: ['icloud'],
  },
  {
    id: 'apple',
    label: 'Apple',
    domain: 'apple.com',
    color: '#1D1D1F',
    monogram: 'A',
    simpleIconSlug: 'apple',
    svgColor: '#FFFFFF',
    darkBadgeBg: true,
    keywords: ['apple tv', 'apple music', 'apple one', 'applecare', 'apple'],
  },
  {
    id: 'sporttv',
    label: 'Sport TV',
    domain: 'sporttv.pt',
    color: '#006837',
    monogram: 'STV',
    keywords: ['sport tv', 'sporttv'],
  },
  {
    id: 'dazn',
    label: 'DAZN / Eleven',
    domain: 'dazn.com',
    color: '#0C161C',
    monogram: 'DZ',
    simpleIconSlug: 'dazn',
    svgColor: '#FFFFFF',
    darkBadgeBg: true,
    keywords: ['dazn', 'eleven sports', 'eleven'],
  },
  {
    id: 'skyshowtime',
    label: 'SkyShowtime',
    domain: 'skyshowtime.com',
    color: '#1E2A78',
    monogram: 'SS',
    keywords: ['skyshowtime'],
  },
  {
    id: 'twitch',
    label: 'Twitch',
    domain: 'twitch.tv',
    color: '#9146FF',
    monogram: 'TW',
    simpleIconSlug: 'twitch',
    keywords: ['twitch'],
  },
  {
    id: 'crunchyroll',
    label: 'Crunchyroll',
    domain: 'crunchyroll.com',
    color: '#F47521',
    monogram: 'CR',
    simpleIconSlug: 'crunchyroll',
    keywords: ['crunchyroll'],
  },

  // --- Cloud, IA, Gaming & Software ---
  {
    id: 'gemini',
    label: 'Google Gemini',
    domain: 'gemini.google.com',
    color: '#4E79F5',
    monogram: '✦',
    simpleIconSlug: 'googlegemini',
    keywords: ['gemini'],
  },
  {
    id: 'openai',
    label: 'ChatGPT / OpenAI',
    domain: 'chatgpt.com',
    color: '#10A37F',
    monogram: 'AI',
    keywords: ['chatgpt', 'openai'],
  },
  {
    id: 'claude',
    label: 'Claude',
    domain: 'claude.ai',
    color: '#D97757',
    monogram: 'CL',
    simpleIconSlug: 'claude',
    keywords: ['claude', 'anthropic'],
  },
  {
    id: 'google',
    label: 'Google One',
    domain: 'one.google.com',
    color: '#4285F4',
    monogram: 'G',
    simpleIconSlug: 'google',
    keywords: ['google one', 'google drive', 'google workspace'],
  },
  {
    id: 'microsoft',
    label: 'Microsoft 365 / Xbox',
    domain: 'microsoft.com',
    color: '#00A4EF',
    monogram: 'MS',
    keywords: ['microsoft', 'office 365', 'onedrive', 'xbox', 'game pass', 'gamepass'],
  },
  {
    id: 'playstation',
    label: 'PlayStation',
    domain: 'playstation.com',
    color: '#003791',
    monogram: 'PS',
    simpleIconSlug: 'playstation',
    keywords: ['playstation', 'ps plus', 'psplus', 'psn'],
  },
  {
    id: 'nintendo',
    label: 'Nintendo',
    domain: 'nintendo.com',
    color: '#E60012',
    monogram: 'NT',
    keywords: ['nintendo'],
  },
  {
    id: 'steam',
    label: 'Steam',
    domain: 'steampowered.com',
    color: '#1B2838',
    monogram: 'ST',
    simpleIconSlug: 'steam',
    svgColor: '#FFFFFF',
    darkBadgeBg: true,
    keywords: ['steam'],
  },
  {
    id: 'adobe',
    label: 'Adobe',
    domain: 'adobe.com',
    color: '#FF0000',
    monogram: 'Ad',
    keywords: ['adobe', 'photoshop', 'lightroom', 'creative cloud'],
  },
  {
    id: 'canva',
    label: 'Canva',
    domain: 'canva.com',
    color: '#00C4CC',
    monogram: 'CV',
    keywords: ['canva'],
  },
  {
    id: 'dropbox',
    label: 'Dropbox',
    domain: 'dropbox.com',
    color: '#0061FF',
    monogram: 'DB',
    simpleIconSlug: 'dropbox',
    keywords: ['dropbox'],
  },
  {
    id: 'nordvpn',
    label: 'NordVPN',
    domain: 'nordvpn.com',
    color: '#4687FF',
    monogram: 'NV',
    simpleIconSlug: 'nordvpn',
    keywords: ['nordvpn', 'nord vpn'],
  },
  {
    id: 'ubereats',
    label: 'Uber Eats',
    domain: 'ubereats.com',
    color: '#06C167',
    monogram: 'UE',
    simpleIconSlug: 'ubereats',
    darkBadgeBg: true,
    keywords: ['uber eats', 'ubereats'],
  },
  {
    id: 'uber',
    label: 'Uber',
    domain: 'uber.com',
    color: '#111111',
    monogram: 'U',
    simpleIconSlug: 'uber',
    svgColor: '#FFFFFF',
    darkBadgeBg: true,
    keywords: ['uber', 'uber one'],
  },
  {
    id: 'glovo',
    label: 'Glovo',
    domain: 'glovoapp.com',
    color: '#FFC244',
    monogram: 'GL',
    keywords: ['glovo'],
  },
  {
    id: 'bolt',
    label: 'Bolt',
    domain: 'bolt.eu',
    color: '#34D186',
    monogram: 'B',
    keywords: ['bolt'],
  },

  // --- Supermercados, Restauração, Combustível & Dia a Dia (Portugal) ---
  {
    id: 'continente',
    label: 'Continente',
    domain: 'continente.pt',
    color: '#E30613',
    monogram: 'CT',
    keywords: ['continente'],
  },
  {
    id: 'pingodoce',
    label: 'Pingo Doce',
    domain: 'pingodoce.pt',
    color: '#78BE20',
    monogram: 'PD',
    keywords: ['pingo doce', 'pingodoce'],
  },
  {
    id: 'lidl',
    label: 'Lidl',
    domain: 'lidl.pt',
    color: '#0050AA',
    monogram: 'LD',
    simpleIconSlug: 'lidl',
    keywords: ['lidl'],
  },
  {
    id: 'mercadona',
    label: 'Mercadona',
    domain: 'mercadona.es',
    color: '#00A651',
    monogram: 'MC',
    keywords: ['mercadona'],
  },
  {
    id: 'auchan',
    label: 'Auchan',
    domain: 'auchan.pt',
    color: '#E2001A',
    monogram: 'AU',
    keywords: ['auchan', 'jumbo'],
  },
  {
    id: 'aldi',
    label: 'ALDI',
    domain: 'aldi.pt',
    color: '#00559B',
    monogram: 'AL',
    keywords: ['aldi'],
  },
  {
    id: 'mcdonalds',
    label: "McDonald's",
    domain: 'mcdonalds.pt',
    color: '#FFBC0D',
    monogram: 'M',
    simpleIconSlug: 'mcdonalds',
    darkBadgeBg: true,
    keywords: ['mcdonald', 'macdonald', 'mc donald'],
  },
  {
    id: 'burgerking',
    label: 'Burger King',
    domain: 'burgerking.pt',
    color: '#D62300',
    monogram: 'BK',
    simpleIconSlug: 'burgerking',
    keywords: ['burger king', 'burgerking'],
  },
  {
    id: 'kfc',
    label: 'KFC',
    domain: 'kfc.pt',
    color: '#E4002B',
    monogram: 'KFC',
    simpleIconSlug: 'kfc',
    keywords: ['kfc'],
  },
  {
    id: 'starbucks',
    label: 'Starbucks',
    domain: 'starbucks.pt',
    color: '#00704A',
    monogram: 'SB',
    simpleIconSlug: 'starbucks',
    keywords: ['starbucks'],
  },
  {
    id: 'iqos',
    label: 'IQOS',
    domain: 'iqos.com',
    color: '#00A5B5',
    monogram: 'IQ',
    keywords: ['iqos', 'terea', 'heets'],
  },
  {
    id: 'bp',
    label: 'BP',
    domain: 'bp.com',
    color: '#009900',
    monogram: 'BP',
    keywords: ['bp'],
  },
  {
    id: 'prio',
    label: 'Prio',
    domain: 'prio.pt',
    color: '#009FE3',
    monogram: 'PR',
    keywords: ['prio'],
  },
  {
    id: 'cepsa',
    label: 'Cepsa / Moeve',
    domain: 'cepsa.pt',
    color: '#E30613',
    monogram: 'CP',
    keywords: ['cepsa', 'moeve'],
  },
  {
    id: 'worten',
    label: 'Worten',
    domain: 'worten.pt',
    color: '#E30613',
    monogram: 'W',
    keywords: ['worten'],
  },
  {
    id: 'fnac',
    label: 'FNAC',
    domain: 'fnac.pt',
    color: '#E1A925',
    monogram: 'FN',
    keywords: ['fnac'],
  },
  {
    id: 'ikea',
    label: 'IKEA',
    domain: 'ikea.com',
    color: '#0058A3',
    monogram: 'IK',
    simpleIconSlug: 'ikea',
    keywords: ['ikea'],
  },
  {
    id: 'decathlon',
    label: 'Decathlon',
    domain: 'decathlon.pt',
    color: '#0082C3',
    monogram: 'DC',
    keywords: ['decathlon'],
  },
  {
    id: 'zara',
    label: 'Zara',
    domain: 'zara.com',
    color: '#111111',
    monogram: 'Z',
    simpleIconSlug: 'zara',
    svgColor: '#FFFFFF',
    darkBadgeBg: true,
    keywords: ['zara'],
  },
  {
    id: 'wells',
    label: 'Wells',
    domain: 'wells.pt',
    color: '#E6007E',
    monogram: 'WL',
    keywords: ['wells'],
  },
  {
    id: 'cp',
    label: 'CP - Comboios',
    domain: 'cp.pt',
    color: '#007A33',
    monogram: 'CP',
    keywords: ['cp', 'comboio'],
  },

  // --- Telecomunicações Portugal ---
  {
    id: 'meo',
    label: 'MEO',
    domain: 'meo.pt',
    color: '#0099A8',
    monogram: 'MEO',
    keywords: ['meo', 'altice', 'moche'],
  },
  {
    id: 'nos',
    label: 'NOS',
    domain: 'nos.pt',
    color: '#111111',
    monogram: 'NOS',
    keywords: ['nos fibra', 'nos ', ' nos', 'wtf'],
  },
  {
    id: 'vodafone',
    label: 'Vodafone',
    domain: 'vodafone.pt',
    color: '#E60000',
    monogram: 'VF',
    simpleIconSlug: 'vodafone',
    keywords: ['vodafone', 'yorn'],
  },
  {
    id: 'digi',
    label: 'DIGI',
    domain: 'digi.pt',
    color: '#0055A5',
    monogram: 'DIGI',
    keywords: ['digi'],
  },
  {
    id: 'woo',
    label: 'WOO',
    domain: 'woo.pt',
    color: '#6C2BD9',
    monogram: 'WOO',
    keywords: ['woo'],
  },
  {
    id: 'uzo',
    label: 'UZO',
    domain: 'uzo.pt',
    color: '#00B2A9',
    monogram: 'UZO',
    keywords: ['uzo'],
  },
  {
    id: 'amigo',
    label: 'Amigo',
    domain: 'oteuamigo.pt',
    color: '#E6007E',
    monogram: 'AM',
    keywords: ['amigo'],
  },
  {
    id: 'nowo',
    label: 'NOWO',
    domain: 'nowo.pt',
    color: '#FF6B00',
    monogram: 'NW',
    keywords: ['nowo'],
  },
  {
    id: 'starlink',
    label: 'Starlink',
    domain: 'starlink.com',
    color: '#111111',
    monogram: 'SL',
    keywords: ['starlink'],
  },

  // --- Energia & Água Portugal ---
  {
    id: 'edp',
    label: 'EDP',
    domain: 'edp.pt',
    color: '#22C55E',
    monogram: 'EDP',
    keywords: ['edp', 'su eletricidade'],
  },
  {
    id: 'galp',
    label: 'Galp',
    domain: 'galp.com',
    color: '#FF5000',
    monogram: 'G',
    keywords: ['galp'],
  },
  {
    id: 'endesa',
    label: 'Endesa',
    domain: 'endesa.pt',
    color: '#005EB8',
    monogram: 'EN',
    keywords: ['endesa'],
  },
  {
    id: 'iberdrola',
    label: 'Iberdrola',
    domain: 'iberdrola.pt',
    color: '#5C881A',
    monogram: 'IB',
    keywords: ['iberdrola'],
  },
  {
    id: 'goldenergy',
    label: 'Goldenergy',
    domain: 'goldenergy.pt',
    color: '#F59E0B',
    monogram: 'GE',
    keywords: ['goldenergy'],
  },
  {
    id: 'plenitude',
    label: 'Plenitude',
    domain: 'eniplenitude.pt',
    color: '#00A859',
    monogram: 'PL',
    keywords: ['plenitude'],
  },
  {
    id: 'repsol',
    label: 'Repsol',
    domain: 'repsol.pt',
    color: '#FF8200',
    monogram: 'RP',
    keywords: ['repsol'],
  },
  {
    id: 'epal',
    label: 'EPAL',
    domain: 'epal.pt',
    color: '#0077C8',
    monogram: 'EP',
    keywords: ['epal'],
  },

  // --- Automóvel, Portagens & Seguros Portugal ---
  {
    id: 'viaverde',
    label: 'Via Verde',
    domain: 'viaverde.pt',
    color: '#00843D',
    monogram: 'VV',
    keywords: ['via verde', 'viaverde'],
  },
  {
    id: 'fidelidade',
    label: 'Fidelidade',
    domain: 'fidelidade.pt',
    color: '#C8102E',
    monogram: 'FD',
    keywords: ['fidelidade'],
  },
  {
    id: 'ageas',
    label: 'Ageas',
    domain: 'ageas.pt',
    color: '#0072CE',
    monogram: 'AG',
    keywords: ['ageas'],
  },
  {
    id: 'allianz',
    label: 'Allianz',
    domain: 'allianz.pt',
    color: '#003781',
    monogram: 'AZ',
    keywords: ['allianz'],
  },
  {
    id: 'tranquilidade',
    label: 'Tranquilidade / Generali',
    domain: 'tranquilidade.pt',
    color: '#006847',
    monogram: 'TR',
    keywords: ['tranquilidade', 'generali'],
  },
  {
    id: 'okseguros',
    label: 'OK! Seguros',
    domain: 'okseguros.pt',
    color: '#E4002B',
    monogram: 'OK',
    keywords: ['ok seguros', 'ok! seguros', 'ok teleseguros'],
  },
  {
    id: 'zurich',
    label: 'Zurich',
    domain: 'zurich.com.pt',
    color: '#2167AE',
    monogram: 'ZU',
    keywords: ['zurich'],
  },
  {
    id: 'mapfre',
    label: 'Mapfre',
    domain: 'mapfre.pt',
    color: '#D81E05',
    monogram: 'MP',
    keywords: ['mapfre'],
  },
  {
    id: 'medis',
    label: 'Médis',
    domain: 'medis.pt',
    color: '#00A3E0',
    monogram: 'MD',
    keywords: ['medis'],
  },
  {
    id: 'multicare',
    label: 'Multicare',
    domain: 'multicare.pt',
    color: '#D50032',
    monogram: 'MC',
    keywords: ['multicare'],
  },

  // --- Bancos & Estado (Portugal) ---
  {
    id: 'financas',
    label: 'Finanças / AT',
    domain: 'gov.pt',
    color: '#006633',
    monogram: 'AT',
    keywords: ['financas', 'autoridade tributaria', 'iuc', 'imi', 'irs'],
  },
  {
    id: 'millennium',
    label: 'Millennium BCP',
    domain: 'millenniumbcp.pt',
    color: '#D40058',
    monogram: 'BCP',
    keywords: ['millennium', 'bcp'],
  },
  {
    id: 'cgd',
    label: 'Caixa Geral de Depósitos',
    domain: 'cgd.pt',
    color: '#005CA9',
    monogram: 'CGD',
    keywords: ['cgd', 'caixa geral'],
  },
  {
    id: 'santander',
    label: 'Santander',
    domain: 'santander.pt',
    color: '#EC0000',
    monogram: 'ST',
    keywords: ['santander'],
  },
  {
    id: 'novobanco',
    label: 'Novobanco',
    domain: 'novobanco.pt',
    color: '#00965E',
    monogram: 'NB',
    keywords: ['novobanco', 'novo banco'],
  },
  {
    id: 'activobank',
    label: 'ActivoBank',
    domain: 'activobank.pt',
    color: '#0055A5',
    monogram: 'AB',
    keywords: ['activobank', 'activo bank'],
  },
  {
    id: 'bpi',
    label: 'Banco BPI',
    domain: 'bancobpi.pt',
    color: '#F36F21',
    monogram: 'BPI',
    keywords: ['bpi'],
  },
  {
    id: 'revolut',
    label: 'Revolut',
    domain: 'revolut.com',
    color: '#191C1F',
    monogram: 'R',
    simpleIconSlug: 'revolut',
    svgColor: '#FFFFFF',
    darkBadgeBg: true,
    keywords: ['revolut'],
  },

  // --- Ginásios Portugal ---
  {
    id: 'solinca',
    label: 'Solinca',
    domain: 'solinca.pt',
    color: '#E30613',
    monogram: 'SL',
    keywords: ['solinca'],
  },
  {
    id: 'fitnesshut',
    label: 'Fitness Hut / VivaGym',
    domain: 'vivagym.pt',
    color: '#FF5A00',
    monogram: 'FH',
    keywords: ['fitness hut', 'fitnesshut', 'vivagym'],
  },
  {
    id: 'holmesplace',
    label: 'Holmes Place',
    domain: 'holmesplace.com',
    color: '#00A3E0',
    monogram: 'HP',
    keywords: ['holmes place'],
  },
];

function normalizeText(input: string): string {
  return ` ${input
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')} `;
}

/**
 * Deteta automaticamente se o nome da conta corresponde a uma marca conhecida.
 */
export function detectBrandFromName(billName: string): BrandMatch | null {
  if (!billName || billName.trim().length < 2) return null;
  const normalized = normalizeText(billName);

  for (const rule of BRAND_RULES) {
    for (const kw of rule.keywords) {
      const cleanKw = kw.trim();
      if (cleanKw.length <= 3) {
        const regex = new RegExp(
          `(^|[^a-z0-9])${cleanKw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z0-9]|$)`
        );
        if (regex.test(normalized)) {
          return rule;
        }
      } else if (normalized.includes(cleanKw)) {
        return rule;
      }
    }
  }

  return null;
}

/**
 * Devolve uma lista ordenada de candidatos de logo oficial (SVG vetorial -> Favicon 128px).
 */
export function getBrandLogoCandidates(brand: BrandMatch): BrandLogoCandidate[] {
  const list: BrandLogoCandidate[] = [];
  if (brand.simpleIconSlug) {
    const hex = (brand.svgColor || brand.color).replace('#', '');
    list.push({
      url: `https://cdn.simpleicons.org/${encodeURIComponent(brand.simpleIconSlug)}/${hex}`,
      kind: 'svg',
    });
  }
  if (brand.domain) {
    list.push({
      url: `https://www.google.com/s2/favicons?domain=${encodeURIComponent(brand.domain)}&sz=128`,
      kind: 'favicon',
    });
  }
  return list;
}
