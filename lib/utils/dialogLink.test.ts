import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { dialogLink, takeDialogLink } from './dialogLink';

describe('dialogLink()', () => {
  it('sets the flag and the values it has, after the page params', () => {
    assert.equal(
      dialogLink('newInvoice', { supplierId: 's-1', siteId: undefined }, { tab: 'invoices' }),
      '?tab=invoices&newInvoice=1&supplierId=s-1',
    );
  });

  it('is just the flag without values', () => {
    assert.equal(dialogLink('newQuotation'), '?newQuotation=1');
  });
});

describe('takeDialogLink()', () => {
  it("takes the flag and the dialog's keys, keeping the page's own params", () => {
    const taken = takeDialogLink(new URLSearchParams('tab=invoices&newInvoice=1&supplierId=s-1'), 'newInvoice', [
      'supplierId',
      'siteId',
    ]);
    assert.deepEqual(taken?.values, { supplierId: 's-1' });
    assert.equal(taken?.rest.toString(), 'tab=invoices');
  });

  it('is undefined when the URL holds no link for the flag', () => {
    assert.equal(takeDialogLink(new URLSearchParams('supplierId=s-1'), 'newInvoice', ['supplierId']), undefined);
  });
});
