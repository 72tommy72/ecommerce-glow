---
name: Solstice Glow
colors:
  surface: '#fff8f6'
  surface-dim: '#f2d3ca'
  surface-bright: '#fff8f6'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#fff1ec'
  surface-container: '#ffe9e3'
  surface-container-high: '#ffe2d9'
  surface-container-highest: '#fbdcd2'
  on-surface: '#281812'
  on-surface-variant: '#57423b'
  inverse-surface: '#3f2c26'
  inverse-on-surface: '#ffede8'
  outline: '#8b7169'
  outline-variant: '#dec0b6'
  surface-tint: '#a43c12'
  primary: '#a43c12'
  on-primary: '#ffffff'
  primary-container: '#ff7f50'
  on-primary-container: '#6c2000'
  inverse-primary: '#ffb59c'
  secondary: '#016a62'
  on-secondary: '#ffffff'
  secondary-container: '#9deee4'
  on-secondary-container: '#0c6f66'
  tertiary: '#705d00'
  on-tertiary: '#ffffff'
  tertiary-container: '#c1a200'
  on-tertiary-container: '#463900'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#ffdbcf'
  primary-fixed-dim: '#ffb59c'
  on-primary-fixed: '#380c00'
  on-primary-fixed-variant: '#822800'
  secondary-fixed: '#a0f1e7'
  secondary-fixed-dim: '#84d5cb'
  on-secondary-fixed: '#00201d'
  on-secondary-fixed-variant: '#00504a'
  tertiary-fixed: '#ffe16e'
  tertiary-fixed-dim: '#e9c400'
  on-tertiary-fixed: '#221b00'
  on-tertiary-fixed-variant: '#544600'
  background: '#fff8f6'
  on-background: '#281812'
  surface-variant: '#fbdcd2'
typography:
  display-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 34px
    fontWeight: '800'
    lineHeight: 48px
    letterSpacing: -0.02em
  headline-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 26px
    fontWeight: '700'
    lineHeight: 38px
  headline-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 20px
    fontWeight: '700'
    lineHeight: 30px
  headline-sm:
    fontFamily: Plus Jakarta Sans
    fontSize: 18px
    fontWeight: '600'
    lineHeight: 26px
  body-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 26px
  body-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 22px
  body-sm:
    fontFamily: Plus Jakarta Sans
    fontSize: 12px
    fontWeight: '400'
    lineHeight: 18px
  label-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 14px
    fontWeight: '700'
    lineHeight: 20px
  label-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 12px
    fontWeight: '600'
    lineHeight: 16px
  label-sm:
    fontFamily: Plus Jakarta Sans
    fontSize: 10px
    fontWeight: '700'
    lineHeight: 14px
    letterSpacing: 0.02em
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  gutter: 1rem
  gutter-mobile: 0.75rem
  margin: 1.5rem
  margin-mobile: 1rem
  space-xs: 0.25rem
  space-sm: 0.5rem
  space-md: 1rem
  space-lg: 1.5rem
  space-xl: 2rem
---

## Brand & Style

The design system establishes an aspirational, sun-drenched Mediterranean aesthetic tailored for a high-end multi-vendor fashion and beauty marketplace in Egypt. The visual world captures the golden light of Alexandria and the North Coast: luminous whites, sun-ripened corals, crystalline turquoise shallows, and warm terracotta accents. 

The aesthetic is a hybrid of **Clean Mediterranean Minimalism** and **Refined Glassmorphism**. Spaces are airy, calm, and dominated by light canvas backgrounds that allow vibrant editorial imagery and beauty products to anchor visual attention. Translucent frosted overlays simulate sunlit sea glass, providing depth without visual weight.

The interface is engineered natively for Arabic (Right-to-Left), ensuring organic right-to-left visual scanning, tailored typographic line-heights, and cultural alignment with modern, fashion-forward young women in the MENA region.

## Colors

The palette radiates summer optimism and curated luxury:

