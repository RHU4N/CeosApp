import { formatResult } from '../formatResult';
const number = (value) => Number(value);
const fixed = (value) => (Number.isFinite(value) ? Number(value.toFixed(8)).toString() : String(value));
const values = (data) => (data.numeros || []).map(number);
const finalValue = (result) => formatResult(result);
const step = (label, value) => ({ label, value: String(value) });
// Decimais no padrão brasileiro (2,5) em toda a explicação, igual ao cartão de resultado.
const decimalComma = (text) => String(text).replace(/(\d)\.(\d)/g, '$1,$2');
const matrixText = (matrix) => `[ ${matrix.map((row) => row.map(formatResult).join('  ')).join(' | ')} ]`;
const explanation = (operation, formula, substitution, steps, result, { units, note } = {}) => ({
  operation,
  formula,
  substitution: decimalComma(substitution),
  steps: steps.map((item) => ({ ...item, value: decimalComma(item.value) })),
  finalResult: finalValue(result),
  units,
  note,
});

function factorial(value) {
  let result = 1;
  for (let current = 2; current <= value; current += 1) result *= current;
  return result;
}

function functionExplanation(type, data, result) {
  const { a, b, c, x } = data;
  if (type === 'funcao1') {
    if (x === undefined) return explanation('Função linear', 'ax + b = 0', `${a}x + ${b} = 0`, [step('Isolamento de x', `x = ${-b} / ${a} = ${fixed(-b / a)}`)], result);
    const product = a * x;
    return explanation('Função linear', 'f(x) = ax + b', `f(${x}) = ${a} × ${x} + ${b}`, [step('Multiplicação', `${a} × ${x} = ${product}`), step('Soma', `${product} + ${b} = ${fixed(product + b)}`)], result);
  }
  if (x !== undefined) {
    const square = x ** 2;
    const first = a * square;
    const second = b * x;
    return explanation('Função quadrática', 'f(x) = ax² + bx + c', `f(${x}) = ${a} × ${x}² + ${b} × ${x} + ${c}`, [step('Potência', `${x}² = ${square}`), step('Produtos', `${a} × ${square} = ${first}; ${b} × ${x} = ${second}`), step('Soma', `${first} + ${second} + ${c} = ${fixed(first + second + c)}`)], result);
  }
  const delta = b ** 2 - 4 * a * c;
  return explanation('Raízes da função quadrática', 'Δ = b² − 4ac; x = (−b ± √Δ) / 2a', `Δ = ${b}² − 4 × ${a} × ${c}`, [step('Delta', `Δ = ${delta}`), step('Bhaskara', delta >= 0 ? `x = (${-b} ± √${delta}) / ${2 * a}` : `Δ < 0: as raízes são complexas.`)], result);
}

function analysisExplanation(type, data, result) {
  const { n, k } = data;
  if (type === 'permutacao') return explanation('Permutação', 'P(n) = n!', `P(${n}) = ${n}!`, [step('Fatorial', `${n}! = ${factorial(n)}`)], result);
  if (type === 'combinacao') return explanation('Combinação', 'C(n,k) = n! / (k!(n−k)!)', `C(${n},${k}) = ${n}! / (${k}! × (${n} − ${k})!)`, [step('Fatoriais', `${n}! = ${factorial(n)}, ${k}! = ${factorial(k)}, ${n - k}! = ${factorial(n - k)}`), step('Divisão', `${factorial(n)} / (${factorial(k)} × ${factorial(n - k)}) = ${fixed(factorial(n) / (factorial(k) * factorial(n - k)))}`)], result);
  if (type === 'arranjo') return explanation('Arranjo', 'A(n,k) = n! / (n−k)!', `A(${n},${k}) = ${n}! / (${n} − ${k})!`, [step('Fatoriais', `${n}! = ${factorial(n)}; ${n - k}! = ${factorial(n - k)}`), step('Divisão', `${factorial(n)} / ${factorial(n - k)} = ${fixed(factorial(n) / factorial(n - k))}`)], result);
  return explanation('Arranjo com repetição', 'AR(n,k) = nᵏ', `AR(${n},${k}) = ${n}^${k}`, [step('Potência', `${n}^${k} = ${fixed(n ** k)}`)], result);
}

