const guide = (formula, explanation, values, result) => ({ formula, explanation, values, result });

export const calculationGuides = {
  funcao: {
    funcao1: guide('f(x) = ax + b', 'Multiplique x pelo coeficiente a e some b.', { a: 2, b: 3, x: 4 }, 'f(4) = 11'),
    funcao2: guide('f(x) = ax² + bx + c', 'Substitua x na expressão ou use a fórmula de Bhaskara para encontrar as raízes.', { a: 1, b: -3, c: 2, x: 4 }, 'f(4) = 6'),
  },
  analise: {
    permutacao: guide('P(n) = n!', 'Use quando todos os elementos serão ordenados.', { n: 5 }, 'P(5) = 5! = 120'),
    combinacao: guide('C(n, k) = n! / (k!(n − k)!)', 'Use quando a ordem das escolhas não importa.', { n: 5, k: 2 }, 'C(5, 2) = 10'),
    arranjo: guide('A(n, k) = n! / (n − k)!', 'Use quando a ordem das escolhas importa.', { n: 5, k: 2 }, 'A(5, 2) = 20'),
    arranjoRep: guide('AR(n, k) = nᵏ', 'Use quando há repetição e a ordem importa.', { n: 3, k: 2 }, 'AR(3, 2) = 9'),
  },
  estatistica: {
    media: guide('x̄ = Σx / n', 'Some os valores e divida pela quantidade de números.', { numeros: '1, 2, 3, 4' }, 'x̄ = 2,5'),
    mediana: guide('Valor central da lista ordenada', 'Ordene os valores. Com quantidade ímpar, escolha o valor do meio.', { numeros: '1, 3, 5, 7, 9' }, 'Mediana = 5'),
    moda: guide('Valor com maior frequência', 'Observe qual número se repete mais vezes.', { numeros: '1, 2, 2, 3' }, 'Moda = 2'),
  },
  financeiro: {
    variacao: guide('Variação = p / 100 × v', 'Converta o percentual em decimal e multiplique pelo valor de referência.', { p: 30, v: 10 }, 'Variação = 3'),
    'variacao-percentual': guide('Variação % = (vf − vi) / vi × 100', 'Compare a diferença entre os valores com o valor inicial.', { vi: 100, vf: 125 }, 'Variação = 25%'),
    'juros-simples': guide('J = C × i × n', 'A taxa informada em percentual é convertida para decimal antes do cálculo.', { c: 100, i: 2, n: 2 }, 'J = 4'),
    'juros-compostos': guide('M = C × (1 + i)ᵗ', 'O montante cresce sobre o saldo acumulado em cada período.', { c: 100, i: 10, t: 2 }, 'M = 121'),
  },
  cinetica: {
    velocidade: guide('v = (sf − s0) / (tf − t0)', 'Divida o deslocamento pelo intervalo de tempo.', { s0: 0, sf: 10, t0: 0, tf: 2 }, 'v = 5'),
    aceleracao: guide('a = (vf − v0) / (tf − t0)', 'Divida a variação de velocidade pelo intervalo de tempo.', { v0: 0, vf: 10, t0: 0, tf: 2 }, 'a = 5'),
    mru: guide('s = s0 + vt', 'Some à posição inicial o produto da velocidade pelo tempo.', { s0: 0, v: 5, t: 2 }, 's = 10'),
    'mruv-posicao': guide('s = s0 + v0t + at² / 2', 'Use posição inicial, velocidade inicial, aceleração e tempo.', { s0: 0, v0: 2, a: 1, t: 3 }, 's = 10,5'),
    'mruv-velocidade': guide('v = v0 + at', 'Some à velocidade inicial o produto da aceleração pelo tempo.', { v0: 2, a: 3, t: 4 }, 'v = 14'),
    torricelli: guide('v² = v0² + 2a(s − s0)', 'Relacione as velocidades, aceleração e posições sem usar o tempo.', { v0: 0, a: 2, s: 9, s0: 0 }, 'v = 6'),
    'mcu-velocidade-angular': guide('ω = 2π / T', 'Divida uma volta completa pelo período.', { periodo: 2 }, 'ω ≈ 3,14 rad/s'),
    'mcu-velocidade-linear': guide('v = ωr', 'Multiplique a velocidade angular pelo raio.', { omega: 4, raio: 2 }, 'v = 8'),
    'lancamento-velocidade': guide('vx = v0 cos θ; vy = v0 sen θ − gt', 'Informe o ângulo em radianos, como 0,785398 para 45°.', { v0: 20, angulo: 0.785398, t: 1 }, 'vx ≈ 14,14; vy ≈ 4,33'),
    'lancamento-alcance': guide('A = v0² sen(2θ) / g', 'Informe o ângulo em radianos.', { v0: 20, angulo: 0.785398 }, 'A ≈ 40,77'),
    'lancamento-altura-maxima': guide('H = v0² sen²(θ) / 2g', 'Informe o ângulo em radianos.', { v0: 20, angulo: 0.785398 }, 'H ≈ 10,19'),
    'lancamento-tempo-voo': guide('t = 2v0 sen(θ) / g', 'Informe o ângulo em radianos.', { v0: 20, angulo: 0.785398 }, 't ≈ 2,88 s'),
  },
  dinamica: {
    'forca-resultante': guide('Fr = ma', 'Multiplique a massa pela aceleração.', { m: 10, a: 2 }, 'Fr = 20 N'),
    peso: guide('P = mg', 'Multiplique a massa pela gravidade (g = 9,81 m/s²).', { m: 10 }, 'P = 98,1 N'),
    'forca-atrito': guide('Fat = μN', 'Multiplique o coeficiente de atrito pela força normal.', { mu: 0.3, N: 50 }, 'Fat = 15 N'),
    'forca-elastica': guide('Fel = kx', 'Multiplique a constante elástica pela deformação.', { k: 200, x: 0.1 }, 'Fel = 20 N'),
  },
  energia: {
    trabalho: guide('T = Fd cos(θ)', 'Informe o ângulo em graus; 0° representa uma força na direção do deslocamento.', { F: 10, d: 5, angulo: 0 }, 'T = 50 J'),
    cinetica: guide('Ec = mv² / 2', 'Multiplique a massa pelo quadrado da velocidade e divida por dois.', { m: 2, v: 3 }, 'Ec = 9 J'),
    'potencial-gravitacional': guide('Ep = mgh', 'Multiplique massa, gravidade e altura.', { m: 2, h: 5 }, 'Ep = 98,1 J'),
    'potencial-elastica': guide('Ep = kx² / 2', 'Multiplique a constante pelo quadrado da deformação e divida por dois.', { k: 200, x: 0.1 }, 'Ep = 1 J'),
    potencia: guide('P = T / (sf − s0)', 'Divida o trabalho pelo intervalo de tempo.', { T: 100, s0: 0, sf: 5 }, 'P = 20 W'),
  },
  solucoes: {
    'concentracao-comum': guide('C = msoluto / V', 'Divida a massa do soluto pelo volume da solução.', { soluto: 10, volume: 2 }, 'C = 5 g/L'),
    molaridade: guide('M = nsoluto / V', 'Divida a quantidade de matéria pelo volume da solução.', { soluto: 3, volume: 1 }, 'M = 3 mol/L'),
    molalidade: guide('W = nsoluto / msolvente', 'Divida a quantidade de soluto pela massa do solvente.', { soluto: 2, solvente: 0.5 }, 'W = 4 mol/kg'),
    'fracao-molar': guide('X1 = n1 / (n1 + n2)', 'Divida a quantidade do componente pela quantidade total.', { n1: 2, n2: 3 }, 'X1 = 0,4'),
    densidade: guide('d = m / V', 'Divida a massa pelo volume.', { massa: 10, volume: 5 }, 'd = 2'),
  },
};

export function getCalculationGuide(kind, type) {
  return calculationGuides[kind]?.[type] || null;
}
