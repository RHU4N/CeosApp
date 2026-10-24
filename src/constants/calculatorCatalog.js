import { colors } from './theme';

export const areas = [
  { key: 'matematica', title: 'Matemática', icon: '∑', color: colors.math, detail: 'Funções, análise combinatória, estatística e matemática financeira.' },
  { key: 'fisica', title: 'Física', icon: '⚛', color: colors.physics, detail: 'Cinemática, dinâmica e energia.' },
  { key: 'quimica', title: 'Química', icon: '⚗', color: colors.chemistry, detail: 'Soluções e conceitos de química.' },
];

export const calculators = [
  { key: 'funcao', area: 'matematica', title: 'Função', detail: 'Cálculos e fórmulas de funções matemáticas.', image: require('../../assets/web/image.png') },
  { key: 'matrizes', area: 'matematica', title: 'Matrizes', detail: 'Adição, subtração e multiplicação de matrizes.', image: require('../../assets/web/image.png') },
  { key: 'analise', area: 'matematica', title: 'Análise Combinatória', detail: 'Permutação, combinação e arranjo.', image: require('../../assets/web/analisecombinatoria.png') },
  { key: 'estatistica', area: 'matematica', title: 'Estatística', detail: 'Média, mediana e moda.', image: require('../../assets/web/estatistica.png') },
  { key: 'financeiro', area: 'matematica', title: 'Matemática Financeira', detail: 'Variação, juros simples e compostos.', image: require('../../assets/web/financeiro.png') },
  { key: 'cinetica', area: 'fisica', title: 'Cinemática', detail: 'Velocidade, aceleração e movimento.', image: require('../../assets/web/cinetica.jpg') },
  { key: 'dinamica', area: 'fisica', title: 'Dinâmica', detail: 'Forças, leis de Newton e aplicações.', image: require('../../assets/web/dinamica.png') },
  { key: 'energia', area: 'fisica', title: 'Energia', detail: 'Trabalho, energia cinética e potencial.', image: require('../../assets/web/energia.png') },
  { key: 'solucoes', area: 'quimica', title: 'Soluções', detail: 'Molaridade, molalidade, densidade, fração molar e concentração comum.', image: require('../../assets/web/concentracao.png') },
  { key: 'estequiometria', area: 'quimica', title: 'Estequiometria', detail: 'Balanceamento e cálculos estequiométricos.', image: require('../../assets/web/estequiometria.png'), disabled: true },
  { key: 'termoquimica', area: 'quimica', title: 'Termoquímica', detail: 'Entalpia e calor trocado.', image: require('../../assets/web/termoquimica.png'), disabled: true },
];

export const getArea = (key) => areas.find((area) => area.key === key);
