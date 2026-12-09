const pptxgen = require('pptxgenjs')
const { applyTheme } = require('C:/Users/sl/.claude/skills/synced/489319cf-1eb7-44a9-bb76-763acf1c38b1_6b1c3fc4-7950-447d-aedd-44f831e0f5c1/pptx/scripts/apply_theme.js')

// Euro blue + dollar green on deep ink: the two legs of the trade.
const THEME = {
  name: 'Antex',
  headFontFace: 'Cambria',
  bodyFontFace: 'Calibri',
  colors: {
    dk1: '14213D', lt1: 'FFFFFF', dk2: '1F3A68', lt2: 'EEF2F8',
    accent1: '2A5CAA', accent2: '1E8C5A', accent3: 'E0A21B', accent4: '6B7A90', accent5: '8FB3E8', accent6: 'B3261E',
    hlink: '2A5CAA', folHlink: '1F3A68',
  },
}
const OUT = require('path').join(__dirname, '../docs/Antex-deck.pptx')

const pres = new pptxgen()
pres.layout = 'LAYOUT_WIDE' // 13.33 x 7.5
pres.title = 'Antex: EUR/USD forwards on Arc'
pres.author = 'Lakshmikanth'
pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace }
const C = pres.SchemeColor
const W = 13.33

pres.defineSlideMaster({
  title: 'Dark',
  background: { color: C.text1 },
  objects: [],
  slideNumber: { x: 12.4, y: 6.95, w: 0.6, h: 0.3, fontSize: 10, color: C.accent5 },
})
pres.defineSlideMaster({
  title: 'Content',
  background: { color: C.background1 },
  objects: [{ text: { text: 'Antex  ·  antex-fx.vercel.app', options: { x: 0.6, y: 6.95, w: 6, h: 0.3, fontSize: 10, color: C.accent4 } } }],
  slideNumber: { x: 12.4, y: 6.95, w: 0.6, h: 0.3, fontSize: 10, color: C.accent4 },
})

const title = (s, t) => s.addText(t, { x: 0.6, y: 0.45, w: 12.1, h: 0.9, fontFace: THEME.headFontFace, fontSize: 36, bold: true, color: C.text1, isTextBox: true, margin: 0 })
const body = (s, t, o) => s.addText(t, { fontSize: 16, color: C.text2, isTextBox: true, valign: 'top', ...o })
const card = (s, x, y, w, h, fill) =>
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h, rectRadius: 0.12, fill: { color: fill ?? C.background2 }, line: { color: fill ?? C.background2 } })
const dot = (s, x, y, n, fill) => {
  s.addShape(pres.shapes.OVAL, { x, y, w: 0.6, h: 0.6, fill: { color: fill }, line: { color: fill } })
  s.addText(String(n), { x, y, w: 0.6, h: 0.6, align: 'center', valign: 'middle', fontSize: 18, bold: true, color: C.background1, isTextBox: true, margin: 0 })
}
const add = (master, section) => {
  if (section) pres.addSection({ title: section })
  return pres.addSlide({ masterName: master, sectionTitle: section ?? undefined })
}
let sec = ''
const slide = (master, section) => {
  const s = section !== sec ? add(master, section) : pres.addSlide({ masterName: master, sectionTitle: section })
  sec = section
  return s
}

// 1. Title
{
  const s = slide('Dark', 'Opening')
  s.addText('Antex', { x: 0.8, y: 1.8, w: 11, h: 1.3, fontFace: THEME.headFontFace, fontSize: 66, bold: true, color: C.background1, isTextBox: true, margin: 0 })
  s.addText('Lock a EUR/USD rate for a future date, without a bank credit line', { x: 0.8, y: 3.2, w: 11, h: 0.8, fontSize: 24, color: C.accent5, isTextBox: true, margin: 0 })
  s.addText('A deliverable FX forward on Arc, settled in USDC and EURC', { x: 0.8, y: 4.0, w: 11, h: 0.6, fontSize: 18, color: C.background1, isTextBox: true, margin: 0 })
  s.addText('Circle Developer Grants, Cohort 2 (Fall 2026)  ·  github.com/Lakshmikanth-3/Antex', { x: 0.8, y: 6.2, w: 11, h: 0.4, fontSize: 14, color: C.accent4, isTextBox: true, margin: 0 })
  s.addNotes('Antex lets a small business lock a euro-dollar exchange rate today for a payment due later, settled onchain in USDC and EURC.')
}

