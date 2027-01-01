import { strict as assert } from 'node:assert';
import { registerHooks } from 'node:module';
import { describe, it } from 'node:test';
import { createElement, type ElementType } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

// A field may bring its own stylesheet, which Node cannot read
registerHooks({
  load: (url, context, next) =>
    url.endsWith('.css') ? { format: 'module', source: '', shortCircuit: true } : next(url, context),
});

const attribute = (tag: string | undefined, name: string) => tag?.match(new RegExp(` ${name}="([^"]*)"`))?.[1];

// Renders a field labelled Colour
async function render(load: () => Promise<Record<string, unknown>>, name: string, props: object = {}): Promise<string> {
  const component = (await load())[name] as ElementType;
  return renderToStaticMarkup(createElement(component, { label: 'Colour', ...props }));
}

describe('A field typed into is named by its label, which focuses it', () => {
  const fields: [string, () => Promise<Record<string, unknown>>, object?][] = [
    ['TextField', () => import('../TextField')],
    ['PasswordField', () => import('../PasswordField')],
    ['TextArea', () => import('../TextArea')],
    ['TokenInput', () => import('../TokenInput')],
    ['PhoneField', () => import('../PhoneField')],
  ];
  for (const [name, load, props] of fields) {
    it(name, async () => {
      const html = await render(load, name, props);
      const label = html.match(/<label[^>]*>/)?.[0];
      const labelled = attribute(label, 'for');
      assert.ok(labelled, 'the label points at nothing');
      const control = html.match(new RegExp(`<(input|textarea)[^>]* id="${labelled}"[^>]*>`));
      assert.ok(control, 'the label points at something that is not the input');
    });
  }

  it('keeps an id it is given', async () => {
    const html = await render(() => import('../TextField'), 'TextField', { id: 'colour' });
    assert.equal(attribute(html.match(/<label[^>]*>/)?.[0], 'for'), 'colour');
    assert.equal(attribute(html.match(/<input[^>]*>/)?.[0], 'id'), 'colour');
  });
});

describe('A field picked from is named by its label', () => {
  const options = [{ value: 'red', label: 'Red' }];
  const fields: [string, () => Promise<Record<string, unknown>>, string, object][] = [
    ['SingleSelect', () => import('../Select/components/SingleSelect/SingleSelect'), 'button', { options }],
    ['MultiSelect', () => import('../Select/components/MultiSelect/MultiSelect'), 'button', { options }],
    ['CheckboxGroup', () => import('../CheckboxGroup'), 'fieldset', { options }],
    ['UploadFile', () => import('../UploadFile'), 'button', { onChange: () => {} }],
  ];
  for (const [name, load, tag, props] of fields) {
    it(name, async () => {
      const html = await render(load, name, props);
      const [labelId] = attribute(html.match(new RegExp(`<${tag}[^>]*>`))?.[0], 'aria-labelledby')?.split(' ') ?? [];
      assert.ok(labelId, 'nothing names it');
      assert.match(html, new RegExp(`<(label|legend)[^>]* id="${labelId}"[^>]*>Colour`));
    });
  }
});
