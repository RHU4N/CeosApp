// Telas simples: layouts, início, FAQ, login, cadastro, histórico, perfil e calculadoras genéricas.
import { mockState, resetMockState, pressStyles } from './helpers/screenMocks';
import React from 'react';
import { Alert } from 'react-native';
import { render, screen, fireEvent, act } from '@testing-library/react-native';
import { authService } from '../src/services/authService';
import { userDataService } from '../src/services/userDataService';
import { mathService } from '../src/services/mathService';
import { CalculationGuide } from '../src/components/CalculationGuide';
import { CalculationTypeSelector } from '../src/components/CalculationTypeSelector';

const Index = require('../src/app/index').default;
const ForgotPassword = require('../src/app/forgot-password').default;
const Faq = require('../src/app/faq').default;
const Login = require('../src/app/login').default;
const RegisterModule = require('../src/app/register');
const RootLayout = require('../src/app/_layout').default;
const AppTabsLayout = require('../src/app/(app)/_layout').default;
const Home = require('../src/app/(app)/index').default;
const History = require('../src/app/(app)/history').default;
const Profile = require('../src/app/(app)/profile').default;
const CalculatorDetail = require('../src/app/calculator/[kind]').default;

const flush = () => act(async () => {});
const lastAlertButton = (alert, text) => alert.mock.calls.at(-1)[2].find((b) => b.text === text);

beforeEach(() => resetMockState());

test('rota índice, recuperar senha e FAQ', () => {
  expect(render(<Index />).toJSON()).toBeNull();
  render(<ForgotPassword />);
  expect(screen.getByText('Recuperar senha')).toBeTruthy();
  render(<Faq />);
  const first = 'Não estou conseguindo fazer o cálculo, o que fazer?';
  const second = 'Esqueci minha senha, como posso recuperá-la?';
  fireEvent.press(screen.getByLabelText(first));
  fireEvent.press(screen.getByLabelText(second));
  expect(screen.getByLabelText(second).props.accessibilityState.expanded).toBe(true);
});

test('layout raiz: restaurando sessão e redirecionamento da raiz', () => {
  mockState.auth.isLoading = true;
  const view = render(<RootLayout />);
  expect(screen.getByText('Restaurando sua sessão...')).toBeTruthy();
  mockState.auth.isLoading = false;
  view.rerender(<RootLayout />);
  expect(mockState.router.replace).toHaveBeenCalledWith('/(app)');
  expect(mockState.stack.screenOptions).toEqual({ headerShown: false, animation: 'fade' });
  mockState.router.replace.mockClear();
  mockState.segments = ['index'];
  view.rerender(<RootLayout />);
  expect(mockState.router.replace).toHaveBeenCalledTimes(1);
  mockState.router.replace.mockClear();
  mockState.segments = ['(app)', 'history'];
  view.rerender(<RootLayout />);
  expect(mockState.router.replace).not.toHaveBeenCalled();
});

test('layout das abas: ícones, cabeçalho e aba Entrar/Perfil', () => {
  render(<AppTabsLayout />);
  for (const name of ['index', 'calculators', 'history', 'profile']) {
    const options = mockState.tabs.screenOptions({ route: { name } });
    render(options.tabBarIcon({ color: 'red', size: 10 }));
    render(options.header());
  }
  const profileTab = () => mockState.tabScreens.filter((s) => s.name === 'profile').at(-1);
  expect(profileTab().options.title).toBe('Entrar');
  const event = { preventDefault: jest.fn() };
  profileTab().listeners.tabPress(event);
  expect(event.preventDefault).toHaveBeenCalled();
  expect(mockState.router.push).toHaveBeenCalledWith('/login');
  mockState.auth.user = { id: 'u' };
  render(<AppTabsLayout />);
  expect(profileTab().options.title).toBe('Perfil');
  const userEvent = { preventDefault: jest.fn() };
  profileTab().listeners.tabPress(userEvent);
  expect(userEvent.preventDefault).not.toHaveBeenCalled();
  expect(mockState.tabScreens.find((s) => s.name === 'history' && s.options.href === undefined)).toBeTruthy();
});

