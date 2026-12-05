// Componentes básicos: estados vazios/preenchidos, variantes e interações de toque.
import React, { createRef } from 'react';
import { Text } from 'react-native';
import { render, screen, fireEvent } from '@testing-library/react-native';
import { Screen } from '../src/components/Screen';
import { AppIcon } from '../src/components/AppIcon';
import { CeosFooter } from '../src/components/CeosFooter';
import { CalculationExplanation } from '../src/components/CalculationExplanation';
import { ChoiceChips } from '../src/components/ChoiceChips';
import { CalculationGuide } from '../src/components/CalculationGuide';
import { ErrorMessage, ResultCard, LoadingState, EmptyState } from '../src/components/Feedback';
import { PrimaryButton } from '../src/components/PrimaryButton';
import { FormInput } from '../src/components/FormInput';
import { CalculationTypeSelector } from '../src/components/CalculationTypeSelector';

const mockRouter = { push: jest.fn() };
jest.mock('expo-router', () => ({ useRouter: () => mockRouter }));
let mockUser = null;
jest.mock('../src/contexts/AuthContext', () => ({ useAuth: () => ({ user: mockUser }) }));
const { AccountShortcuts } = require('../src/components/AccountShortcuts');

// Aciona o estilo "pressionado" de todos os Pressables (style recebe { pressed }).
function pressStyles(root) {
  root.findAll((node) => typeof node.props?.style === 'function').forEach((node) => {
    node.props.style({ pressed: true });
    node.props.style({ pressed: false });
  });
}

afterEach(() => { jest.clearAllMocks(); mockUser = null; });

test('Screen, AppIcon e CeosFooter', () => {
  render(<Screen style={{ flex: 1 }}><Text>conteúdo</Text></Screen>);
  render(<Screen edges={['top']}><Text>topo</Text></Screen>);
  render(<AppIcon name="math" color="red" />);
  render(<AppIcon name="history" />);
  render(<AppIcon name="desconhecido" size={10} />);
  const footer = render(<CeosFooter />);
  footer.UNSAFE_root.findAll((n) => typeof n.props?.onPress === 'function').forEach((n) => n.props.onPress());
  pressStyles(footer.UNSAFE_root);
  expect(screen.getAllByText('Céos').length).toBeGreaterThan(0);
});

test('CalculationExplanation com e sem unidade/nota', () => {
  const theme = { color: 'blue', dark: 'navy' };
  const { rerender } = render(<CalculationExplanation explanation={null} theme={theme} />);
  rerender(<CalculationExplanation theme={theme} explanation={{ operation: 'Op', formula: 'f', substitution: 's', steps: [{ label: 'a', value: '1' }], finalResult: '1', units: 'm', note: 'nota' }} />);
  expect(screen.getByText('Unidade: m')).toBeTruthy();
  rerender(<CalculationExplanation theme={theme} explanation={{ operation: 'Op', formula: 'f', substitution: 's', steps: [], finalResult: '1' }} />);
  expect(screen.queryByText('nota')).toBeNull();
});

test('ChoiceChips e CalculationTypeSelector (chips e lista modal)', () => {
  const onChange = jest.fn();
  const few = [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }];
  const chips = render(<ChoiceChips label="Tipo" value="a" options={few} onChange={onChange} />);
  fireEvent.press(screen.getByText('B'));
  pressStyles(chips.UNSAFE_root);
  render(<ChoiceChips label="Tipo" value="a" options={few} onChange={onChange} disabled />);
  render(<CalculationTypeSelector label="Op" value="a" options={few} onChange={onChange} />);
  const many = [{ value: 'a', label: 'Alfa' }, { value: 'b', label: 'Beta' }, { value: 'c', label: 'Gama' }, { value: 'd', label: 'Delta' }];
  const view = render(<CalculationTypeSelector label="Operação" value="b" options={many} onChange={onChange} />);
  fireEvent.press(screen.getByLabelText('Operação: Beta'));
  fireEvent.press(screen.getByLabelText('Gama'));
  expect(onChange).toHaveBeenLastCalledWith('c');
  fireEvent.press(screen.getByLabelText('Operação: Beta'));
  view.UNSAFE_root.findAll((n) => n.props?.accessible === false && typeof n.props?.onPress === 'function').forEach((n) => n.props.onPress({ stopPropagation: jest.fn() }));
  fireEvent.press(screen.getByLabelText('Fechar opções'));
  fireEvent.press(screen.getByLabelText('Operação: Beta'));
  view.UNSAFE_root.findAll((n) => typeof n.props?.onRequestClose === 'function').forEach((n) => n.props.onRequestClose());
  render(<CalculationTypeSelector label="Operação" value="z" options={many} onChange={onChange} disabled />);
  expect(screen.getByLabelText('Operação: Selecionar operação')).toBeTruthy();
});

