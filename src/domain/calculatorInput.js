// Converte os campos digitados nas calculadoras em números para a MathAPI.
// O teclado decimal do Android em pt-BR digita vírgula ("2,5"), então vírgula e ponto valem
// como separador decimal. Na lista de números, a vírgula separa valores; para usar decimais
// com vírgula na lista, separe os valores com ponto e vírgula ("1,5; 2,5").

export function parseDecimal(raw) {
  if (typeof raw !== 'string') return null;
  const text = raw.trim().replace(/\s+/g, '');
  if (!/^[+-]?(\d+([.,]\d*)?|[.,]\d+)([eE][+-]?\d+)?$/.test(text)) return null;
  const value = Number(text.replace(',', '.'));
  return Number.isFinite(value) ? value : null;
}

export function parseNumberList(raw) {
  const separator = raw.includes(';') ? ';' : ',';
  const values = raw.split(separator).map((part) => part.trim()).filter(Boolean).map(parseDecimal);
  return values.length && values.every((value) => value !== null) ? values : null;
}

export function parseCalculatorFields(fields, values) {
  const data = {};
  for (const field of fields) {
    const raw = values[field.key]?.trim() || '';
    if (!raw && field.optional) continue;
    if (!raw) return { error: `Informe ${field.label.toLowerCase()}.` };
    if (field.key === 'numeros') {
      const numbers = parseNumberList(raw);
      if (!numbers) return { error: 'Informe números válidos separados por vírgula (ou por ponto e vírgula, se usar decimais com vírgula).' };
      data.numeros = numbers;
    } else {
      const value = parseDecimal(raw);
      if (value === null) return { error: `Informe um valor numérico para ${field.label.toLowerCase()}.` };
      data[field.key] = value;
    }
  }
  return { data };
}