function statisticsExplanation(type, data, result) {
  const list = values(data);
  const sorted = [...list].sort((a, b) => a - b);
  if (type === 'media') {
    const sum = list.reduce((total, item) => total + item, 0);
    return explanation('Média aritmética', 'x̄ = Σx / n', `x̄ = (${list.join(' + ')}) / ${list.length}`, [step('Soma', `Σx = ${sum}`), step('Divisão', `${sum} / ${list.length} = ${fixed(sum / list.length)}`)], result);
  }
  if (type === 'mediana') {
    const middle = sorted.length / 2;
    const calculation = sorted.length % 2 ? `posição ${Math.floor(middle) + 1}: ${sorted[Math.floor(middle)]}` : `(${sorted[middle - 1]} + ${sorted[middle]}) / 2 = ${fixed((sorted[middle - 1] + sorted[middle]) / 2)}`;
    return explanation('Mediana', 'valor central da lista ordenada', `Lista ordenada: ${sorted.join(', ')}`, [step('Centro da lista', calculation)], result);
  }
  const frequency = list.reduce((map, item) => ({ ...map, [item]: (map[item] || 0) + 1 }), {});
  return explanation('Moda', 'moda = valor de maior frequência', `Frequências de ${list.join(', ')}`, [step('Contagem', Object.entries(frequency).map(([item, count]) => `${item}: ${count}`).join('; '))], result);
}

function financialExplanation(type, data, result) {
  const { p, v, vi, vf, c, i, n, t } = data;
  if (type === 'variacao') {
    const decimal = p / 100;
    return explanation('Variação de valor', 'Variação = (p / 100) × v', `(${p} / 100) × ${v}`, [step('Percentual decimal', `${p} / 100 = ${fixed(decimal)}`), step('Aplicação no valor', `${fixed(decimal)} × ${v} = ${fixed(decimal * v)}`)], result);
  }
  if (type === 'variacao-percentual') return explanation('Variação percentual', 'Variação % = (vf − vi) / vi × 100', `(${vf} − ${vi}) / ${vi} × 100`, [step('Diferença', `${vf} − ${vi} = ${vf - vi}`), step('Percentual', `${vf - vi} / ${vi} × 100 = ${fixed(((vf - vi) / vi) * 100)}%`)], result, { units: '%' });
  if (type === 'juros-simples') return explanation('Juros simples', 'J = C × i × n', `${c} × ${i} × ${n}`, [step('Multiplicação', `${c} × ${i} = ${fixed(c * i)}`), step('Juros', `${fixed(c * i)} × ${n} = ${fixed(c * i * n)}`)], result, { note: 'A taxa foi enviada à API em forma decimal.' });
  return explanation('Juros compostos', 'M = C × (1 + i)ᵗ', `${c} × (1 + ${i})^${t}`, [step('Fator de crescimento', `1 + ${i} = ${fixed(1 + i)}`), step('Potência', `${fixed(1 + i)}^${t} = ${fixed((1 + i) ** t)}`), step('Montante', `${c} × ${fixed((1 + i) ** t)} = ${fixed(c * ((1 + i) ** t))}`)], result, { note: 'A taxa foi enviada à API em forma decimal.' });
}