// 2. Problem
{
  const s = slide('Content', 'Problem and solution')
  title(s, 'Small businesses carry FX risk they cannot hedge')
  const items = [
    ['Earn in one currency, pay in another', 'An importer or freelancer invoiced in USD who pays costs in EUR loses margin when EUR/USD moves before the payment date.'],
    ['Forwards need a bank credit line', 'Banks sell FX forwards to clients they have underwritten. Small firms are often refused or priced out.'],
    ['Settlement is slow and opaque', 'Bank forwards settle through correspondent accounts, with spreads the client cannot see.'],
  ]
  items.forEach(([h, t], i) => {
    const y = 1.7 + i * 1.6
    dot(s, 0.7, y + 0.1, i + 1, C.accent6)
    s.addText(h, { x: 1.6, y, w: 10.8, h: 0.5, fontSize: 20, bold: true, color: C.text1, isTextBox: true, margin: 0 })
    body(s, t, { x: 1.6, y: y + 0.55, w: 10.8, h: 0.8, margin: 0 })
  })
}

// 3. Solution: how a trade works
{
  const s = slide('Content', 'Problem and solution')
  title(s, 'Antex: a forward contract enforced by code')
  const steps = [
    ['Quote', 'An allowlisted dealer signs a rate (EIP-712) inside a band around the Chainlink EUR/USD forward.'],
    ['Lock', 'The business opens it. Both sides post 5% USDC margin to the contract.'],
    ['Mark', 'Anyone can mark to market. Margin calls, cure window and close-out are enforced onchain.'],
    ['Settle', 'At maturity USDC and EURC swap in one transaction: both legs or neither. Or cash-settle the difference.'],
  ]
  steps.forEach(([h, t], i) => {
    const x = 0.6 + i * 3.08
    card(s, x, 1.8, 2.85, 3.9)
    dot(s, x + 0.25, 2.05, i + 1, i === 3 ? C.accent2 : C.accent1)
    s.addText(h, { x: x + 0.25, y: 2.85, w: 2.4, h: 0.5, fontSize: 22, bold: true, color: C.text1, isTextBox: true, margin: 0 })
    body(s, t, { x: x + 0.25, y: 3.45, w: 2.4, h: 2.1, fontSize: 15, margin: 0 })
  })
  body(s, 'Non-custodial: the owner can change bounded settings and the dealer list, but cannot move user funds.', { x: 0.6, y: 6.0, w: 12, h: 0.5, fontSize: 14, color: C.accent4, margin: 0 })
}

// 4. Live proof
{
  const s = slide('Content', 'Proof')
  title(s, 'Live on Arc Mainnet, checkable onchain')
  const stats = [
    ['245', 'Foundry tests, CI on every push'],
    ['1', 'physical delivery on mainnet: 0.15 USDC for 0.138248 EURC in one settle'],
    ['2', 'mainnet trades so far, both between project wallets'],
  ]
  stats.forEach(([n, l], i) => {
    const x = 0.6 + i * 4.1
    card(s, x, 1.7, 3.85, 2.4)
    s.addText(n, { x: x + 0.3, y: 1.85, w: 3.3, h: 1.1, fontFace: THEME.headFontFace, fontSize: 60, bold: true, color: i === 2 ? C.accent4 : C.accent2, isTextBox: true, margin: 0 })
    body(s, l, { x: x + 0.3, y: 2.95, w: 3.3, h: 1.0, fontSize: 15, margin: 0 })
  })
  body(
    s,
    [
      { text: 'Contract  ', options: { bold: true, color: C.text1 } },
      { text: 'explorer.arc.io/address/0x17e1835B6af8FaDB2D581a4b3CEE86c8796D4212', options: { breakLine: true } },
      { text: 'Settle tx  ', options: { bold: true, color: C.text1 } },
      { text: 'explorer.arc.io/tx/0x42177ef43d2df99917c77d0eeec972ba7a82c7abd192f88713c2058ca807924f', options: { breakLine: true } },
      { text: 'Honest status  ', options: { bold: true, color: C.text1 } },
      { text: 'no real users yet, no third-party audit yet, per-trade cap 50 USDC.' },
    ],
    { x: 0.6, y: 4.5, w: 12.1, h: 1.9, fontSize: 15, paraSpaceAfter: 8, margin: 0 },
  )
}