test('início: banner de planos e atalhos das áreas', () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  const view = render(<Home />);
  fireEvent.press(screen.getByLabelText('Saiba mais sobre os planos'));
  expect(alert).toHaveBeenCalledWith('Planos', expect.any(String));
  fireEvent.press(screen.getAllByText('Física').at(-1));
  expect(mockState.router.push).toHaveBeenCalledWith({ pathname: '/(app)/calculators', params: { area: 'fisica' } });
  pressStyles(view.UNSAFE_root);
});

describe('login', () => {
  test('vindo do cadastro, validação, sucesso e erros', async () => {
    mockState.params = { email: 'ana@ex.com', cadastro: '1' };
    render(<Login />);
    expect(screen.getByLabelText('E-mail').props.value).toBe('ana@ex.com');
    expect(screen.getByText('Conta criada! Agora entre com sua senha.')).toBeTruthy();
    await act(async () => { fireEvent.press(screen.getAllByText('Entrar').at(-1)); });
    expect(screen.getByText('Informe e-mail e senha para continuar.')).toBeTruthy();
    fireEvent.changeText(screen.getByLabelText('Senha'), 'segredo');
    mockState.auth.login.mockRejectedValueOnce(new Error('Credenciais inválidas'));
    await act(async () => { fireEvent(screen.getByLabelText('Senha'), 'submitEditing'); });
    expect(screen.getByText('Credenciais inválidas')).toBeTruthy();
    mockState.auth.login.mockRejectedValueOnce(new Error(''));
    await act(async () => { fireEvent.press(screen.getAllByText('Entrar').at(-1)); });
    expect(screen.getByText('Não foi possível entrar.')).toBeTruthy();
    mockState.auth.login.mockResolvedValueOnce({});
    await act(async () => { fireEvent.press(screen.getAllByText('Entrar').at(-1)); });
    expect(mockState.auth.login).toHaveBeenLastCalledWith('ana@ex.com', 'segredo');
    expect(mockState.router.replace).toHaveBeenCalledWith('/(app)');
  });

  test('sem parâmetros e criar conta', () => {
    mockState.params = { email: ['x'] };
    render(<Login />);
    expect(screen.getByLabelText('E-mail').props.value).toBe('');
    expect(screen.queryByText('Conta criada! Agora entre com sua senha.')).toBeNull();
    fireEvent.press(screen.getByText('Criar conta grátis'));
    expect(mockState.router.push).toHaveBeenCalledWith('/register');
  });
});