function kinematicsExplanation(type, data, result) {
  const { s0, sf, t0, tf, v0, vf, v, a, t, s, periodo, omega, raio, angulo } = data;
  const angleNote = 'Ângulo informado em radianos, como a MathAPI espera para lançamento oblíquo.';
  const definitions = {
    velocidade: ['Velocidade média', 'v = (sf − s0) / (tf − t0)', `(${sf} − ${s0}) / (${tf} − ${t0})`, [step('Variações', `Δs = ${sf - s0}; Δt = ${tf - t0}`), step('Divisão', `${sf - s0} / ${tf - t0} = ${fixed((sf - s0) / (tf - t0))}`)], 'm/s'],
    aceleracao: ['Aceleração média', 'a = (vf − v0) / (tf − t0)', `(${vf} − ${v0}) / (${tf} − ${t0})`, [step('Variações', `Δv = ${vf - v0}; Δt = ${tf - t0}`), step('Divisão', `${vf - v0} / ${tf - t0} = ${fixed((vf - v0) / (tf - t0))}`)], 'm/s²'],
    mru: ['MRU', 's = s0 + vt', `${s0} + ${v} × ${t}`, [step('Deslocamento', `${v} × ${t} = ${v * t}`), step('Posição', `${s0} + ${v * t} = ${fixed(s0 + v * t)}`)], 'm'],
    'mruv-posicao': ['MRUV: posição', 's = s0 + v0t + at² / 2', `${s0} + ${v0} × ${t} + ${a} × ${t}² / 2`, [step('Termos', `v0t = ${v0 * t}; at² / 2 = ${a} × ${t ** 2} / 2 = ${fixed(a * t ** 2 / 2)}`), step('Posição', `${s0} + ${v0 * t} + ${fixed(a * t ** 2 / 2)} = ${fixed(s0 + v0 * t + a * t ** 2 / 2)}`)], 'm'],
    'mruv-velocidade': ['MRUV: velocidade', 'v = v0 + at', `${v0} + ${a} × ${t}`, [step('Produto', `${a} × ${t} = ${a * t}`), step('Velocidade', `${v0} + ${a * t} = ${fixed(v0 + a * t)}`)], 'm/s'],
    torricelli: ['Torricelli', 'v² = v0² + 2a(s − s0)', `${v0}² + 2 × ${a} × (${s} − ${s0})`, [step('Termos', `${v0}² = ${v0 ** 2}; 2aΔs = 2 × ${a} × ${s - s0} = ${2 * a * (s - s0)}`), step('Raiz', `v = √${v0 ** 2 + 2 * a * (s - s0)} = ${fixed(Math.sqrt(v0 ** 2 + 2 * a * (s - s0)))}`)], 'm/s'],
    'mcu-velocidade-angular': ['MCU: velocidade angular', 'ω = 2π / T', `2π / ${periodo}`, [step('Divisão', `2π / ${periodo} = ${fixed((2 * Math.PI) / periodo)}`)], 'rad/s'],
    'mcu-velocidade-linear': ['MCU: velocidade linear', 'v = ωr', `${omega} × ${raio}`, [step('Produto', `${omega} × ${raio} = ${fixed(omega * raio)}`)], 'm/s'],
    'lancamento-velocidade': ['Lançamento oblíquo: velocidade', 'vx = v0 cos θ; vy = v0 sen θ − gt', `v0=${v0}, θ=${angulo}, t=${t}`, [step('Componente horizontal', `${v0} × cos(${angulo}) = ${fixed(v0 * Math.cos(angulo))}`), step('Componente vertical', `${v0} × sen(${angulo}) − 9,81 × ${t} = ${fixed(v0 * Math.sin(angulo) - 9.81 * t)}`)], 'm/s'],
    'lancamento-alcance': ['Lançamento oblíquo: alcance', 'A = v0² sen(2θ) / g', `${v0}² × sen(2 × ${angulo}) / 9,81`, [step('Substituição', `${v0 ** 2} × sen(${2 * angulo}) / 9,81 = ${fixed((v0 ** 2 * Math.sin(2 * angulo)) / 9.81)}`)], 'm'],
    'lancamento-altura-maxima': ['Lançamento oblíquo: altura máxima', 'H = v0² sen²(θ) / 2g', `${v0}² × sen²(${angulo}) / (2 × 9,81)`, [step('Substituição', `${v0 ** 2} × sen²(${angulo}) / 19,62 = ${fixed((v0 ** 2 * Math.sin(angulo) ** 2) / 19.62)}`)], 'm'],
    'lancamento-tempo-voo': ['Lançamento oblíquo: tempo de voo', 't = 2v0 sen(θ) / g', `2 × ${v0} × sen(${angulo}) / 9,81`, [step('Substituição', `2 × ${v0} × sen(${angulo}) / 9,81 = ${fixed((2 * v0 * Math.sin(angulo)) / 9.81)}`)], 's'],
  };
  const item = definitions[type];
  return explanation(item[0], item[1], item[2], item[3], result, { units: item[4], note: type.startsWith('lancamento') ? angleNote : undefined });
}

