import type { Asset, Notebook, Page, PageElement } from '../types'
import { createElement, createNotebook, createPage } from './notebook'
import { todayISO } from './utils'

function svgAsset(kind: 'tuscany' | 'coast' | 'lavender'): Asset {
  const grain = `
    <filter id="grain">
      <feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="3" stitchTiles="stitch"/>
      <feColorMatrix type="saturate" values="0"/>
      <feComponentTransfer><feFuncA type="linear" slope="0.12"/></feComponentTransfer>
    </filter>
    <filter id="soft"><feGaussianBlur stdDeviation="18"/></filter>
    <linearGradient id="vignette" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#3b2d1f" stop-opacity="0.08"/>
      <stop offset="60%" stop-color="#3b2d1f" stop-opacity="0"/>
      <stop offset="100%" stop-color="#3b2d1f" stop-opacity="0.2"/>
    </linearGradient>
  `

  let content = ''
  if (kind === 'tuscany') {
    content = `
      <defs>
        ${grain}
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#f6e6cd"/>
          <stop offset="55%" stop-color="#f0d3ab"/>
          <stop offset="100%" stop-color="#e8c096"/>
        </linearGradient>
        <linearGradient id="hillA" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#c9b476"/>
          <stop offset="100%" stop-color="#a89b61"/>
        </linearGradient>
        <linearGradient id="hillB" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#99a06a"/>
          <stop offset="100%" stop-color="#7d8b5b"/>
        </linearGradient>
        <linearGradient id="hillC" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#78855b"/>
          <stop offset="100%" stop-color="#5a6b4f"/>
        </linearGradient>
      </defs>
      <rect width="1200" height="900" fill="url(#sky)"/>
      <circle cx="852" cy="238" r="96" fill="#f2c98d" opacity="0.9"/>
      <circle cx="852" cy="238" r="140" fill="#f2c98d" opacity="0.18" filter="url(#soft)"/>
      <path d="M0 520 C 180 430, 340 470, 520 492 C 720 516, 900 460, 1200 500 L1200 900 L0 900 Z" fill="url(#hillA)"/>
      <path d="M0 610 C 160 540, 300 586, 470 590 C 700 596, 880 540, 1200 608 L1200 900 L0 900 Z" fill="url(#hillB)"/>
      <path d="M0 712 C 220 650, 380 700, 560 706 C 800 714, 980 650, 1200 700 L1200 900 L0 900 Z" fill="url(#hillC)"/>
      <g fill="#4c5b42" opacity="0.92">
        <ellipse cx="312" cy="612" rx="14" ry="52"/>
        <ellipse cx="352" cy="626" rx="11" ry="40"/>
        <ellipse cx="382" cy="640" rx="9" ry="32"/>
        <ellipse cx="742" cy="610" rx="12" ry="46"/>
        <ellipse cx="776" cy="626" rx="9" ry="34"/>
        <ellipse cx="930" cy="676" rx="15" ry="56"/>
      </g>
      <g opacity="0.65" stroke="#7c6b4a" stroke-width="2" fill="none">
        <path d="M90 800 C 260 760, 430 790, 600 774"/>
        <path d="M120 830 C 300 800, 470 820, 650 806"/>
        <path d="M760 810 C 900 780, 1040 800, 1180 782"/>
      </g>
      <g fill="#f4ead9" opacity="0.9">
        <rect x="560" y="600" width="70" height="34" rx="2"/>
        <path d="M552 602 L595 574 L638 602 Z" fill="#a46a48"/>
        <rect x="640" y="614" width="34" height="20" rx="1"/>
        <path d="M636 616 L657 600 L678 616 Z" fill="#a46a48"/>
      </g>
      <rect width="1200" height="900" fill="url(#vignette)"/>
      <rect width="1200" height="900" filter="url(#grain)" opacity="0.55" style="mix-blend-mode:multiply"/>
    `
  } else if (kind === 'coast') {
    content = `
      <defs>
        ${grain}
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#e8e0ce"/>
          <stop offset="60%" stop-color="#dfd8c4"/>
          <stop offset="100%" stop-color="#cfcbb8"/>
        </linearGradient>
        <linearGradient id="sea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#7f9a94"/>
          <stop offset="55%" stop-color="#5f7f7c"/>
          <stop offset="100%" stop-color="#46696b"/>
        </linearGradient>
        <linearGradient id="cliff" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#d8bd92"/>
          <stop offset="100%" stop-color="#a78b62"/>
        </linearGradient>
      </defs>
      <rect width="1200" height="900" fill="url(#sky)"/>
      <circle cx="760" cy="200" r="72" fill="#f5e7c9" opacity="0.9"/>
      <path d="M0 520 L1200 500 L1200 900 L0 900 Z" fill="url(#sea)"/>
      <path d="M0 520 C 210 480, 360 512, 520 508 C 760 502, 940 470, 1200 500 L1200 900 L0 900 Z" fill="#a4b3a2" opacity="0.4"/>
      <g stroke="#d9e4d9" stroke-width="2" fill="none" opacity="0.55">
        <path d="M80 640 C 240 620, 360 650, 520 636"/>
        <path d="M560 700 C 700 682, 860 704, 1040 688"/>
        <path d="M240 780 C 420 760, 580 784, 760 766"/>
        <path d="M840 580 C 960 570, 1080 582, 1180 574"/>
      </g>
      <path d="M0 540 L0 900 L230 900 C 210 810, 190 742, 250 690 C 300 648, 380 640, 430 560 Z" fill="url(#cliff)"/>
      <path d="M960 520 L1200 500 L1200 900 L900 900 C 880 800, 918 724, 940 640 Z" fill="url(#cliff)"/>
      <g fill="#f6efdf">
        <rect x="78" y="640" width="54" height="36" rx="2"/>
        <rect x="140" y="650" width="42" height="30" rx="2"/>
        <rect x="122" y="604" width="38" height="40" rx="2"/>
        <path d="M68 642 L105 612 L142 642 Z" fill="#a66a4c"/>
        <path d="M112 606 L140 582 L170 606 Z" fill="#a66a4c"/>
        <rect x="1010" y="676" width="48" height="32" rx="2"/>
        <rect x="1058" y="688" width="36" height="24" rx="2"/>
        <path d="M1000 678 L1034 652 L1068 678 Z" fill="#a66a4c"/>
      </g>
      <g>
        <path d="M700 626 L700 700" stroke="#5b4a37" stroke-width="4"/>
        <path d="M700 628 L760 680 L700 680 Z" fill="#f3ecdd"/>
        <path d="M700 640 L656 690 L700 690 Z" fill="#e6dbc4"/>
        <path d="M646 706 C 686 696, 716 716, 762 704" stroke="#425f60" stroke-width="6" fill="none"/>
      </g>
      <g fill="#d8c9ae" opacity="0.8">
        <ellipse cx="300" cy="560" rx="40" ry="7"/>
        <ellipse cx="330" cy="570" rx="22" ry="5"/>
      </g>
      <rect width="1200" height="900" fill="url(#vignette)"/>
      <rect width="1200" height="900" filter="url(#grain)" opacity="0.5" style="mix-blend-mode:multiply"/>
    `
  } else {
    content = `
      <defs>
        ${grain}
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#f1e3cb"/>
          <stop offset="100%" stop-color="#e4c9a5"/>
        </linearGradient>
        <linearGradient id="field" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#8c7c9b"/>
          <stop offset="100%" stop-color="#665f7d"/>
        </linearGradient>
      </defs>
      <rect width="1200" height="900" fill="url(#sky)"/>
      <circle cx="290" cy="210" r="64" fill="#f5dcae" opacity="0.9"/>
      <path d="M0 520 C 260 470, 500 508, 720 492 C 920 478, 1080 500, 1200 488 L1200 900 L0 900 Z" fill="#b0a06e"/>
      <g>
        <path d="M560 500 L720 468 L860 500 L860 570 L560 570 Z" fill="#ece0c9"/>
        <path d="M540 502 L710 452 L880 502 Z" fill="#a96b48"/>
        <rect x="690" y="520" width="42" height="50" fill="#7d5d42"/>
        <rect x="600" y="522" width="34" height="30" fill="#9d8f77"/>
        <rect x="792" y="522" width="30" height="30" fill="#9d8f77"/>
      </g>
      <path d="M0 610 C 300 560, 620 610, 1200 570 L1200 900 L0 900 Z" fill="url(#field)"/>
      <g stroke="#c3a7c9" stroke-width="5" opacity="0.7">
        <path d="M140 900 C 320 760, 700 700, 1180 632"/>
        <path d="M260 900 C 430 790, 760 730, 1200 676"/>
        <path d="M400 900 C 560 820, 860 770, 1200 722"/>
        <path d="M560 900 C 700 850, 950 800, 1200 770"/>
        <path d="M720 900 C 830 870, 1020 830, 1200 812"/>
      </g>
      <g fill="#5e5870" opacity="0.85">
        <ellipse cx="190" cy="640" rx="12" ry="40"/>
        <ellipse cx="218" cy="652" rx="9" ry="32"/>
      </g>
      <rect width="1200" height="900" fill="url(#vignette)"/>
      <rect width="1200" height="900" filter="url(#grain)" opacity="0.55" style="mix-blend-mode:multiply"/>
    `
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="900" viewBox="0 0 1200 900">${content}</svg>`
  const dataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
  const names = { tuscany: 'Collines toscanes', coast: 'Côte amalfitaine', lavender: 'Champs de lavande' }
  return {
    id: `seed_${kind}`,
    dataUrl,
    width: 1200,
    height: 900,
    name: names[kind],
    createdAt: new Date().toISOString(),
  }
}

function photo(
  assetId: string,
  partial: Partial<PageElement> = {},
): PageElement {
  return createElement('photo', {
    assetId,
    photoStyle: 'polaroid',
    ...partial,
  })
}

export function createWelcomeContent(): { notebook: Notebook; assets: Asset[] } {
  const tuscany = svgAsset('tuscany')
  const coast = svgAsset('coast')
  const lavender = svgAsset('lavender')
  const created = new Date().toISOString()
  const date = todayISO()

  const notebook = createNotebook({
    title: 'Carnet de bienvenue',
    subtitle: 'Un aperçu de votre atelier de souvenirs',
    createdAt: date,
    cover: {
      color: '#9c5741',
      style: 'linen',
      imageId: tuscany.id,
      ribbon: '#cfae7c',
    },
    withIntroPage: true,
  })

  const tuscanPage: Page = createPage({
    title: 'Escapade en Toscane',
    date,
    category: 'Voyage',
    background: 'plain',
    place: { name: 'Sienne, Toscane', lat: 43.3188, lng: 11.3308, country: 'Italie' },
    elements: [
      createElement('subheading', {
        x: 0.1, y: 0.1, w: 0.6, h: 0.04, text: 'ITALIE · TOSCANE', fontSize: 1.8, color: '#8a7659',
      }, 1),
      createElement('heading', {
        x: 0.1, y: 0.135, w: 0.8, h: 0.12, text: 'Escapade en Toscane', fontSize: 6.8,
      }, 2),
      createElement('date', {
        x: 0.1, y: 0.245, w: 0.3, h: 0.04, text: date, fontSize: 1.8, color: '#8a7659',
      }, 3),
      photo(tuscany.id, {
        x: 0.1, y: 0.31, w: 0.8, h: 0.44, rotation: -1.5,
        caption: 'Les collines au lever du jour.', fontSize: 2.2,
      }),
      createElement('text', {
        x: 0.1, y: 0.79, w: 0.8, h: 0.12,
        text: 'Tout commence par une route de terre, quelques cyprès et l’odeur du café. Ici, les souvenirs se composent comme un carnet : une photo, une date, un lieu.',
        fontSize: 2.35,
      }, 5),
      createElement('sticker', {
        x: 0.79, y: 0.71, w: 0.1, h: 0.075, sticker: 'plane', stickerShape: 'stamp', stickerColor: '#9c5741', rotation: 8,
      }, 6),
    ],
  })

  const coastPage: Page = createPage({
    title: 'Sur la côte',
    date,
    category: 'Paysage',
    background: 'aged',
    place: { name: 'Amalfi, Campanie', lat: 40.634, lng: 14.6027, country: 'Italie' },
    elements: [
      photo(coast.id, {
        x: 0.1, y: 0.1, w: 0.55, h: 0.43, rotation: 1.2, photoStyle: 'taped',
        caption: 'Le village accroché à la falaise.',
      }),
      createElement('heading', {
        x: 0.53, y: 0.6, w: 0.4, h: 0.1, text: 'Le sel sur la peau', fontSize: 5.2, align: 'right',
      }, 2),
      createElement('text', {
        x: 0.5, y: 0.71, w: 0.42, h: 0.16,
        text: 'Une matinée sans programme, un bateau, et cette lumière que l’on n’oublie pas.',
        fontSize: 2.2, align: 'right',
      }, 3),
      createElement('place', {
        x: 0.12, y: 0.58, w: 0.38, h: 0.04, text: 'Amalfi, Italie', fontSize: 1.8, color: '#8a7659',
      }, 4),
      createElement('line', {
        x: 0.1, y: 0.56, w: 0.36, h: 0.006, color: '#b6a184',
      }, 5),
      createElement('sticker', {
        x: 0.14, y: 0.79, w: 0.09, h: 0.07, sticker: 'anchor', stickerColor: '#5f715b', rotation: -10,
      }, 6),
    ],
  })

  const guidePage: Page = createPage({
    title: 'Mode d’emploi',
    date,
    category: 'Personnel',
    background: 'lined',
    elements: [
      createElement('heading', {
        x: 0.1, y: 0.1, w: 0.8, h: 0.11, text: 'Comment utiliser ce carnet', fontSize: 5.4,
      }, 1),
      createElement('text', {
        x: 0.1, y: 0.24, w: 0.8, h: 0.1,
        text: 'Touchez « Modifier » pour composer librement chaque page : photos, textes, dates, lieux, autocollants, dessins et extraits de carte.',
        fontSize: 2.35,
      }, 2),
      createElement('text', {
        x: 0.1, y: 0.36, w: 0.8, h: 0.1,
        text: 'Sélectionnez un élément pour le déplacer, le redimensionner, le faire pivoter ou le supprimer. Tout est enregistré automatiquement.',
        fontSize: 2.35,
      }, 3),
      createElement('text', {
        x: 0.1, y: 0.48, w: 0.8, h: 0.1,
        text: 'La carte rassemble vos lieux, la chronologie remet vos souvenirs dans l’ordre, et l’export PDF fige chaque page telle que vous l’avez composée.',
        fontSize: 2.35,
      }, 4),
      photo(lavender.id, {
        x: 0.1, y: 0.6, w: 0.58, h: 0.32, rotation: -2, photoStyle: 'white',
        caption: 'La Provence, pour la prochaine page.',
      }),
      createElement('sticker', {
        x: 0.73, y: 0.65, w: 0.13, h: 0.1, sticker: 'compass', stickerShape: 'circle', stickerColor: '#5f715b', rotation: 6,
      }, 6),
      createElement('sticker', {
        x: 0.76, y: 0.79, w: 0.11, h: 0.085, sticker: 'camera', stickerColor: '#9c5741', rotation: -8,
      }, 7),
    ],
  })

  const nextPage: Page = createPage({
    title: 'Votre prochaine page',
    date,
    category: 'Souvenir',
    background: 'plain',
    elements: [
      createElement('subheading', {
        x: 0.12, y: 0.2, w: 0.6, h: 0.04, text: 'À VOUS', fontSize: 1.9, color: '#8a7659',
      }, 1),
      createElement('heading', {
        x: 0.12, y: 0.25, w: 0.76, h: 0.14, text: 'Écrivez la suite', fontSize: 6.4,
      }, 2),
      createElement('text', {
        x: 0.12, y: 0.42, w: 0.7, h: 0.14,
        text: 'Ce carnet peut être renommé, dupliqué ou supprimé. Créez le vôtre depuis la bibliothèque, puis laissez-vous guider par les pages.',
        fontSize: 2.3,
      }, 3),
      createElement('line', {
        x: 0.12, y: 0.58, w: 0.32, h: 0.006, color: '#b6a184',
      }, 4),
      createElement('sticker', {
        x: 0.12, y: 0.66, w: 0.12, h: 0.09, sticker: 'feather', stickerColor: '#9c5741', rotation: -12,
      }, 5),
    ],
  })

  notebook.pages = [notebook.pages[0], tuscanPage, coastPage, guidePage, nextPage, createPage({ background: 'plain' })]
  notebook.pages.forEach((page) => {
    page.createdAt = created
    page.updatedAt = created
  })
  notebook.updatedAt = created

  return { notebook, assets: [tuscany, coast, lavender] }
}
