import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createElement, Fragment } from 'react';
import { unclearableFilterNames } from './bindFilters';

const Filter = (_props: { name: string; clearable?: boolean }) => null;

describe('unclearableFilterNames', () => {
  it('names only the controls marked clearable={false}, inside fragments too', () => {
    const bar = createElement(
      Fragment,
      null,
      createElement(Filter, { name: 'purchasingOrganization', clearable: false }),
      createElement(Filter, { name: 'site' }),
      createElement('div', null, createElement(Filter, { name: 'asOf', clearable: false })),
    );
    assert.deepEqual([...unclearableFilterNames(bar)].sort(), ['asOf', 'purchasingOrganization']);
  });

  it('adds to the names given, such as the fields with a default', () => {
    const bar = createElement(Filter, { name: 'period', clearable: false });
    assert.deepEqual([...unclearableFilterNames(bar, new Set(['site']))].sort(), ['period', 'site']);
  });
});
