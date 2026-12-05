// Arquivos do modelo Expo (App.js/index.js) mantidos no repositório: renderizam e registram o app.
import React from 'react';
import { render, screen } from '@testing-library/react-native';
import App from '../App';

test('App.js renderiza a tela inicial do modelo', () => {
  render(<App />);
  expect(screen.getByText(/Open up App.js/)).toBeTruthy();
});

test('index.js registra o componente raiz', () => {
  const registerRootComponent = jest.fn();
  jest.isolateModules(() => {
    jest.doMock('expo', () => ({ registerRootComponent }));
    require('../index');
  });
  expect(registerRootComponent).toHaveBeenCalledWith(expect.any(Function));
});