- **Primary (`#FF7F50` Coral)**: High-energy accent reserved for primary conversion points, active states, and bottom bar selections. Paired with Deep Coral (`#A43C12`) for high-contrast text links and directional accents.
- **Secondary (`#006A62` Turquoise)**: Cool, balancing maritime hue. Accompanied by Light Turquoise (`#5EF6E6`) for inventory reassurance states (e.g., "متوفر"), secondary outlines, and positive affirmation tags.
- **Tertiary (`#E9C400` Sunny Yellow)**: Radiant accent reserved exclusively for limited-time promotions, summer collections, and highlight badges (e.g., "جديد"). Softened by Light Yellow (`#FFE16D`) for badge backdrops.
- **Neutrals & Surfaces**: Clean Canvas (`#FFFFFF`) forms the backdrop, enriched with Warm Light Tint (`#FFF8F5`) and Soft Peach (`#FFF1E7`, `#FFEADA`) for nested cards, interactive surfaces, and text field fills.
- **Typography & Content**: Deep Warm Brown-Black (`#2A1704`) provides softer, richer contrast than pure black, supported by Muted Warm Brown (`#57423B`) for secondary copy and captions.
- **Status & Feedback**: Coral-Red (`#BA1A1A`) on Light Red Tint (`#FFDAD6`) handles error validations, maintaining warmth while ensuring clear warning thresholds.

## Typography

The typographic hierarchy prioritizes Arabic legibility and contemporary cadence:

- **Arabic Typography System**: Arabic headlines use bold, flowing letterforms, while body text uses a highly structured, open geometric sans-serif for comfortable reading on high-density displays.
- **RTL Line Height Calibration**: Arabic glyphs feature taller ascenders and descenders than Latin characters. All line-height values are increased by +20% to prevent diacritic clipping and ensure breathable reading.
- **Latin & Numerical Support**: Plus Jakarta Sans provides clean, proportional numerals (prices, sizes, discount percentages) and Latin brand names, harmonizing with the geometric Arabic letterforms.
- **Directional Adaptation**: Numeric strings, currency denominations (ج.م / EGP), and mixed-language product titles maintain strict bidirectional isolation (`dir="auto"` or `bdi`) to prevent grammatical inversion.

## Layout & Spacing

The layout is built on an **8px base grid** with a 4px sub-grid for fine alignment:

- **Mobile Viewport (Base 390px)**: The standard mobile margin is set to `16px` (`1rem`), with an interior column gutter of `12px` (`0.75rem`) for 2-column e-commerce product grids.
- **RTL Fluidity**: Structural columns, carousels, and horizontal scroll zones flow strictly right-to-left. First-card peeks and swipe affordances emerge from the left edge.
- **Tablet & Desktop**: Content constrains to a centered 12-column grid with a maximum container width of `1200px`, shifting outer margins to `24px` (`1.5rem`) and gutters to `16px` (`1rem`).
- **Touch Targets**: All interactive elements (vendor badges, filter chips, cart triggers) maintain a minimum hit area of 44×44px, padded internally without altering visual line rhythm.

## Elevation & Depth

Visual depth combines Mediterranean sea-glass transparency with soft, sun-warmed ambient shadows:

- **Frosted Glass (Glassmorphism)**: Used for floating action bars, bottom navigation, and top search headers. Formulated with `background: rgba(255, 255, 255, 0.82)`, a backdrop blur of `12px`, and a 1px border of `rgba(255, 241, 231, 0.6)`.
- **Sun-Warmed Ambient Shadows**: Elevation avoids sterile grey drop-shadows. Shadows are tinted with warm coral tones:
  - *Level 1 (Cards, Chips)*: `0px 4px 16px -2px rgba(164, 60, 18, 0.05)`
  - *Level 2 (Floating Buttons, Dropdowns)*: `0px 8px 24px -4px rgba(164, 60, 18, 0.08)`
  - *Level 3 (Modals, Bottom Sheets)*: `0px 16px 36px -6px rgba(42, 23, 4, 0.12)`