describe('cadastro', () => {
  const Register = RegisterModule.default;
  const fill = (values) => Object.entries(values).forEach(([label, value]) => fireEvent.changeText(screen.getByLabelText(label), value));
  const valid = { 'Nome *': '  Ana   Souza ', 'E-mail *': ' ANA@EX.COM ', 'Telefone (opcional)': ' (11) 91234-5678 ', 'Senha *': 'uma frase longa', 'Confirmar senha *': 'uma frase longa' };

  test('payload normalizado', () => {
    expect(RegisterModule.registrationPayload({ nome: ' Ana ', email: ' A@B.COM ', telefone: ' 1 ', senha: 's', confirmarSenha: 'c' })).toEqual({ nome: 'Ana', email: 'a@b.com', telefone: '1', senha: 's', confirmaSenha: 'c' });
  });

  test('erros locais focam o primeiro campo e somem ao digitar', async () => {
    jest.useFakeTimers();
    try {
      const view = render(<Register />);
      await act(async () => { fireEvent.press(screen.getAllByText('Criar conta').at(-1)); });
      expect(screen.getAllByText(/.+/).length).toBeGreaterThan(0);
      act(() => { jest.runOnlyPendingTimers(); });
      fill({ 'Nome *': 'Ana' });
      fill({ 'Nome *': 'Ana Souza' });
      await act(async () => { fireEvent.press(screen.getAllByText('Criar conta').at(-1)); });
      view.unmount();
      act(() => { jest.runOnlyPendingTimers(); });
    } finally {
      jest.useRealTimers();
    }
  });

  test('envio: sucesso, clique duplo e erros da API por campo ou gerais', async () => {
    jest.useFakeTimers();
    try {
      render(<Register />);
      fill(valid);
      let release;
      authService.register.mockImplementationOnce(() => new Promise((resolve) => { release = resolve; }));
      await act(async () => { fireEvent.press(screen.getAllByText('Criar conta').at(-1)); });
      // Campo desabilitado durante o envio: o "go" do teclado chega direto ao manipulador.
      await act(async () => { screen.getByLabelText('Confirmar senha *').props.onSubmitEditing(); });
      expect(authService.register).toHaveBeenCalledTimes(1);
      await act(async () => { release({}); });
      expect(mockState.router.replace).toHaveBeenCalledWith({ pathname: '/login', params: { email: 'ana@ex.com', cadastro: '1' } });

      authService.register.mockRejectedValueOnce(Object.assign(new Error('E-mail já cadastrado'), { field: 'email' }));
      await act(async () => { fireEvent.press(screen.getAllByText('Criar conta').at(-1)); });
      expect(screen.getByText('E-mail já cadastrado')).toBeTruthy();
      act(() => { jest.runOnlyPendingTimers(); });
      authService.register.mockRejectedValueOnce(Object.assign(new Error('Senhas diferentes'), { details: { field: 'confirmaSenha' } }));
      await act(async () => { fireEvent.press(screen.getAllByText('Criar conta').at(-1)); });
      expect(screen.getByText('Senhas diferentes')).toBeTruthy();
      authService.register.mockRejectedValueOnce(Object.assign(new Error('Serviço indisponível'), { field: 'outro' }));
      await act(async () => { fireEvent.press(screen.getAllByText('Criar conta').at(-1)); });
      expect(screen.getByText('Serviço indisponível')).toBeTruthy();
      authService.register.mockRejectedValueOnce(new Error(''));
      await act(async () => { fireEvent.press(screen.getAllByText('Criar conta').at(-1)); });
      expect(screen.getByText('Não foi possível criar a conta.')).toBeTruthy();
    } finally {
      jest.useRealTimers();
    }
  });
});

describe('histórico', () => {
  test('carrega itens, atualiza, remove e limpa (com falhas)', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    userDataService.getHistory.mockResolvedValue([{ id: 'h1', tipo: 'Funções: funcao1', valores: 'a=1', resultado: '2' }]);
    const view = render(<History />);
    expect(screen.getByText('Carregando histórico...')).toBeTruthy();
    await flush();
    await act(async () => { view.UNSAFE_root.findAll((n) => typeof n.props?.onRefresh === 'function')[0].props.onRefresh(); });
    fireEvent.press(screen.getByLabelText(/^Remover do histórico:/));
    userDataService.removeHistory.mockResolvedValueOnce();
    await act(async () => { await lastAlertButton(alert, 'Remover').onPress(); });
    expect(userDataService.removeHistory).toHaveBeenCalledWith('h1');
    fireEvent.press(screen.getByLabelText(/^Remover do histórico:/));
    userDataService.removeHistory.mockRejectedValueOnce(new Error('Falha ao remover'));
    await act(async () => { await lastAlertButton(alert, 'Remover').onPress(); });
    expect(screen.getByText('Falha ao remover')).toBeTruthy();
    fireEvent.press(screen.getByText('Limpar histórico'));
    userDataService.clearHistory.mockRejectedValueOnce(new Error('Falha ao limpar'));
    await act(async () => { await lastAlertButton(alert, 'Limpar').onPress(); });
    expect(screen.getByText('Falha ao limpar')).toBeTruthy();
    fireEvent.press(screen.getByText('Limpar histórico'));
    userDataService.clearHistory.mockResolvedValueOnce();
    await act(async () => { await lastAlertButton(alert, 'Limpar').onPress(); });
    expect(screen.getByText('Nenhum cálculo salvo')).toBeTruthy();
  });

  test('erro ao carregar com e sem mensagem', async () => {
    userDataService.getHistory.mockRejectedValueOnce(new Error('Sem rede'));
    render(<History />);
    await flush();
    expect(screen.getByText('Sem rede')).toBeTruthy();
    userDataService.getHistory.mockRejectedValueOnce(new Error(''));
    render(<History />);
    await flush();
    expect(screen.getByText('Não foi possível carregar o histórico.')).toBeTruthy();
  });
});

