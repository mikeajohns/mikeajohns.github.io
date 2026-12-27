/*
 * Kids layer for algebra.html: party hat mode, labelled buttons, and
 * drag-to-combine.
 *
 * This sits on top of the generated bundle and does not modify it. It relies on
 * these globals that the bundle already exposes: $, math, guis, expression,
 * probWorkArea, simplifyFunctionHumanNameMap.
 */
(function () {
  'use strict'

  // ---------- surviving restricted browsers ----------
  // The bundle starts on document ready, after this file has run. Without these
  // fallbacks, one blocked feature stops it before any button is connected.

  // Storage can be blocked in previews and private windows: remember in memory instead
  try {
    window.localStorage.getItem('test')
  } catch (e) {
    const memory = {}
    Object.defineProperty(window, 'localStorage', {
      value: {
        getItem: key => (key in memory ? memory[key] : null),
        setItem: (key, value) => { memory[key] = String(value) }
      }
    })
  }

  // The graph library comes from another site: without it, play on with no graph
  const hasGraph = typeof window.JXG !== 'undefined'
  if (!hasGraph) {
    const nothing = { create: () => nothing }
    window.JXG = { JSXGraph: { initBoard: () => nothing } }
  }

  // Without this, phones lay the page out at desktop width and shrink everything
  if ($('meta[name="viewport"]').length === 0) {
    $('head').append('<meta name="viewport" content="width=device-width, initial-scale=1">')
  }

  // Browser tab icon, and the icon used when the app is added to a home screen
  $('head').append(
    '<link rel="icon" type="image/svg+xml" href="icon.svg">' +
    '<link rel="apple-touch-icon" href="icon-180.png">' +
    '<link rel="manifest" href="app.webmanifest">')

  // Dragging one tile onto another replaces this button. The bundle builds its
  // buttons from this map after this file has run.
  delete simplifyFunctionHumanNameMap.combine_like_terms

  // These two did all the arithmetic in one go. Four buttons that each do a single
  // operation take their place, at the front of the map so they are drawn first.
  delete simplifyFunctionHumanNameMap.simplify_constants
  delete simplifyFunctionHumanNameMap.simplifyNumDenoms
  // Did several things in one drop, some of them the crunch buttons' work
  delete simplifyFunctionHumanNameMap.simplify_multiplies
  const otherButtons = { ...simplifyFunctionHumanNameMap }
  for (const name in otherButtons) delete simplifyFunctionHumanNameMap[name]
  Object.assign(simplifyFunctionHumanNameMap, {
    crunchMultiply: 'Multiply Numbers',
    crunchDivide: 'Divide or Cancel',
    crunchAdd: 'Add or Subtract',
    tidyMultiply: 'Standardize Terms'
  }, otherButtons)
  Object.assign(simplifyFunctionIconMap, {
    crunchMultiply: '×', crunchDivide: '÷', crunchAdd: '+', tidyMultiply: '1x_mobiledata'
  })

  // Friendly verb for each action button, keyed by the button's existing title.
  // The real name stays visible underneath so children learn the vocabulary.
  const KID_LABELS = {
    'Multiply Numbers': 'Crunch Multiply',
    'Divide or Cancel': 'Crunch Divide',
    'Add or Subtract': 'Crunch Add',
    'Standardize Terms': 'Tidy Terms',
    'Multiply Out': 'Share It Out',
    'Simplify Parentheses': 'Unwrap ( )',
    'Solve for Quadratic': 'Solve Squares',
    'Order Terms': 'Line Up',
    Undo: 'Go Back',
    'Mark to Substitute': 'Pick It',
    Substitute: 'Swap In',
    'Edit expression': 'Rewrite'
  }

  // These work on one tile at a time: drag a tile onto the button. All the other
  // buttons are tapped and act on the whole equation.
  const DRAG_ONLY = {
    'Multiply Numbers': 'crunchMultiply',
    'Divide or Cancel': 'crunchDivide',
    'Add or Subtract': 'crunchAdd',
    'Standardize Terms': 'tidyMultiply',
    'Multiply Out': 'multiplyOut',
    'Simplify Parentheses': 'simplifyParens'
  }

  // Every kind of term gets its own shape AND color, so color is never the only clue.
  const HATS = {
    top: { color: '#1d5fd1', svg: '<path d="M11 5h18v18H11z"/><path d="M4 23h32v5H4z"/><path class="trim" d="M11 17h18v4H11z"/>' },
    cone: { color: '#d3166b', svg: '<path d="M20 4 32 28H8z"/><circle class="trim" cx="20" cy="5" r="4"/><path class="trim" d="m13 18 14 4-1-3-11-4z"/>' },
    beanie: { color: '#13793b', svg: '<path d="M6 25a14 14 0 0 1 28 0z"/><path d="M4 24h32v4H4z"/><path class="trim" d="M9 5h22v4H9z"/><path d="M19 7h2v6h-2z"/>' },
    crown: { color: '#7135d4', svg: '<path d="M5 28V9l8 8 7-13 7 13 8-8v19z"/><circle class="trim" cx="20" cy="22" r="3"/>' },
    star: { color: '#b8480a', svg: '<path d="m20 2 5 10 11 1-8 7 3 9-11-5-11 5 3-9-8-7 11-1z"/><circle class="trim" cx="20" cy="17" r="3"/>' },
    cowboy: { color: '#0b7285', svg: '<path d="M12 22c0-20 5-15 8-13 3-2 8-7 8 13z"/><path d="M2 18c8 7 28 7 36 0-1 14-35 14-36 0z"/><path class="trim" d="M12 17h16v3H12z"/>' },
    bow: { color: '#5a6577', svg: '<path d="m20 17-14-9v18zM20 17l14-9v18z"/><circle class="trim" cx="20" cy="17" r="5"/>' }
  }
  const INSTRUCTIONS = [
    'Get the letter all by itself on one side of the =.',
    'Same kind, like 3x and 2x? Drag one tile onto the other to combine them.',
    'Simplify each tile before you combine it: 2·3 has to become 6 first.',
    'Drag a tile across the = to do the opposite to both sides. Grab it by its edge!',
    'Drag a tile onto a dashed button to change just that tile.',
    'Drag a number out of a tile, like the 3 in 3·x, to divide both sides by it.',
    'Two equations? Get a letter alone in one and tap Pick It. Then tap Swap In on the other.',
    'Stuck? Tap Hint. Matching tiles wear matching hats until you make a move.'
  ]
  const NUMBER = 'number'
  const GROUP = 'group'

  let hatByKind = {}
  let party = false // hats, colors and hints only show while this is on
  let celebrated = false
  let bubbleTimer
  let dragLimit
  let ghostGrip
  let picked // the equation Swap In takes from

  // ---------- understanding terms ----------

  /*
   * Reads a term as coefficient * variables, e.g. 3*x/4 -> { coef: 3/4, powers: { x: 1 } }.
   * Returns null when it isn't that simple (e.g. it still contains a sum).
   */
  function monomial (node) {
    if (node.isParenthesisNode) return monomial(node.content)
    if (node.isConstantNode) return { coef: math.fraction(node.value), powers: {} }
    if (node.isSymbolNode) return { coef: math.fraction(1), powers: { [node.name]: 1 } }
    if (!node.isOperatorNode) return null
    if (node.fn === 'unaryMinus') {
      const inner = monomial(node.args[0])
      return inner && { coef: math.unaryMinus(inner.coef), powers: inner.powers }
    }
    if (!['*', '/', '^'].includes(node.op)) return null
    const a = monomial(node.args[0])
    const b = monomial(node.args[1])
    if (!a || !b) return null
    const powers = { ...a.powers }
    if (node.op === '*') {
      for (const v in b.powers) powers[v] = (powers[v] || 0) + b.powers[v]
      return { coef: math.multiply(a.coef, b.coef), powers }
    }
    if (Object.keys(b.powers).length > 0) return null
    if (node.op === '/') {
      return math.equal(b.coef, 0) ? null : { coef: math.divide(a.coef, b.coef), powers }
    }
    const exponent = math.number(b.coef)
    if (!Number.isInteger(exponent) || exponent < 1 || exponent > 9) return null
    for (const v in powers) powers[v] *= exponent
    return { coef: math.pow(a.coef, exponent), powers }
  }

  // 'x', 'x^2', 'x*y', or NUMBER: two terms can combine exactly when these match
  function kindOf (mono) {
    if (!mono) return GROUP
    if (math.equal(mono.coef, 0)) return NUMBER
    const vars = Object.keys(mono.powers).sort()
    if (vars.length === 0) return NUMBER
    return vars.map(v => v + (mono.powers[v] > 1 ? '^' + mono.powers[v] : '')).join('*')
  }

  // The terms of one side, in the same order the bundle draws them
  function readTerms (sideExpr) {
    const parts = guis.split_formula_operation_terms(sideExpr, guis.PLUS_OPS, false)
    const terms = []
    let op = '+'
    for (const part of parts) {
      if (guis.PLUS_OPS.includes(part)) {
        op = part
        continue
      }
      let mono = null
      try {
        mono = monomial(part)
      } catch (e) { /* numbers too awkward to read as fractions: treat as a group */ }
      const signed = mono && (op === '-' ? math.unaryMinus(mono.coef) : mono.coef)
      terms.push({ op, text: part.toString(), kind: kindOf(mono), signed, first: terms.length === 0 })
    }
    return terms
  }

  function readSides (eq) {
    const parts = guis.splitComparison(eq.mathJsExpr)
    return parts.length === 3
      ? { 0: readTerms(parts[0]), 2: readTerms(parts[2]), comparator: parts[1] }
      : { 0: readTerms(parts[0]) }
  }

  // Bare: (x) still has to be unwrapped
  function hasLetterAlone (eq) {
    const [left, , right] = guis.splitComparison(eq.mathJsExpr)
    return left.isSymbolNode || (right !== undefined && right.isSymbolNode)
  }

  // Compares numbers rather than text, so (5 + 1) / 2 and sqrt(13) count without
  // being rewritten the bundle's way. Returns undefined if they aren't plain numbers.
  function matchesAnswers (eq, answers) {
    try {
      const [left, , right] = guis.splitComparison(eq.mathJsExpr)
      const value = (withoutParens(left).isSymbolNode ? right : left).toString()
      const mine = ['', '-'].map(sign => math.evaluate(value.replace(/addSubtract\(/g, sign + '(')))
      const theirs = answers.map(a => guis.splitComparison(a.mathJsExpr)[2].evaluate())
      const near = (a, b) => math.abs(math.subtract(a, b)) < 1e-6
      return mine.every(a => theirs.some(b => near(a, b))) && theirs.every(b => mine.some(a => near(a, b)))
    } catch (e) {
      return undefined
    }
  }

  const isNear = (a, b) => math.abs(math.subtract(a, b)) < 1e-6 * Math.max(1, math.abs(a))

  // How far apart an equation's two sides are when its letters have these values
  function gap (eq, values) {
    const [left, , right] = guis.splitComparison(eq.mathJsExpr)
    const [a, b] = [left.evaluate(values), right.evaluate(values)]
    return isNear(a, b) ? 0 : math.subtract(a, b)
  }

  /*
   * For answers the bundle can't compare: those with letters left over, like x = 3 - y,
   * and those with a ±. Tries numbers for the leftover letters and puts everything back
   * into the original problem. Returns undefined for any other answer.
   */
  function worksInOriginal (problem) {
    const rules = problem.currentProblemsState.map(asRule)
    if (rules.includes(null)) return undefined
    const solved = rules.map(rule => rule.letter)
    const letters = [...new Set(problem.getVariables())]
    const free = letters.filter(letter => !solved.includes(letter))
    if (free.length === 0 && !rules.some(rule => rule.value.includes('addSubtract('))) return undefined
    const settled = new Set(solved).size === solved.length &&
      rules.every(rule => !solved.some(letter => mentions(math.parse(rule.value), letter)))
    // y = 2x + 3 already had its y alone, so shuffling it around never solves it
    const given = problem.originalProblems.flatMap(eq => guis.splitComparison(eq.mathJsExpr))
      .filter(side => side.isNode && withoutParens(side).isSymbolNode).map(side => withoutParens(side).name)
    if (!settled || (free.length > 0 && solved.every(letter => given.includes(letter)))) return false
    try {
      return [1.37, 2.91, -4.53].every(seed => ['', '-'].every(sign => {
        const values = {}
        free.forEach((letter, i) => { values[letter] = seed + i * 1.19 })
        const all = { ...values }
        for (const { letter, value } of rules) all[letter] = math.evaluate(value.replace(/addSubtract\(/g, sign + '('), values)
        return problem.originalProblems.every(eq => gap(eq, all) === 0)
      }))
    } catch (e) {
      return false
    }
  }

  /*
   * 'never' for an equation like 3 = 4 and 'always' for one like 0 = 0, where the
   * letters are all gone and no single answer exists. Otherwise null. The original
   * problem has to agree, since multiplying both sides by 0 also gives 0 = 0.
   */
  function deadEnd (problem, eq) {
    try {
      const [left, , right] = guis.splitComparison(eq.mathJsExpr)
      const same = left.toString() === right.toString()
      if (!same && eq.mathJsExpr.filter(n => n.isSymbolNode).length > 0) return null
      if (!isFinished(eq)) return null
      const end = same || gap(eq, {}) === 0 ? 'always' : 'never'
      if (problem.originalProblems.length > 1) return problem.hasSolution() ? null : end
      const gaps = [1.37, 2.91, -4.53].map(seed => {
        const values = {}
        problem.getVariables().forEach((letter, i) => { values[letter] = seed + i * 1.19 })
        return gap(problem.originalProblems[0], values)
      })
      const agrees = end === 'always' ? gaps.every(g => g === 0) : gaps.every(g => g !== 0 && isNear(g, gaps[0]))
      return agrees ? end : null
    } catch (e) {
      return null
    }
  }

  const isZero = term => numberIn(term.text) === 0

  // Two terms of one side combine if they are the same kind. Zero goes with anything.
  function canCombine (a, b) {
    return isZero(a) || isZero(b) || (a.kind === b.kind && a.kind !== GROUP)
  }

  // ...but not before each is as simple as it gets, so no step is skipped. A zero can
  // always go: it leaves the other term just as it was.
  function readyToCombine (a, b) {
    return canCombine(a, b) && (isZero(a) || isZero(b) || (isSimplified(a) && isSimplified(b)))
  }

  const hasMatch = (terms, i, test) => terms.some((other, j) => j !== i && test(terms[i], other))

  function hasMatches (eq) {
    const sides = readSides(eq)
    return [sides[0], sides[2] || []].some(terms => terms.some((term, i) => hasMatch(terms, i, canCombine)))
  }

  function coefToText (coef, kind) {
    const top = Math.abs(coef.n)
    const bottom = coef.d
    if (bottom > 1000) { // came from a rounded decimal, so keep it a decimal
      const value = String(top / bottom)
      return kind === NUMBER ? value : value + '*' + kind
    }
    let text
    if (kind === NUMBER) text = String(top)
    else text = top === 1 ? kind : top + '*' + kind
    return bottom === 1 ? text : text + '/' + bottom
  }

  /*
   * Combine terms[from] into terms[to]. Returns the new side as text, what the
   * result was, and where it landed (-1 if the terms cancelled out).
   */
  function combineTerms (terms, from, to) {
    const zero = [from, to].find(i => isZero(terms[i]))
    if (zero !== undefined) { // the other term stays exactly as it was written
      const kept = zero === from ? to : from
      const rest = terms.filter((term, i) => i !== zero)
      return { side: termsToText(rest), result: signedText(terms[kept]), landed: rest.indexOf(terms[kept]) }
    }
    const total = math.add(terms[from].signed, terms[to].signed)
    const cancelled = math.equal(total, 0)
    const negative = math.smaller(total, 0)
    const text = cancelled ? '0' : coefToText(total, terms[to].kind)
    const out = []
    let landed = -1
    terms.forEach((term, i) => {
      if (i === from) return
      if (i !== to) {
        out.push(term)
      } else if (!cancelled) {
        landed = out.length
        out.push({ op: negative ? '-' : '+', text })
      }
    })
    return { side: termsToText(out) || '0', result: (negative ? '-' : '') + text, landed }
  }

  const isSum = node => node.isOperatorNode && node.args.length === 2 && guis.PLUS_OPS.includes(node.op)

  function withoutParens (node) {
    while (node.isParenthesisNode) node = node.content
    return node
  }

  function termsToText (terms) {
    return terms.map((t, i) => (i === 0 && t.op === '+' ? '' : t.op + ' ') + t.text).join(' ')
  }

  // ---------- crunching: exactly one operation at a time ----------

  const isMinus = node => node.isOperatorNode && node.fn === 'unaryMinus'
  const isProduct = node => node.isOperatorNode && ['*', '/'].includes(node.op)
  const tidyNumber = value => String(Number(value.toFixed(10)))

  // Takes off the minus an expression starts with: -3 -> 3, (-2) * x -> 2 * x. Else null.
  function dropMinus (node) {
    node = withoutParens(node)
    if (isMinus(node)) return node.args[0]
    if (node.isConstantNode && node.value < 0) return math.parse(String(-node.value))
    if (!isProduct(node)) return null
    const start = dropMinus(node.args[0])
    return start && new math.OperatorNode(node.op, node.fn, [start, node.args[1]])
  }

  // -(-3) * x -> 3 * x, or null if it doesn't start with two minuses
  function fixDoubleMinus (node) {
    node = withoutParens(node)
    if (isMinus(node)) return dropMinus(node.args[0])
    if (!isProduct(node)) return null
    const start = fixDoubleMinus(node.args[0])
    return start && new math.OperatorNode(node.op, node.fn, [start, node.args[1]])
  }

  // 5 - -3 -> 5 + 3 and 5 + -3 -> 5 - 3. Only between terms: x = -3 is fine as it is.
  function fixSign (term) {
    const rest = term.first ? null : dropMinus(math.parse(term.text))
    if (rest === null) return null
    return term.op === '-'
      ? { op: '+', text: rest.toString(), note: 'Taking away a negative is the same as adding!' }
      : { op: '-', text: rest.toString(), note: 'Adding a negative is the same as taking away!' }
  }

  // The number a piece of a product stands for, or null. (-3) has had its sign taken off.
  function numberIn (text) {
    const node = withoutParens(math.parse(text))
    return node.isConstantNode ? Number(node.value) : null
  }

  // Safe to multiply, divide or raise to a power: sums and negatives get parentheses
  function asFactor (text) {
    const node = math.parse(text)
    return isSum(node) || isMinus(node) ? '(' + text + ')' : text
  }

  // a * (b / c) / d -> { minus: false, top: [a, b], bottom: [c, d] }, pieces as text
  // With keepParens, a product in parentheses stays one piece
  function readProduct (node, keepParens) {
    const product = { minus: false, top: [], bottom: [] }
    const walk = (piece, onTop) => {
      const inner = withoutParens(piece)
      if (isMinus(inner)) {
        product.minus = !product.minus
        walk(inner.args[0], onTop)
      } else if (inner.isConstantNode && inner.value < 0) {
        product.minus = !product.minus
        walk(math.parse(String(-inner.value)), onTop)
      } else if (isProduct(inner) && !(keepParens && piece.isParenthesisNode)) {
        walk(inner.args[0], onTop)
        walk(inner.args[1], inner.op === '*' ? onTop : !onTop)
      } else {
        (onTop ? product.top : product.bottom).push(inner.toString())
      }
    }
    walk(node, true)
    return product
  }

  function productToText ({ minus, top, bottom }) {
    const wrap = piece => top.length + bottom.length > 1 && isProduct(math.parse(piece)) ? '(' + piece + ')' : asFactor(piece)
    return (minus ? '-' : '') + (top.length > 0 ? top : ['1']).map(wrap).join(' * ') +
      bottom.map(piece => ' / ' + asFactor(/[*/]/.test(piece) ? '(' + piece + ')' : piece)).join('')
  }

  // 'x ^ 3' -> { base: 'x', power: 3 }
  function readPower (text) {
    const node = withoutParens(math.parse(text))
    if (node.isOperatorNode && node.op === '^') {
      const power = numberIn(node.args[1].toString())
      if (Number.isInteger(power) && power > 0) return { base: withoutParens(node.args[0]).toString(), power }
    }
    return { base: node.toString(), power: 1 }
  }

  // Only a lone letter or number can take a power without parentheses
  function raise (base, power) {
    return (/^\w+$/.test(base) ? base : '(' + base + ')') + ' ^ ' + power
  }

  function lowerPower (text) {
    const { base, power } = readPower(text)
    if (power === 1) return null
    return power === 2 ? base : raise(base, power - 1)
  }

  // Each of these does its one operation on a product, or returns false
  const PRODUCT_STEPS = {
    multiply (product) {
      for (const pieces of [product.top, product.bottom]) {
        const spots = pieces.map((piece, i) => i).filter(i => numberIn(pieces[i]) !== null)
        if (spots.length < 2) continue
        pieces[spots[0]] = tidyNumber(numberIn(pieces[spots[0]]) * numberIn(pieces[spots[1]]))
        pieces.splice(spots[1], 1)
        return true
      }
      const { top } = product
      if (top.length < 2) return false
      if (top.some(piece => numberIn(piece) === 0)) { // 0 * x -> 0
        product.top = ['0']
        product.minus = false
        return true
      }
      const one = top.findIndex(piece => numberIn(piece) === 1) // 1 * x -> x
      if (one >= 0) top.splice(one, 1)
      return one >= 0
    },
    divide (product) {
      const { top, bottom } = product
      for (let i = 0; i < top.length; i++) {
        for (let j = 0; j < bottom.length; j++) {
          const plusMinus = /^addSubtract\((.*)\)$/.exec(top[i]) // ±8 / 4 -> ±2
          const a = numberIn(plusMinus ? plusMinus[1] : top[i])
          const b = numberIn(bottom[j])
          if (a === null || b === null || b === 0 || b === 1) continue
          const whole = Number.isInteger(a) && Number.isInteger(b)
          const shared = whole ? math.gcd(a, b) : b
          if (shared === 1) continue // 5/3 is as simple as it gets
          const quotient = tidyNumber(a / shared)
          top[i] = plusMinus ? 'addSubtract(' + quotient + ')' : quotient
          if (b === shared) bottom.splice(j, 1)
          else bottom[j] = tidyNumber(b / shared)
          return true
        }
      }
      const one = bottom.findIndex(piece => numberIn(piece) === 1) // x / 1 -> x
      if (one >= 0) {
        bottom.splice(one, 1)
        return true
      }
      if (top.length === 1 && numberIn(top[0]) === 0 && bottom.length > 0 &&
          !bottom.some(piece => numberIn(piece) === 0)) { // 0 / x -> 0
        Object.assign(product, { minus: false, bottom: [] })
        return true
      }
      // x ^ 3 / x -> x ^ 2, one matching pair at a time
      for (let i = 0; i < top.length; i++) {
        const j = bottom.findIndex(piece => readPower(piece).base === readPower(top[i]).base)
        if (j < 0 || numberIn(top[i]) === 0) continue
        for (const [pieces, at] of [[top, i], [bottom, j]]) {
          const left = lowerPower(pieces[at])
          if (left === null) pieces.splice(at, 1)
          else pieces[at] = left
        }
        return true
      }
      return false
    },
    add: () => false,
    // Only what multiply leaves alone: where the number goes, and letters times letters
    tidy ({ top, bottom }) {
      const late = top.findIndex((piece, i) =>
        i > 0 && ![null, 0, 1].includes(numberIn(piece)) && numberIn(top[i - 1]) === null)
      if (late > 0) { // x * 7 -> 7 * x
        const [number] = top.splice(late, 1)
        top.splice(top.findIndex(piece => numberIn(piece) === null), 0, number)
        return true
      }
      for (const pieces of [top, bottom]) {
        for (let i = 0; i < pieces.length; i++) {
          const { base, power } = readPower(pieces[i])
          if (numberIn(base) !== null || /^-?[\d.]+$/.test(base)) continue
          const j = pieces.findIndex((piece, k) => k > i && readPower(piece).base === base)
          if (j < 0) continue
          pieces[i] = raise(base, power + readPower(pieces[j]).power) // x ^ 2 * x -> x ^ 3
          pieces.splice(j, 1)
          return true
        }
      }
      return false
    }
  }

  // Nothing left to crunch, tidy or unwrap inside this term. A minus between two terms,
  // as in 5 - -3, isn't part of either one.
  function isSimplified (term) {
    const node = math.parse(term.text)
    const inside = withoutParens(node)
    if (node.isParenthesisNode && (isSum(inside) || isProduct(inside))) return false
    return ['multiply', 'divide', 'add', 'tidy'].every(step => crunchOnce(inside, step) === null)
  }

  function crunchSum (terms, step) {
    if (step === 'add') {
      const signed = terms.findIndex(term => fixSign(term) !== null)
      if (signed >= 0) return termsToText(terms.map((term, i) => i === signed ? fixSign(term) : term))
      const rest = terms.filter(term => numberIn(term.text) !== 0) // x + 0 -> x
      if (rest.length < terms.length) return termsToText(rest) || '0'
      for (let to = 0; to < terms.length; to++) {
        for (let from = to + 1; from < terms.length; from++) {
          if (!readyToCombine(terms[from], terms[to])) continue
          return combineTerms(terms, from, to).side
        }
      }
    }
    return null
  }

  /*
   * Does one multiply, divide, add or tidy somewhere in this expression, working
   * from the innermost parentheses out. Returns the new text, or null if there is
   * nothing for that step to do.
   */
  function crunchOnce (node, step) {
    node = withoutParens(node)
    if (node.isConstantNode || node.isSymbolNode) return null
    if (step === 'add' && fixDoubleMinus(node)) return fixDoubleMinus(node).toString()

    if (node.isFunctionNode) {
      const inside = crunchOnce(node.args[0], step)
      if (inside !== null) return node.fn.name + '(' + inside + ')'
      const value = numberIn(node.args[0].toString())
      if (node.fn.name === 'sqrt' && step === 'multiply' && value !== null && Number.isInteger(Math.sqrt(value))) {
        return String(Math.sqrt(value)) // 5 * 5 = 25, so sqrt(25) = 5
      }
      return node.fn.name === 'addSubtract' && step === 'add' && value === 0 ? '0' : null
    }

    if (isSum(node)) {
      const terms = readTerms(node)
      for (let i = 0; i < terms.length; i++) {
        const text = crunchOnce(math.parse(terms[i].text), step)
        if (text === null) continue
        const after = withoutParens(math.parse(text))
        const flip = isMinus(after)
        terms[i] = {
          op: flip ? (terms[i].op === '-' ? '+' : '-') : terms[i].op,
          text: asFactor((flip ? withoutParens(after.args[0]) : after).toString())
        }
        return termsToText(terms)
      }
      return crunchSum(terms, step)
    }

    if (node.isOperatorNode && node.op === '^') {
      for (const side of [0, 1]) {
        const text = crunchOnce(node.args[side], step)
        if (text === null) continue
        const parts = node.args.map(arg => withoutParens(arg).toString())
        parts[side] = text
        return parts.map(part => /[*/^]/.test(part) ? '(' + part + ')' : asFactor(part)).join(' ^ ')
      }
      const { base, power } = readPower(node.toString())
      const isNumber = /^-?[\d.]+$/.test(base)
      if (step === 'multiply' && isNumber && power > 1 && power < 7) {
        return Array(power).fill(asFactor(base)).join(' * ') // 5^2 -> 5 * 5
      }
      return null
    }

    const product = readProduct(node, true) // parts this step doesn't touch keep their look
    for (const pieces of [product.top, product.bottom]) {
      for (let i = 0; i < pieces.length; i++) {
        const text = crunchOnce(math.parse(pieces[i]), step)
        if (text === null) continue
        pieces[i] = text
        return productToText(product)
      }
    }
    return crunchProduct(node, step)
  }

  // One step between the pieces of a product, without looking inside any of them
  function crunchProduct (node, step) {
    const product = readProduct(node, step === 'tidy')
    return PRODUCT_STEPS[step](product) ? productToText(product) : null
  }

  // The pieces of a tile a child can pick up, in the order the bundle draws them
  function readPieces (node) {
    const parts = guis.split_formula_operation_terms(node, guis.MULT_OPS, false).map(String)
    const at = parts.map((part, i) => i).filter(i => !guis.MULT_OPS.includes(parts[i]))
    const below = i => parts[i - 1] === '/'
    return { parts, at: at.filter(i => !below(i)).concat(at.filter(below)) }
  }

  /*
   * A piece dragged out of a tile: the step happens inside that piece, or else
   * between it and its neighbors, but never inside a different piece.
   */
  function crunchPiece (node, step, piece) {
    const { parts, at } = readPieces(node)
    const before = parts[at[piece]]
    const after = crunchOnce(math.parse(before), step)
    if (after === null) return { text: crunchProduct(node, step) }
    const inner = math.parse(after)
    parts[at[piece]] = isSum(inner) || isMinus(inner) || isProduct(inner) ? '(' + after + ')' : after
    return {
      text: productToText(readProduct(math.parse(parts.join(' ')), true)),
      note: pretty(plainText(before)) + ' → ' + pretty(after)
    }
  }

  const plainText = text => withoutParens(math.parse(text)).toString()

  const CRUNCH = { crunchMultiply: 'multiply', crunchDivide: 'divide', crunchAdd: 'add' }

  // No tile has anything left to crunch, tidy or unwrap, and none can combine
  function isFinished (eq) {
    const sides = readSides(eq)
    const steps = Object.keys(CRUNCH).concat('tidyMultiply', 'simplifyParens')
    return !hasMatches(eq) && sides[0].concat(sides[2] || []).every(term =>
      steps.every(stepName => trySimplifyTerm(term, stepName) === null))
  }

  // ---------- one step on one tile ----------

  /*
   * Runs one of the bundle's simplify steps on terms[i] alone. Returns the terms
   * that take its place, or null if the step doesn't change it. With piece, a step
   * that crunches works on that piece of the tile.
   */
  function simplifyTerm (term, stepName, piece) {
    const before = math.parse(term.text)
    const inside = withoutParens(before)
    if (stepName === 'simplifyParens' && before.isParenthesisNode) {
      // a minus in front flips everything as it comes out of the parentheses
      return readTerms(inside).map(t => ({
        op: term.op === '-' ? (t.op === '-' ? '+' : '-') : t.op,
        text: t.text
      }))
    }

    let after, note
    if (stepName in CRUNCH || stepName === 'tidyMultiply') {
      const step = CRUNCH[stepName] || 'tidy'
      const done = piece === undefined ? { text: crunchOnce(inside, step) } : crunchPiece(inside, step, piece)
      const text = done.text
      note = done.note
      if (text === null) {
        const fixed = stepName === 'crunchAdd' ? fixSign(term) : null
        return fixed && [fixed]
      }
      after = withoutParens(math.parse(text))
    } else {
      const expr = new expression.Expression(term.text)
      expr.runSimplify(stepName)
      after = withoutParens(expr.getExpr())
    }
    const plain = node => node.toString().replace(/[\s()]/g, '')
    if (stepName === 'simplifyParens' ? after.equals(inside) : plain(after) === plain(before)) return null

    // Only Unwrap takes parentheses off
    if (before.isParenthesisNode && (stepName in CRUNCH || stepName === 'tidyMultiply') &&
        (isSum(after) || isProduct(after))) {
      return [{ op: term.op, text: '(' + after.toString() + ')', note }]
    }

    let op = term.op
    if (after.isOperatorNode && after.fn === 'unaryMinus') {
      op = op === '-' ? '+' : '-'
      after = withoutParens(after.args[0])
    }
    if (!isSum(after)) return [{ op, text: after.toString(), note }]
    return op === '-' ? [{ op, text: '(' + after.toString() + ')' }] : readTerms(after)
  }

  function trySimplifyTerm (term, stepName, piece) {
    try {
      return simplifyTerm(term, stepName, piece)
    } catch (e) {
      console.log('Could not apply', stepName, 'to', term.text, e)
      return null
    }
  }

  // '3 * x ^ 2' -> '3x²'
  function pretty (text) {
    return text.replace(/\s/g, '')
      .replace(/\+?addSubtract\(/g, '±(').replace(/sqrt\(/g, '√(').replace(/([±√])\(([\w.]+)\)/g, '$1$2')
      .replace(/(\d)\*(?=[a-z])/gi, '$1').replace(/\*/g, '·')
      .replace(/\^(\d)/g, (m, d) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[d])
      .replace(/-/g, '−')
  }

  function signedText (term) {
    return pretty((term.op === '-' ? '-' : '') + term.text).replace(/^−−/, '')
  }

  // ---------- hats ----------

  function hatFor (kind) {
    if (!hatByKind[kind]) {
      const taken = Object.values(hatByKind)
      let order
      if (kind === NUMBER) order = ['top']
      else if (kind === GROUP) order = ['bow']
      else if (/\^/.test(kind)) order = ['crown', 'star', 'cowboy', 'beanie', 'cone']
      else if (/\*/.test(kind)) order = ['star', 'cowboy', 'crown', 'beanie', 'cone']
      else order = ['cone', 'beanie', 'cowboy', 'star', 'crown']
      hatByKind[kind] = order.find(h => !taken.includes(h)) || order[0]
    }
    return hatByKind[kind]
  }

  function hatHtml (hat) {
    return '<span class="hat" aria-hidden="true" style="--kind:' + HATS[hat].color + '">' +
      '<svg viewBox="0 0 40 30">' + HATS[hat].svg + '</svg></span>'
  }

  function kindName (kind) {
    if (kind === NUMBER) return 'numbers'
    if (kind === GROUP) return 'wrapped up'
    return pretty(kind)
  }

  function sideTiles (eqIdx, side) {
    return $('#problem-expression-' + eqIdx + ' .side-' + side)
      .find('> table > tbody > tr > .draggable-term')
  }

  // ---------- decorating what the bundle drew ----------

  function decorate () {
    const kindsOnBoard = []
    probWorkArea.problem.currentProblemsState.forEach((eq, eqIdx) => {
      let sides
      try {
        sides = readSides(eq)
      } catch (e) {
        console.log('Kids layer could not read expression', eq.toString(), e)
        return
      }
      eq.kidsLastDrawn = eq.toString()
      for (const side of [0, 2]) {
        const terms = sides[side]
        const tiles = sideTiles(eqIdx, side)
        if (!terms || tiles.length !== terms.length) continue
        terms.forEach((term, i) => {
          const hat = hatFor(term.kind)
          if (!kindsOnBoard.includes(term.kind)) kindsOnBoard.push(term.kind)
          const tile = tiles.eq(i)
          tile.children('.hat').remove()
          tile.prepend(hatHtml(hat))
            .css('--kind', HATS[hat].color)
            .toggleClass('frosty', term.signed ? math.smaller(term.signed, 0) : term.op === '-')
            .toggleClass('can-match', hasMatch(terms, i, readyToCombine))
            .toggleClass('match-later', hasMatch(terms, i, canCombine))
            .toggleClass('is-zero', isZero(term))
            .data('kid', { eqIdx, side, i })
        })
      }
    })
    fitBoards()
    drawLegend(kindsOnBoard)
    updateHints()
  }

  // Shrink long equations so both sides stay on screen to drag between
  function fitBoards () {
    $('[id^="problem-expression-"]').each(function () {
      const board = $(this).removeClass('too-wide')
      const table = board.children('.expression-table')
      if (table.length === 0) return
      let size = 25
      table.css('font-size', '')
      while (table.outerWidth() > board.width() && size > 13) {
        size -= 2
        table.css('font-size', size + 'px')
      }
      const tooWide = table.outerWidth() > board.width()
      board.toggleClass('too-wide', tooWide)
      const shown = this.clientWidth / this.scrollWidth
      board.next('.kids-slider').toggleClass('needed', tooWide).find('input')
        .prop('max', this.scrollWidth - this.clientWidth)
        .css('--thumb', Math.max(shown * 100, 25) + '%')
        .val(this.scrollLeft)
    })
  }

  // Phones hide or shrink their own scroll bars, and dragging on a tile moves the
  // tile, so long equations get a finger-sized slider underneath.
  function addSliders () {
    $('[id^="problem-expression-"]').each(function () {
      const board = this
      const slider = $('<td class="kids-slider"><input type="range" min="0" step="1" value="0" aria-label="Slide the equation left or right"></td>')
      const input = slider.find('input')
      input.on('input', () => { board.scrollLeft = input.val() })
      $(board).on('scroll', () => input.val(board.scrollLeft)).after(slider)
    })
  }

  function drawLegend (kinds) {
    const items = kinds.map(k => '<li>' + hatHtml(hatFor(k)) + '<span></span></li>').join('')
    const legend = $('#kids-legend').html(items)
    legend.find('li > span:last-child').each((i, el) => { el.textContent = kindName(kinds[i]) })
    if ($('.frosty').length > 0) {
      legend.append('<li><span class="frost-chip" aria-hidden="true"></span>frosty = minus</li>')
    }
  }

  function labelButtons () {
    $('.action-button').each(function () {
      const realName = this.title
      if ($(this).find('.kid-label').length > 0) return
      $(this).find('.material-symbols-outlined').attr('aria-hidden', 'true')
      const label = $('<span class="kid-label"><b></b><small></small></span>')
      label.find('b').text(KID_LABELS[realName] || realName)
      label.find('small').text(KID_LABELS[realName] ? realName.replace('expression', 'Expression') : '')
      $(this).append(label).attr('aria-label', realName)
        .toggleClass('drag-only', realName in DRAG_ONLY)
    })
    $('[id^="problem-buttons-"]').each(function () {
      if ($(this).find('.kids-group').length > 0) return
      const cells = $(this).find('.action-button').parent()
      const heading = text => $('<td class="kids-group"></td>').text(text)
      cells.has('.drag-only').first().before(heading('Drag a tile onto one of these'))
      cells.not(':has(.drag-only)').first().before(heading('Tap to change the whole equation'))
    })
  }

  // ---------- party hat mode ----------

  function setParty (on) {
    party = on
    $('body').toggleClass('party', on)
    $('#kids-party').attr('aria-pressed', String(on))
    updateHints()
    if (on) sayHint()
    else if (!celebrated) hideBubble()
  }

  // Marks each equation whose letters are all gone. Gives what to say about it, if any.
  function showDeadEnds () {
    let message
    probWorkArea.problem.currentProblemsState.forEach((eq, i) => {
      const end = deadEnd(probWorkArea.problem, eq)
      $('#problem-expression-' + i).toggleClass('never', end === 'never').toggleClass('always', end === 'always')
      if (end === null || (message && end !== 'never')) return
      const text = spacedText(eq.toString())
      message = end === 'never'
        ? text + ' can’t be true, so this problem has no answer. You didn’t do anything wrong!'
        : text + ' is always true, so lots of answers work. You didn’t do anything wrong!'
    })
    return message
  }

  const isSolved = () => $('.success-block-message').length > 0

  // Only about what the child can see: a phone hides the other equations of a system
  function sayHint () {
    const shown = $('.problem-display-table > tbody > tr:not(.tab-hidden)')
    const eqs = probWorkArea.problem.currentProblemsState
    const rest = eqs.filter((eq, i) => shown.find('#problem-expression-' + i).length > 0)
    const ends = showDeadEnds()
    if (!isSolved() && ends) {
      say(ends)
    } else if (isSolved()) {
      say('Solved! Nothing left to do. Tap New Problem for another one!')
    } else if (eqs.length > 1 && rest.every(eq => hasLetterAlone(eq) && isFinished(eq))) {
      say('Nothing left to simplify here! Work on the other equation now.')
    } else if (shown.find('.can-match.is-zero').length > 0) {
      say('Zero goes with anything! Drag the 0 onto any tile on its side.')
    } else if (shown.find('.can-match').length > 0) {
      say('Glowing tiles with the same hat can combine. Drag one onto the other!')
    } else if (shown.find('.match-later').length > 0) {
      say('Some hats match, but simplify each tile first. Try a glowing button!')
    } else if (shown.find('.would-help').length > 0) {
      say('No matching hats on the same side. Try a glowing button, or move a tile across.')
    } else {
      say('No matching hats on the same side. Try moving a tile across the =.')
    }
  }

  // With party hats on, light up the buttons that would change something right now
  function updateHints () {
    $('.would-help').removeClass('would-help')
    if (!party || isSolved()) return
    probWorkArea.problem.currentProblemsState.forEach((eq, eqIdx) => {
      const sides = readSides(eq)
      const terms = sides[0].concat(sides[2] || [])
      for (const name in simplifyFunctionHumanNameMap) {
        let helps = false
        if (simplifyFunctionHumanNameMap[name] in DRAG_ONLY) {
          helps = terms.some(term => trySimplifyTerm(term, name))
        } else {
          try {
            helps = eq.doesSimplifyChange(name)
          } catch (e) { /* the rule doesn't apply to this expression */ }
        }
        if (helps) {
          $('#problem-buttons-' + eqIdx + ' .action-button')
            .filter((i, b) => b.title === simplifyFunctionHumanNameMap[name])
            .addClass('would-help')
        }
      }
      if (probWorkArea.problem.currentProblemsState.length < 2) return
      const buttons = $('#problem-buttons-' + eqIdx + ' .action-button')
      buttons.filter('[title="Mark to Substitute"]').toggleClass('would-help', eq !== picked && asRule(eq) !== null)
      buttons.filter('[title="Substitute"]').toggleClass('would-help', whyNoSwap(eq) === null)
    })
  }

  // ---------- messages and celebrations ----------

  function say (text) {
    clearTimeout(bubbleTimer)
    $('#kids-bubble').text(text).addClass('showing')
    bubbleTimer = setTimeout(hideBubble, 6000)
  }

  function hideBubble () {
    clearTimeout(bubbleTimer)
    $('#kids-bubble').removeClass('showing')
  }

  function animateTile (tile, className) {
    tile.addClass(className)
    setTimeout(() => tile.removeClass(className), 700)
  }

  function puff (x, y, color) {
    const cloud = $('<div class="puff" aria-hidden="true"></div>').css({ left: x, top: y, '--kind': color })
    for (let i = 0; i < 10; i++) cloud.append($('<i></i>').css('--turn', i * 36 + 'deg'))
    $('body').append(cloud)
    setTimeout(() => cloud.remove(), 800)
  }

  function celebrate () {
    say('Solved! You found it!')
    const hats = Object.keys(HATS)
    const shower = $('<div class="hat-party" aria-hidden="true"></div>')
    for (let i = 0; i < 28; i++) {
      shower.append($(hatHtml(hats[i % hats.length])).css({
        left: Math.random() * 96 + '%',
        animationDelay: Math.random() * 0.9 + 's',
        '--spin': (Math.random() * 720 - 360) + 'deg'
      }))
    }
    $('body').append(shower)
    setTimeout(() => shower.remove(), 4000)
  }

  // ---------- in-page dialogs (browser popups are blocked in many previews) ----------

  function openDialog (message, startText, onAnswer) {
    const asking = startText !== undefined
    const dialog = $('<dialog class="kids-dialog"><p></p>' +
      (asking ? '<input type="text" autocomplete="off" autocapitalize="off">' : '') +
      '<div><button type="button" class="ok">OK</button>' +
      (asking ? '<button type="button" class="cancel">Cancel</button>' : '') +
      '</div></dialog>')
    const input = dialog.find('input').val(startText)
    dialog.find('p').text(message)
    if (asking) input.attr('aria-label', message)
    dialog.find('.cancel').on('click', () => dialog[0].close())
    // not a <form>: sandboxed previews block submitting those
    const accept = () => {
      const answer = input.val()
      dialog[0].close()
      if (asking && answer.trim()) onAnswer(answer)
    }
    dialog.find('.ok').on('click', accept)
    input.on('keydown', event => {
      if (event.key !== 'Enter') return
      event.preventDefault()
      accept()
    })
    dialog.on('close', () => dialog.remove())
    $('body').append(dialog)
    dialog[0].showModal()
    return dialog
  }

  function openInfo () {
    const pages = {
      Instructions: $('<ul></ul>').append(INSTRUCTIONS.map(line => $('<li></li>').text(line))),
      About: $('<p></p>').text(aboutText())
    }
    const tabs = $('<div class="kids-choices" role="group" aria-label="Info"></div>')
    const page = $('<div class="kids-info" tabindex="0"></div>').append(Object.values(pages))
    const show = name => {
      for (const other in pages) pages[other].toggle(other === name)
      tabs.children().each(function () {
        $(this).attr('aria-pressed', String(this.textContent === name))
      })
      page.scrollTop(0)
    }
    for (const name in pages) {
      $('<button type="button"></button>').text(name).on('click', () => show(name)).appendTo(tabs)
    }
    show('Instructions')
    const dialog = openDialog('').attr('aria-label', 'Info')
    dialog.children('p').replaceWith(tabs, page)
    dialog.find('.ok').trigger('focus')
  }

  // The bundle only gives out its About text by showing it in an alert
  function aboutText () {
    const showAlert = window.alert
    let text = ''
    window.alert = message => { text = message }
    $('#about').trigger('click')
    window.alert = showAlert
    return text
  }

  // Drag-only buttons explain themselves when tapped, and two others use
  // window.prompt in the bundle
  function replaceActions () {
    for (const eq of probWorkArea.problem.currentProblemsState) {
      for (const action of eq.getActions()) {
        if (action.buttonText in DRAG_ONLY) {
          action.callback = () => {
            animateTile($('#' + action.id), 'nope')
            say('Drag a tile onto me!')
          }
        } else if (action.buttonText === 'Substitute') {
          action.callback = () => swapIn(eq, $('#' + action.id))
        } else if (action.buttonText === 'Mark to Substitute') {
          action.callback = () => pick(eq, $('#' + action.id))
        } else if (action.buttonText === 'Edit expression') {
          action.callback = () => openDialog('Change the equation', eq.toString().replace('==', '='), text => eq.userEdit(text))
        }
      }
    }
  }

  // ---------- pick an equation, then swap it into another ----------

  // The buttons are built from getActions, so this has to be in place before the
  // bundle draws its first problem
  wrap(expression.Expression.prototype, 'getActions', original => function () {
    const isNew = this.actions === undefined
    const actions = original.apply(this, arguments)
    if (isNew) {
      const GuiAction = actions[0].constructor
      const at = actions.findIndex(action => action.buttonText === 'Substitute')
      actions.splice(at, 0, new GuiAction('star', '', 'Mark to Substitute', () => {}))
    }
    return actions
  })

  const mentions = (node, letter) => node.filter(n => n.isSymbolNode && n.name === letter).length > 0

  // x and 3 - y for x = 3 - y: one side is just a letter that the other side doesn't use.
  // Anything else gives null.
  function asRule (eq) {
    const [left, comparator, right] = guis.splitComparison(eq.mathJsExpr)
    if (right === undefined || comparator !== '==') return null
    for (const [side, other] of [[left, right], [right, left]]) {
      const letter = withoutParens(side)
      if (letter.isSymbolNode && !mentions(other, letter.name)) {
        return { letter: letter.name, value: withoutParens(other).toString() }
      }
    }
    return null
  }

  // The picked equation as it is now, or null once it can't be swapped in
  function pickedRule () {
    return probWorkArea.problem.currentProblemsState.includes(picked) ? asRule(picked) : null
  }

  // Pick It and Swap In can sit a scroll away from the message line on a phone
  function sayInView (text) {
    say(text)
    $('#kids-bubble')[0].scrollIntoView({ block: 'nearest' })
  }

  function pick (eq, button) {
    const rule = asRule(eq)
    if (!rule) {
      animateTile(button, 'nope')
      sayInView('Get a letter all by itself first, like x = 3 − y. Then you can pick it.')
      return
    }
    picked = picked === eq ? undefined : eq // a second tap takes it back
    showPicked()
    updateHints()
    sayInView(picked
      ? 'Picked ' + rule.letter + ' = ' + pretty(rule.value) + '. Now tap Swap In on another equation!'
      : 'Okay, not picked anymore.')
  }

  function showPicked () {
    const rule = pickedRule()
    const eqs = probWorkArea.problem.currentProblemsState
    $('body').toggleClass('one-equation', eqs.length < 2) // nothing to swap with
    eqs.forEach((eq, i) => {
      const on = rule !== null && eq === picked
      $('#problem-expression-' + i).toggleClass('picked', on)
      $('#kids-tabs').children().eq(i).toggleClass('picked', on)
      $('#problem-buttons-' + i + ' [title="Mark to Substitute"]').attr('aria-pressed', String(on))
    })
  }

  // Why the picked equation can't be swapped into this one, or null if it can
  function whyNoSwap (eq) {
    const rule = pickedRule()
    if (!rule) return 'Nothing to swap in yet. Get a letter by itself in one equation, then tap Pick It.'
    if (eq === picked) return 'That’s the one you picked! Tap Swap In on a different equation.'
    if (!mentions(eq.mathJsExpr, rule.letter)) return 'There’s no ' + rule.letter + ' in this equation to swap.'
    return null
  }

  function swapIn (eq, button) {
    const problem = whyNoSwap(eq)
    if (problem) {
      animateTile(button, 'nope')
      sayInView(problem)
      return
    }
    const { letter, value } = pickedRule()
    eq.userSubstitute(letter + '=' + value)
    if (!celebrated) sayInView('Swapped ' + letter + ' for ' + pretty(value))
  }

  const spacedText = text => pretty(text).replace(/==?/, ' = ')

  // ---------- drag one tile onto another ----------

  function clearDropTargets () {
    $('.ui-droppable').each(function () { $(this).droppable('destroy') })
    $('.match-target').removeClass('match-target')
  }

  function addTileTargets (dragged) {
    const from = $(dragged).data('kid')
    if (!from) return // a multiplier inside a tile, not a whole tile
    const eq = probWorkArea.problem.currentProblemsState[from.eqIdx]
    const terms = readSides(eq)[from.side]
    sideTiles(from.eqIdx, from.side).each(function (to) {
      if (to === from.i) return
      const matches = readyToCombine(terms[from.i], terms[to])
      $(this).toggleClass('match-target', matches).droppable({
        hoverClass: 'tile-hover',
        tolerance: 'pointer',
        greedy: true,
        drop: function (event) {
          dropOnTile(eq, from, to, terms, matches, event)
        }
      })
    })
  }

  // Which piece of its tile this is, or undefined for a whole tile
  function pieceOf (dragged, term) {
    if (!$(dragged).is('.draggable-multiplicand')) return undefined
    const pieces = $(dragged).closest('.draggable-term').find('.draggable-multiplicand')
    const known = readPieces(withoutParens(math.parse(term.text))).at.length
    return pieces.length === known ? pieces.index(dragged) : undefined
  }

  // Drop targets for the drag-only buttons of this tile's own equation
  function addButtonTargets (dragged) {
    const from = $(dragged).closest('.draggable-term').data('kid')
    if (!from) return
    const eq = probWorkArea.problem.currentProblemsState[from.eqIdx]
    const terms = readSides(eq)[from.side]
    const piece = pieceOf(dragged, terms[from.i])
    $('#problem-buttons-' + from.eqIdx + ' .drag-only').each(function () {
      const stepName = DRAG_ONLY[this.title]
      if (party) $(this).toggleClass('would-help', trySimplifyTerm(terms[from.i], stepName, piece) !== null)
      $(this).droppable({
        hoverClass: 'button-hover',
        tolerance: 'pointer',
        greedy: true,
        drop: () => dropOnButton(eq, from, terms, stepName, $(this), piece)
      })
    })
  }

  function dropOnButton (eq, from, terms, stepName, button, piece) {
    const before = terms[from.i]
    const pieces = trySimplifyTerm(before, stepName, piece)
    if (!pieces) {
      eq.redraw() // puts the dragged tile back
      probWorkArea.resetDraggables()
      animateTile(button, 'nope')
      const { parts, at } = readPieces(withoutParens(math.parse(before.text)))
      const part = piece === undefined ? before.text : plainText(parts[at[piece]])
      say('I can’t change ' + pretty(part) + '. Try another tile or button.')
      return
    }
    const newTerms = terms.slice(0, from.i).concat(pieces, terms.slice(from.i + 1))
    changeSide(eq, from.side, termsToText(newTerms))
    pieces.forEach((piece, n) => animateTile(sideTiles(from.eqIdx, from.side).eq(from.i + n), 'pop'))
    if (!celebrated) say(pieces[0].note || signedText(before) + ' → ' + pretty(termsToText(pieces)))
  }

  function changeSide (eq, side, newText) {
    const sides = guis.splitComparison(eq.mathJsExpr).map(String)
    sides[side] = newText
    eq.setExpr(math.parse(sides.join(' ')))
    eq.onModify() // the bundle's own path: redraws, logs for undo, checks for solved
  }

  // The board can cut off whatever leaves its edges, so what the child sees moving
  // is a copy that floats above the page. The real one moves along unseen.
  function startGhost (dragged, event) {
    $('.kids-ghost').remove()
    const box = dragged.getBoundingClientRect()
    const look = window.getComputedStyle(dragged)
    const ghost = $('<div class="kids-ghost" aria-hidden="true"></div>')
      .addClass($(dragged).is('.draggable-term') ? 'draggable-term' : 'draggable-multiplicand')
      .toggleClass('frosty', $(dragged).is('.frosty'))
      .css({
        width: box.width,
        height: box.height,
        fontSize: look.fontSize,
        '--kind': look.getPropertyValue('--kind'),
        '--tile': look.getPropertyValue('--tile')
      })
      .html(dragged.innerHTML)
      .appendTo('body')
    ghostGrip = { x: event.clientX - box.left, y: event.clientY - box.top }
    $('body').addClass('dragging')
    ghost.css({ left: box.left, top: box.top })
  }

  function endGhost () {
    $('.kids-ghost').remove()
    $('body').removeClass('dragging')
  }

  function moveGhost (event) {
    const ghost = $('.kids-ghost')
    if (ghost.length === 0) return
    ghost.css({ left: event.clientX - ghostGrip.x, top: event.clientY - ghostGrip.y })
    if (!$(dragLimit.board).is('.too-wide')) return
    // the board is what scrolls sideways, so the page needs a nudge to reach the buttons
    if (event.clientY > window.innerHeight - 40) window.scrollBy(0, 14)
    else if (event.clientY < 40) window.scrollBy(0, -14)
  }

  function whyNoCombine (a, b) {
    if (canCombine(a, b)) {
      const rough = [a, b].filter(term => !isSimplified(term)).map(term => pretty(term.text))
      return 'Not yet! Simplify ' + rough.join(' and ') + ' first, then combine.'
    }
    if (a.kind === GROUP || b.kind === GROUP) return 'This one is still wrapped up. Unwrap it before combining.'
    if (party) return 'Different hats can’t combine. Look for two that match.'
    return 'Those are different kinds, so they can’t combine. Tap Hint for help!'
  }

  function dropOnTile (eq, from, to, terms, matches, event) {
    const { eqIdx, side } = from
    if (!matches) {
      eq.redraw() // puts the dragged tile back
      probWorkArea.resetDraggables()
      animateTile(sideTiles(eqIdx, side).eq(to), 'nope')
      animateTile(sideTiles(eqIdx, side).eq(from.i), 'nope')
      say(whyNoCombine(terms[from.i], terms[to]))
      return
    }

    const [first, second] = [Math.min(from.i, to), Math.max(from.i, to)]
    const { side: newSide, result, landed } = combineTerms(terms, from.i, to)
    const color = party ? HATS[hatFor(terms[to].kind)].color : '#6f86a3'
    changeSide(eq, side, newSide)

    if (landed >= 0) animateTile(sideTiles(eqIdx, side).eq(landed), 'pop')
    else puff(event.pageX, event.pageY, color)

    const zero = [terms[from.i], terms[to]].find(isZero)
    if (celebrated) return
    if (zero) {
      say((zero.op === '-' ? 'Taking away' : 'Adding') + ' 0 changes nothing!')
    } else {
      const second_ = signedText(terms[second])
      const sum = signedText(terms[first]) +
        (second_.startsWith('−') ? ' − ' + second_.slice(1) : ' + ' + second_)
      say(sum + ' = ' + pretty(result) + (landed < 0 ? '  Poof! They cancel out.' : ''))
    }
  }

  // ---------- hooking into the bundle ----------

  function wrap (proto, name, make) {
    const original = proto[name]
    proto[name] = make(original)
  }

  function install () {
    window.alert = message => openDialog(message)

    wrap(expression.Expression.prototype, 'redraw', original => function () {
      const scrolled = $(this.filterText).scrollLeft()
      original.apply(this, arguments)
      if (this.filterText !== undefined && probWorkArea.problem.currentProblemsState.includes(this)) {
        decorate()
        updateTabs()
      }
      $(this.filterText).scrollLeft(scrolled) // redrawing would jump back to the left end
    })

    // One look per move: the hats come off once the equation actually changes
    wrap(expression.Expression.prototype, 'onModify', original => function () {
      const changed = this.toString() !== this.kidsLastDrawn
      original.apply(this, arguments)
      if (party && changed) setParty(false)
    })

    wrap(expression.Expression.prototype, 'handleDragDrop', original => function (op, arg) {
      const thing = pretty(arg.toString())
      original.apply(this, arguments)
      if (celebrated) return
      say({
        '+': 'Took away ' + thing + ' from both sides',
        '-': 'Added ' + thing + ' to both sides',
        '*': 'Divided both sides by ' + thing,
        '/': 'Multiplied both sides by ' + thing
      }[op])
    })

    const problemProto = Object.getPrototypeOf(probWorkArea.problem)
    // The bundle counts 2x - x = 3 and 4 - 3x = 1 as solved: also ask for a letter
    // on its own, with nothing left to combine
    wrap(problemProto, 'isProblemSolved', original => function () {
      const eqs = this.currentProblemsState
      if (!eqs.every(eq => hasLetterAlone(eq) && isFinished(eq))) return false
      if (worksInOriginal(this)) return true
      if (!this.problemsSolved) return false // the bundle found no answers to compare
      const matches = eqs.length === 1 ? matchesAnswers(eqs[0], this.problemsSolved) : undefined
      return matches === undefined ? original.apply(this, arguments) : matches
    })
    // With no answers to list, the bundle leaves this unset and then every move fails
    wrap(problemProto, 'modified', original => function () {
      this.problemsSolved = this.problemsSolved || []
      original.apply(this, arguments)
    })
    wrap(problemProto, 'updateSolvedSpan', original => function () {
      original.apply(this, arguments)
      const solved = isSolved()
      $('[id^="problem-expression-"]').toggleClass('solved', solved)
      const ends = showDeadEnds()
      if (solved && !celebrated) {
        celebrated = true
        celebrate()
      } else if (!solved && ends) {
        celebrated = true // keeps the move's own message from replacing this one
        say(ends)
      } else if (!solved) {
        if (celebrated) hideBubble() // undone, so the ending's message no longer fits
        celebrated = false
      }
    })
    wrap(problemProto, 'draw', original => function () {
      hatByKind = {}
      celebrated = false
      hideBubble()
      original.apply(this, arguments)
      afterDraw()
    })

    wrap(Object.getPrototypeOf(probWorkArea), 'getDragStartHandler', original => function () {
      const handler = original.apply(this, arguments)
      return function () {
        clearDropTargets() // left over from an earlier drag that was cancelled
        const board = $(this).closest('[id^="problem-expression-"]')[0]
        dragLimit = { board, left: board.scrollWidth - board.clientWidth }
        handler.apply(this, arguments)
        // the bundle targets every equation's side; keep only this equation's
        const table = $(this).closest('.expression-table')
        $('.ui-droppable').not(table.find('.ui-droppable')).droppable('destroy')
        addTileTargets(this)
        addButtonTargets(this)
        startGhost(this, arguments[0])
        hideBubble()
      }
    })
    $(window).on('resize', fitBoards)
    phone.addEventListener('change', () => showTab(activeTab))
    // capture phase: runs ahead of the bundle's handler, which is attached later than this
    $('#instructions')[0].addEventListener('click', event => {
      event.stopImmediatePropagation()
      openInfo()
    }, true)
    // A dragged tile stretches a scrolling board, which would then scroll forever:
    // stop at the real ends of the equation
    $(document).on('drag', event => {
      moveGhost(event)
      const { board, left } = dragLimit
      if (board.scrollLeft > left) board.scrollLeft = left
      if (board.scrollTop > 0) board.scrollTop = 0
    })
    $(document).on('dragstop mouseup touchend touchcancel', endGhost)
    $(document).on('dragstop', () => setTimeout(() => {
      clearDropTargets()
      updateHints() // back from what helps this tile to what helps any tile
    }, 0))
  }

  function afterDraw () {
    addSliders()
    labelButtons()
    replaceActions()
    decorate()
    addTabs()
    $('body').toggleClass('no-graph', !hasGraph || ![2, 3].includes(probWorkArea.problem.getVariables().length))
  }

  function remember (key, value) {
    try {
      if (value === undefined) return window.localStorage.getItem(key)
      window.localStorage.setItem(key, value)
    } catch (e) { /* storage is blocked: just don't remember */ }
    return null
  }

  function setLabels (on) {
    $('body').toggleClass('icons-only', !on)
    $('#kids-labels').attr('aria-expanded', String(on)).text(on ? 'Shrink Buttons' : 'Show Button Names')
  }

  function buildToolbar () {
    $('#problem-working-area').before(
      '<div id="kids-bar">' +
        '<button type="button" id="kids-party" aria-pressed="false">' +
          hatHtml('cone') + 'Hint</button>' +
        '<button type="button" id="kids-labels"></button>' +
        '<ul id="kids-legend" aria-label="Which hat is which"></ul>' +
      '</div>' +
      '<div id="kids-bubble" role="status"></div>')
    $('#kids-party').on('click', () => setParty(!party))
    $('#kids-labels').on('click', () => {
      const on = $('body').hasClass('icons-only')
      setLabels(on)
      remember('ALGEBRA_BUTTON_LABELS', on ? 'on' : 'off')
    })
    setLabels(remember('ALGEBRA_BUTTON_LABELS') !== 'off')
    $('#statistics-button').text('Stats')
    $('#instructions').text('Info') // holds About as well
    $('#about').hide()
  }

  // ---------- tabs: one equation of a system at a time on a phone ----------

  const phone = window.matchMedia('(max-width: 600px), (pointer: coarse) and (max-height: 500px)')
  let activeTab = 0

  function showTab (i) {
    activeTab = i
    const eqs = probWorkArea.problem.currentProblemsState
    const tabbed = phone.matches && eqs.length > 1
    $('body').toggleClass('tabbed', tabbed)
    $('.problem-display-table > tbody > tr').each(function (row) {
      $(this).toggleClass('tab-hidden', tabbed && row !== activeTab)
    })
    $('#kids-tabs').toggle(tabbed).children().each(function (tab) {
      $(this).attr('aria-pressed', String(tab === activeTab))
    })
    fitBoards() // a hidden board has no width to measure
  }

  function addTabs () {
    $('#kids-tabs').remove()
    const tabs = $('<div id="kids-tabs" role="group" aria-label="Choose an equation"></div>')
    probWorkArea.problem.currentProblemsState.forEach((eq, i) => {
      $('<button type="button"><b></b><span></span></button>').appendTo(tabs)
        .on('click', () => {
          showTab(i)
          if (party) sayHint()
          else if (!celebrated) hideBubble()
          // tabs at the top leave the most room for the equation and its buttons
          const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
          tabs[0].scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' })
        })
        .find('b').text(i + 1)
    })
    $('#kids-bubble').before(tabs) // messages stay in view below the tabs
    updateTabs()
    showTab(0)
  }

  // Each tab shows its equation as it is now, so the others can be read while solving one
  function updateTabs () {
    probWorkArea.problem.currentProblemsState.forEach((eq, i) => {
      const text = spacedText(eq.toString())
      $('#kids-tabs').children().eq(i).attr('title', text).find('span').text(text)
    })
    showPicked()
  }

  // ---------- the new problem form ----------

  /*
   * Big tap buttons standing in for a list box or number box. The real control is
   * hidden but still holds the answer, so the bundle reads it as it always has.
   */
  function addChoices (control, title, values) {
    control = $(control).addClass('kids-hidden')
    const choices = $('<div class="kids-choices" role="group"></div>').attr('aria-label', title)
    values.forEach(value => {
      $('<button type="button"></button>').text(value).appendTo(choices)
        .on('click', () => {
          control.val(value).trigger('change')
          showChosen()
        })
    })
    const showChosen = () => choices.children().each(function () {
      $(this).attr('aria-pressed', String(this.textContent === String(control.val())))
    })
    // a sibling of the label, not inside it, so tapping the title can't press a button
    control.closest('label').wrap('<div class="kids-field"></div>').after(choices)
    return showChosen
  }

  function setUpForm () {
    const options = select => $(select).find('option').map((i, option) => option.text).get()
    const showChosen = []
    for (const [id, title] of [['#selectType', 'Problem Type'], ['#selectDifficulty', 'Difficulty']]) {
      const select = $(id + ' select')
      $(id).prepend($('<span></span>').text(title))
      showChosen.push(addChoices(select, title, options(select)))
    }
    showChosen.push(addChoices('#numManualEntries', 'Number of entries', [1, 2, 3, 4]))
    $('#checkManualEntryCB').attr('role', 'switch')

    const original = probWorkArea.updateNewProblemForm
    probWorkArea.updateNewProblemForm = function () {
      original.apply(this, arguments)
      $('#problemSelectionArea').toggleClass('open', Boolean(this.enteringData))
      $('.kids-field').each(function () {
        $(this).toggleClass('off', $(this).children('label')[0].style.display === 'none')
      })
      showChosen.forEach(show => show())
      $('.manual-entry-texts').each(function (i) {
        $(this).attr({ placeholder: '2*x + 3 = 7', autocomplete: 'off', autocapitalize: 'off', 'aria-label': 'Equation ' + (i + 1) })
      })
    }
    probWorkArea.updateNewProblemForm()
  }

  // Registered after the bundle's own ready handler, so probWorkArea exists by now
  $(function () {
    $('body').addClass('kids')
    buildToolbar()
    setUpForm()
    install()
    probWorkArea.resetDraggables() // pick up the wrapped drag handler
    afterDraw()
  })
})()