// 5. Why Arc and Circle
{
  const s = slide('Content', 'Proof')
  title(s, 'Built on Arc and Circle')
  const rows = [
    ['USDC', 'Margin, USD delivery leg, and gas on Arc', 'Live'],
    ['EURC', 'Euro delivery leg, swapped atomically with USDC', 'Live'],
    ['CCTP v2 (App Kit)', 'Fund margin from Ethereum, Base, Arbitrum and others', 'Tested on testnet'],
    ['Circle Wallets', 'PIN-protected wallet for businesses without MetaMask', 'Tested on testnet'],
    ['USYC', 'Idle margin earns yield through Circle\u2019s Teller', 'Testnet; mainnet needs allowlist'],
  ]
  const head = (t) => ({ text: t, options: { bold: true, color: C.background1, fill: { color: C.text1 } } })
  s.addTable(
    [[head('Circle product'), head('What Antex uses it for'), head('Status')], ...rows.map((r) => r.map((t) => ({ text: t })))],
    { x: 0.6, y: 1.7, w: 12.1, colW: [2.9, 6.6, 2.6], fontSize: 15, color: C.text2, border: { type: 'solid', pt: 0.75, color: 'D5DCE8' }, rowH: 0.62, margin: 0.1 },
  )
  body(s, 'Arc gives sub-second finality and dollar-denominated gas, so a small business never needs a volatile gas token.', { x: 0.6, y: 5.9, w: 12, h: 0.6, fontSize: 15, margin: 0 })
}

// 6. Market and business model
{
  const s = slide('Content', 'Business')
  title(s, 'Who it is for, and how it earns')
  card(s, 0.6, 1.7, 5.9, 4.6)
  s.addText('Market', { x: 0.9, y: 1.9, w: 5.3, h: 0.5, fontSize: 22, bold: true, color: C.accent1, isTextBox: true, margin: 0 })
  body(
    s,
    [
      { text: 'Importers and exporters with EUR/USD payables or receivables', options: { bullet: true, breakLine: true } },
      { text: 'Freelancers and agencies paid in one currency, spending in the other', options: { bullet: true, breakLine: true } },
      { text: 'Onchain treasuries holding USDC with euro costs', options: { bullet: true } },
    ],
    { x: 0.9, y: 2.5, w: 5.3, h: 3.6, paraSpaceAfter: 10, margin: 0 },
  )
  card(s, 6.83, 1.7, 5.9, 4.6)
  s.addText('Business model (proposed)', { x: 7.13, y: 1.9, w: 5.3, h: 0.5, fontSize: 22, bold: true, color: C.accent2, isTextBox: true, margin: 0 })
  body(
    s,
    [
      { text: 'A small protocol fee per settled trade', options: { bullet: true, breakLine: true } },
      { text: 'Dealers earn the quoted spread inside the band', options: { bullet: true, breakLine: true } },
      { text: 'No fee is charged today; pricing will be set with pilot users', options: { bullet: true } },
    ],
    { x: 7.13, y: 2.5, w: 5.3, h: 3.6, paraSpaceAfter: 10, margin: 0 },
  )
}

// 7. Competition and moat
{
  const s = slide('Content', 'Business')
  title(s, 'Alternatives and why Antex is different')
  const cols = [
    ['Bank forwards', 'Need a credit line and KYC underwriting; opaque spread; slow settlement.'],
    ['Spot conversion', 'No hedge at all: the rate is whatever it is on payment day.'],
    ['Perpetual futures', 'Built for traders: funding payments, liquidation risk, no physical EURC delivery.'],
    ['Antex', 'Fixed date and rate, margin instead of credit, physical USDC/EURC delivery, every step public.'],
  ]
  cols.forEach(([h, t], i) => {
    const x = 0.6 + i * 3.08
    const me = i === 3
    card(s, x, 1.8, 2.85, 4.2, me ? C.accent2 : C.background2)
    s.addText(h, { x: x + 0.25, y: 2.05, w: 2.4, h: 0.6, fontSize: 20, bold: true, color: me ? C.background1 : C.text1, isTextBox: true, margin: 0 })
    body(s, t, { x: x + 0.25, y: 2.8, w: 2.4, h: 3.0, fontSize: 15, color: me ? C.background1 : C.text2, margin: 0 })
  })
}