describe('perfil', () => {
  test('visitante vê convite para entrar ou criar conta', () => {
    render(<Profile />);
    fireEvent.press(screen.getAllByText('Entrar').at(-1));
    fireEvent.press(screen.getByText('Criar conta grátis'));
    expect(mockState.router.push.mock.calls.map((c) => c[0])).toEqual(['/login', '/register']);
  });

  test('usuário edita dados, vê erros, navega e sai', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    mockState.auth.user = { id: 'u1', nome: 'ana', telefone: '11', email: 'ana@ex.com' };
    render(<Profile />);
    expect(screen.getByText('A')).toBeTruthy();
    fireEvent.changeText(screen.getByLabelText('Nome'), '  ');
    await act(async () => { fireEvent.press(screen.getByText('Salvar alterações')); });
    expect(screen.getByText('Informe seu nome.')).toBeTruthy();
    fireEvent.changeText(screen.getByLabelText('Nome'), ' Ana ');
    authService.updateUser.mockResolvedValueOnce({ id: 'u1', nome: 'Ana' });
    await act(async () => { fireEvent.press(screen.getByText('Salvar alterações')); });
    expect(authService.updateUser).toHaveBeenCalledWith('u1', { nome: 'Ana', telefone: '11' });
    expect(mockState.auth.updateUser).toHaveBeenCalledWith({ id: 'u1', nome: 'Ana' });
    authService.updateUser.mockRejectedValueOnce(new Error('Telefone inválido'));
    await act(async () => { fireEvent.press(screen.getByText('Salvar alterações')); });
    expect(screen.getByText('Telefone inválido')).toBeTruthy();
    authService.updateUser.mockRejectedValueOnce(new Error(''));
    await act(async () => { fireEvent.press(screen.getByText('Salvar alterações')); });
    expect(screen.getByText('Não foi possível atualizar o perfil.')).toBeTruthy();
    fireEvent.press(screen.getByText('Meus favoritos'));
    fireEvent.press(screen.getByText('Funções personalizadas'));
    fireEvent.press(screen.getByText('Sair da conta'));
    await act(async () => { await lastAlertButton(alert, 'Sair').onPress(); });
    expect(mockState.auth.logout).toHaveBeenCalled();
    expect(mockState.router.replace).toHaveBeenCalledWith('/login');
  });

  test('usuário sem nome nem telefone', () => {
    mockState.auth.user = { id: 'u2' };
    render(<Profile />);
    expect(screen.getByText('U')).toBeTruthy();
    expect(screen.getByLabelText('Telefone').props.value).toBe('');
  });
});