- **Layered Hierarchy**: Surface containers employ subtle background shifts (`#FFFFFF` resting on `#FFF8F5`) instead of heavy borders, maintaining an airy, luminous feel.

## Shapes

The shape system blends structured packaging geometries with soft, organic curves:

- **Inputs & Field Enclosures**: `8px` radius. Crisp enough to signal utility and data entry while remaining soft to the touch.
- **Product & Merchant Cards**: `16px` radius (`rounded-lg`). Creates defined visual containment for merchandise imagery.
- **Hero & Lifestyle Containers**: `24px` radius (`rounded-xl`). Amplifies the editorial, lifestyle magazine feel of promotional spaces.
- **Buttons & Badges**: Fully rounded pill shapes (`9999px`). Provides a tactile, friendly contrast against structured product grids.

## Components

### Buttons
- **Primary**: Full pill shape (`9999px`), solid Coral (`#FF7F50`) background, crisp white typography (`#FFFFFF`, label-lg), with a subtle tactile inner glow. Active state scales to 0.98 with a deepened Coral tint (`#E06336`).
- **Secondary**: Full pill shape, transparent background, 1.5px border in Turquoise (`#006A62`), typography in Turquoise (`#006A62`). Hover/press fills with a translucent Turquoise wash (`rgba(0, 106, 98, 0.06)`).
- **Icon Buttons**: Circular (44px diameter), subtle frosted background (`rgba(255, 248, 245, 0.9)`), with 2px stroked icons.

### Form Inputs
- **Fill & Border**: Soft Peach fill (`#FFF1E7`) with zero default border. Transitions on focus to a 1.5px Coral (`#FF7F50`) stroke with an ambient 4px coral glow (`rgba(255, 127, 80, 0.15)`).
- **Typography & Labels**: Arabic label anchored to the top right in Deep Warm Brown-Black (`#2A1704`, label-md). Helper/placeholder text in Muted Warm Brown (`#57423B`).
- **Validation**: Error states swap the border to Coral-Red (`#BA1A1A`) over a light tint (`#FFDAD6`), positioning error copy directly beneath, aligned flush right.

### Product & Merchant Cards
- **Product Cards**: Resting on `#FFFFFF` with a 16px radius, enclosed in an ambient warm shadow. Ratio of 3:4 for imagery, with a floating wishlist heart at the top-left corner (RTL). Price displayed in bold numerals paired with "ج.م".
- **Merchant/Vendor Strip**: Features a circular brand avatar, verified turquoise badge, vendor rating, and a pill-shaped follow button.

### Badges & Chips
- **Status Badges**: Pill-shaped (`9999px`), padding 4px 10px. Stock confirmation ("متوفر") uses Light Turquoise (`#5EF6E6`) background with Turquoise (`#006A62`) text. Promotional badges ("جديد" / "عرض") use Light Yellow (`#FFE16D`) with Warm Brown (`#2A1704`) text.
- **Filter Chips**: Soft Peach fill (`#FFF8F5`) with muted text when unselected; Coral fill (`#FF7F50`) with white text when active.

### Checkboxes & Radios
- **Checkbox**: 20×20px container with 6px radius. Unselected uses a 1.5px stroke in `#57423B`; selected uses a Coral (`#FF7F50`) fill with a white 2px checkmark.
- **Radio Buttons**: Concentric circles. Selected state features a Coral (`#FF7F50`) center pip inside a matching outer ring.

### Navigation & Directional Flow
- **RTL Iconography**: All directional navigation respects right-to-left orientation. Back arrows point right (`→`), next/disclosure arrows point left (`←`). Progress bars and rating meters fill from right to left.
- **Icon Style**: Monoline with consistent 2px stroke, rounded terminals, and warm dark brown tinting (`#2A1704`).