test('CalculationGuide: vazio, expandir, usar exemplo e tema padrão', () => {
  const onUseExample = jest.fn();
  const { rerender } = render(<CalculationGuide guide={null} onUseExample={onUseExample} />);
  rerender(<CalculationGuide guide={{ formula: 'd = m / V', explanation: 'Divida', result: 'd = 2.5' }} onUseExample={onUseExample} />);
  fireEvent.press(screen.getByLabelText('Ver fórmula e exemplo'));
  expect(screen.getByText('d = 2,5')).toBeTruthy();
  fireEvent.press(screen.getByText('Usar este exemplo'));
  expect(onUseExample).toHaveBeenCalled();
});

test('Feedback: erro, resultado, carregando e vazio', () => {
  render(<ErrorMessage message="" />);
  render(<ErrorMessage message="Falhou" />);
  expect(screen.getByText('Falhou')).toBeTruthy();
  render(<ResultCard value={null} />);
  render(<ResultCard value={2.5} />);
  expect(screen.getByText('2,5')).toBeTruthy();
  render(<ResultCard title="R" value={1} theme={{ color: 'a', dark: 'b' }} explanation={{ operation: 'Op', formula: 'f', substitution: 's', steps: [] }} />);
  render(<LoadingState />);
  render(<LoadingState label="Buscando" />);
  render(<EmptyState title="Nada" />);
  render(<EmptyState title="Nada" detail="Sem itens" />);
  expect(screen.getByText('Sem itens')).toBeTruthy();
});

test('PrimaryButton: variantes, carregando e desabilitado', () => {
  const onPress = jest.fn();
  const view = render(<PrimaryButton title="Ok" onPress={onPress} />);
  fireEvent.press(screen.getByText('Ok'));
  pressStyles(view.UNSAFE_root);
  for (const props of [{ variant: 'outline' }, { loading: true }, { loading: true, variant: 'outline' }, { disabled: true }, { variant: 'ghost' }]) {
    const v = render(<PrimaryButton title="X" onPress={onPress} {...props} />);
    pressStyles(v.UNSAFE_root);
  }
  expect(onPress).toHaveBeenCalledTimes(1);
});

test('FormInput: rótulo, dica, erro e alternância de senha', () => {
  const ref = createRef();
  render(<FormInput ref={ref} label="Senha" secureTextEntry hint="Use uma frase" />);
  fireEvent.press(screen.getByLabelText('Mostrar senha'));
  expect(screen.getByLabelText('Ocultar senha')).toBeTruthy();
  render(<FormInput placeholder="sem rótulo" error="Obrigatório" hint="ignorada" />);
  expect(screen.getByText('Obrigatório')).toBeTruthy();
  expect(screen.queryByText('ignorada')).toBeNull();
});

test('AccountShortcuts para visitante e usuário', () => {
  render(<AccountShortcuts />);
  fireEvent.press(screen.getByText('Criar conta grátis'));
  fireEvent.press(screen.getByText('Já tenho conta: entrar'));
  mockUser = { id: 'u' };
  const view = render(<AccountShortcuts />);
  fireEvent.press(screen.getByLabelText(/^Favoritos:/));
  pressStyles(view.UNSAFE_root);
  expect(mockRouter.push.mock.calls.map((c) => c[0])).toEqual(['/register', '/login', '/(app)/favorites']);
});