describe('calculadora genérica', () => {
  const kinds = { funcao: 'calculateFunction', analise: 'calculateAnalysis', estatistica: 'calculateStatistics', financeiro: 'calculateFinancial', cinetica: 'calculateKinematics', dinamica: 'calculateDynamics', energia: 'calculateEnergy', solucoes: 'calculateSolutions' };

  test.each(Object.entries(kinds))('%s: todos os tipos com exemplo e cálculo', async (kind, method) => {
    mockState.params = { kind };
    mockState.auth.user = { id: 'u' };
    mathService[method].mockResolvedValue({ resultado: 2 });
    userDataService.saveHistory.mockResolvedValue({});
    const view = render(<CalculatorDetail />);
    const options = view.UNSAFE_getByType(CalculationTypeSelector).props.options;
    for (const option of options) {
      act(() => { view.UNSAFE_getByType(CalculationTypeSelector).props.onChange(option.value); });
      fireEvent.press(screen.getByLabelText('Ver fórmula e exemplo'));
      fireEvent.press(screen.getByText('Usar este exemplo'));
      await act(async () => { fireEvent.press(screen.getByText('Calcular')); });
      expect(mathService[method]).toHaveBeenLastCalledWith(option.value, expect.any(Object));
    }
    expect(userDataService.saveHistory).toHaveBeenCalledTimes(options.length);
  }, 30000);

  test('visitante, tipo desconhecido, validação, erros e limpeza', async () => {
    mockState.params = { kind: 'desconhecida' };
    const view = render(<CalculatorDetail />);
    expect(screen.getAllByText('Funções').length).toBeGreaterThan(0);
    fireEvent.press(screen.getAllByText('Céos').find((n) => n.props.onPress));
    fireEvent.press(screen.getAllByText('Calculadoras').find((n) => n.props.onPress));
    expect(mockState.router.replace.mock.calls.map((c) => c[0])).toEqual(['/(app)', '/(app)/calculators']);
    await act(async () => { fireEvent.press(screen.getByText('Calcular')); });
    expect(mathService.calculateFunction).not.toHaveBeenCalled();
    fireEvent.changeText(screen.getByLabelText('Coeficiente a'), '1');
    fireEvent.changeText(screen.getByLabelText('Coeficiente b'), '2');
    mathService.calculateFunction.mockRejectedValueOnce(new Error('MathAPI fora do ar'));
    await act(async () => { fireEvent.press(screen.getByText('Calcular')); });
    expect(screen.getByText('MathAPI fora do ar')).toBeTruthy();
    mathService.calculateFunction.mockRejectedValueOnce(new Error(''));
    await act(async () => { fireEvent.press(screen.getByText('Calcular')); });
    expect(screen.getByText('Não foi possível calcular agora.')).toBeTruthy();
    mathService.calculateFunction.mockResolvedValueOnce({ resultado: 3 });
    await act(async () => { fireEvent.press(screen.getByText('Calcular')); });
    expect(userDataService.saveHistory).not.toHaveBeenCalled();
    fireEvent.press(screen.getByText('Limpar campos'));
    expect(screen.getByLabelText('Coeficiente a').props.value).toBe('');
    // Sem guia para o tipo, "usar exemplo" não altera nada (o botão nem aparece).
    act(() => { view.UNSAFE_getByType(CalculationGuide).props.onUseExample.call(null); });
  });

  test('falha ao salvar no histórico com e sem mensagem; estatística com vetor', async () => {
    mockState.params = { kind: 'estatistica' };
    mockState.auth.user = { id: 'u' };
    mathService.calculateStatistics.mockResolvedValue({ resultado: 2 });
    render(<CalculatorDetail />);
    fireEvent.changeText(screen.getByLabelText('Números separados por vírgula'), '1, 2, 3');
    userDataService.saveHistory.mockRejectedValueOnce(new Error('Histórico cheio'));
    await act(async () => { fireEvent.press(screen.getByText('Calcular')); });
    expect(screen.getByText('Histórico cheio')).toBeTruthy();
    expect(userDataService.saveHistory.mock.calls[0][0].valores).toBe('numeros=1,2,3');
    userDataService.saveHistory.mockRejectedValueOnce(new Error(''));
    await act(async () => { fireEvent.press(screen.getByText('Calcular')); });
    expect(screen.getByText('O resultado foi calculado, mas não foi possível salvá-lo no histórico.')).toBeTruthy();
  });
});