function physicsExplanation(kind, type, data, result) {
  if (kind === 'cinetica') return kinematicsExplanation(type, data, result);
  const { m, a, mu, N, k, x, F, d, angulo, v, h, T, s0, sf } = data;
  const formulas = {
    'forca-resultante': ['Força resultante', 'Fr = ma', `${m} × ${a}`, `${m} × ${a} = ${m * a}`, 'N'], peso: ['Peso', 'P = mg', `${m} × 9,81`, `${m} × 9,81 = ${fixed(m * 9.81)}`, 'N'],
    'forca-atrito': ['Força de atrito', 'Fat = μN', `${mu} × ${N}`, `${mu} × ${N} = ${fixed(mu * N)}`, 'N'], 'forca-elastica': ['Força elástica', 'Fel = kx', `${k} × ${x}`, `${k} × ${x} = ${fixed(k * x)}`, 'N'],
    trabalho: ['Trabalho', 'T = Fd cos(θ)', `${F} × ${d} × cos(${angulo}°)`, `${F} × ${d} × cos(${angulo}°) = ${fixed(F * d * Math.cos((angulo * Math.PI) / 180))}`, 'J'],
    cinetica: ['Energia cinética', 'Ec = mv² / 2', `${m} × ${v}² / 2`, `${m} × ${v ** 2} / 2 = ${fixed((m * v ** 2) / 2)}`, 'J'],
    'potencial-gravitacional': ['Energia potencial gravitacional', 'Ep = mgh', `${m} × 9,81 × ${h}`, `${m} × 9,81 × ${h} = ${fixed(m * 9.81 * h)}`, 'J'],
    'potencial-elastica': ['Energia potencial elástica', 'Ep = kx² / 2', `${k} × ${x}² / 2`, `${k} × ${x ** 2} / 2 = ${fixed((k * x ** 2) / 2)}`, 'J'],
    potencia: ['Potência', 'P = T / Δt', `${T} / (${sf} − ${s0})`, `${T} / ${sf - s0} = ${fixed(T / (sf - s0))}`, 'W'],
  };
  const item = formulas[type];
  return explanation(item[0], item[1], item[2], [step('Cálculo', item[3])], result, { units: item[4], note: type === 'trabalho' ? 'O ângulo do trabalho é informado em graus.' : undefined });
}

function solutionExplanation(type, data, result) {
  const { soluto, volume, solvente, n1, n2, massa } = data;
  const maps = {
    'concentracao-comum': ['Concentração comum', 'C = msoluto / V', `${soluto} / ${volume}`, `${fixed(soluto / volume)} g/L`, 'g/L'], molaridade: ['Molaridade', 'M = nsoluto / V', `${soluto} / ${volume}`, `${fixed(soluto / volume)} mol/L`, 'mol/L'],
    molalidade: ['Molalidade', 'W = nsoluto / msolvente', `${soluto} / ${solvente}`, `${fixed(soluto / solvente)} mol/kg`, 'mol/kg'], 'fracao-molar': ['Fração molar', 'X1 = n1 / (n1 + n2)', `${n1} / (${n1} + ${n2})`, `${n1} / ${n1 + n2} = ${fixed(n1 / (n1 + n2))}`, undefined],
    densidade: ['Densidade', 'd = m / V', `${massa} / ${volume}`, `${fixed(massa / volume)} g/mL`, 'g/mL'],
  };
  const item = maps[type];
  return explanation(item[0], item[1], item[2], [step('Divisão', item[3])], result, { units: item[4] });
}

export function buildCalculationExplanation({ kind, type, data, result }) {
  if (result === null || result === undefined) return null;
  if (kind === 'funcao') return functionExplanation(type, data, result);
  if (kind === 'analise') return analysisExplanation(type, data, result);
  if (kind === 'estatistica') return statisticsExplanation(type, data, result);
  if (kind === 'financeiro') return financialExplanation(type, data, result);
  if (kind === 'cinetica' || kind === 'dinamica' || kind === 'energia') return physicsExplanation(kind, type, data, result);
  if (kind === 'solucoes') return solutionExplanation(type, data, result);
  return explanation(type, 'Fórmula não disponível', '', [], result);
}

export function buildMatrixExplanation({ operation, a, b, result }) {
  const formula = operation === 'multiplicacao' ? 'Cᵢⱼ = Σₖ AᵢₖBₖⱼ' : operation === 'soma' ? 'Cᵢⱼ = Aᵢⱼ + Bᵢⱼ' : 'Cᵢⱼ = Aᵢⱼ − Bᵢⱼ';
  const symbol = operation === 'soma' ? '+' : operation === 'subtracao' ? '−' : null;
  const steps = [];
  result.forEach((row, rowIndex) => row.forEach((value, columnIndex) => {
    if (symbol) steps.push(step(`C${rowIndex + 1}${columnIndex + 1}`, `${a[rowIndex][columnIndex]} ${symbol} ${b[rowIndex][columnIndex]} = ${value}`));
    else {
      const products = a[rowIndex].map((item, index) => `${item} × ${b[index][columnIndex]}`);
      steps.push(step(`C${rowIndex + 1}${columnIndex + 1}`, `${products.join(' + ')} = ${value}`));
    }
  }));
  return explanation(`Matrizes: ${operation}`, formula, `A = ${matrixText(a)}; B = ${matrixText(b)}`, steps, result, { note: 'Os índices começam em 1 na explicação.' });
}