// 8. Roadmap
{
  const s = slide('Content', 'Plan')
  title(s, 'Milestones the grant would fund')
  const ms = [
    ['M1', 'Mar 2027', 'Third-party audit; fix all High and Medium findings'],
    ['M2', 'Apr 2027', 'USYC yield margin on mainnet (subject to Circle allowlist)'],
    ['M3', 'Jun 2027', '3 dealers, cap raised after audit, 25+ real trades'],
    ['M4', 'Aug 2027', '5 business pilots via Circle Wallets and Gateway, 50+ trades'],
  ]
  s.addShape(pres.shapes.LINE, { x: 0.9, y: 2.55, w: 11.5, h: 0, line: { color: C.accent4, width: 1.5 } })
  ms.forEach(([m, d, t], i) => {
    const x = 0.6 + i * 3.08
    dot(s, x + 0.3, 2.25, i + 1, C.accent1)
    s.addText(`${m}  ·  ${d}`, { x: x + 0.05, y: 3.1, w: 2.85, h: 0.5, fontSize: 18, bold: true, color: C.text1, isTextBox: true, margin: 0 })
    body(s, t, { x: x + 0.05, y: 3.65, w: 2.75, h: 2.0, fontSize: 15, margin: 0 })
  })
  body(s, 'Targets, to be confirmed with Circle during milestone design.', { x: 0.6, y: 6.0, w: 12, h: 0.4, fontSize: 13, color: C.accent4, margin: 0 })
}

// 9. Team
{
  const s = slide('Content', 'Plan')
  title(s, 'Team')
  card(s, 0.6, 1.7, 6.2, 3.2)
  s.addText('Lakshmikanth', { x: 0.9, y: 1.95, w: 5.6, h: 0.6, fontSize: 24, bold: true, color: C.text1, isTextBox: true, margin: 0 })
  body(s, 'Founder and developer. Built the contracts, tests and app (Solidity, Foundry, React) and integrated Circle products on Arc.', { x: 0.9, y: 2.65, w: 5.6, h: 2.0, margin: 0 })
  body(s, 'Add co-founders, advisors and the lawyer reviewing the regulatory position here.', { x: 7.2, y: 1.95, w: 5.5, h: 1.5, fontSize: 15, color: C.accent4, italic: true, margin: 0 })
}

// 10. Ask
{
  const s = slide('Dark', 'Ask')
  s.addText('The ask', { x: 0.8, y: 0.9, w: 11, h: 0.9, fontFace: THEME.headFontFace, fontSize: 40, bold: true, color: C.background1, isTextBox: true, margin: 0 })
  s.addText('$10k–15k', { x: 0.8, y: 2.0, w: 6, h: 1.4, fontFace: THEME.headFontFace, fontSize: 66, bold: true, color: C.accent3, isTextBox: true, margin: 0 })
  s.addText(
    [
      { text: 'Third-party audit (largest line)', options: { bullet: true, breakLine: true } },
      { text: 'Legal review of the regulatory position', options: { bullet: true, breakLine: true } },
      { text: 'Infrastructure and pilot onboarding', options: { bullet: true } },
    ],
    { x: 0.8, y: 3.6, w: 7, h: 1.8, fontSize: 18, color: C.background1, paraSpaceAfter: 8, isTextBox: true, margin: 0 },
  )
  s.addText('antex-fx.vercel.app  ·  github.com/Lakshmikanth-3/Antex', { x: 0.8, y: 6.1, w: 11, h: 0.4, fontSize: 14, color: C.accent5, isTextBox: true, margin: 0 })
}

pres.writeFile({ fileName: OUT }).then(() => applyTheme(OUT, THEME)).then(() => console.log('written', OUT))
void W
