import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  dateSegmentLayout,
  parseDateParts,
  relativeDayLabel,
  safeLocaleCode,
  textDirection,
  timeFromParts,
  timeSegmentLayout,
  toTimeParts,
  typeDatePart,
  typedDigits,
  typeTimePart,
} from './dateParts';

const JANUARY = new Date(2027, 0, 1);

describe('dateSegmentLayout', () => {
  it('orders and separates the boxes as the locale writes a date', () => {
    assert.deepEqual(dateSegmentLayout('en-US').order, ['month', 'day', 'year']);
    assert.deepEqual(dateSegmentLayout('en-GB').order, ['day', 'month', 'year']);
    assert.equal(dateSegmentLayout('de-DE').separator, '.');
    assert.deepEqual(dateSegmentLayout('sv-SE').order, ['year', 'month', 'day']);
    assert.equal(dateSegmentLayout('sv-SE').separator, '-');
  });

  it('drops the right-to-left marks around an Arabic separator', () => {
    assert.equal(dateSegmentLayout('ar-OM').separator, '/');
  });

  it("writes the placeholders in a Latin-script locale's own letters", () => {
    assert.deepEqual(dateSegmentLayout('de-DE').placeholders, { day: 'TT', month: 'MM', year: 'JJJJ' });
    assert.deepEqual(dateSegmentLayout('fr-FR').placeholders, { day: 'JJ', month: 'MM', year: 'AAAA' });
    assert.deepEqual(dateSegmentLayout('ja-JP').placeholders, { day: 'DD', month: 'MM', year: 'YYYY' });
  });

  it('falls back to en-US for a locale Intl does not take', () => {
    assert.equal(safeLocaleCode('en_GB'), 'en-GB');
    assert.equal(safeLocaleCode('not a locale'), 'en-US');
    assert.deepEqual(dateSegmentLayout('not a locale').order, ['month', 'day', 'year']);
  });
});

describe('typeDatePart', () => {
  const empty = { day: '', month: '', year: '' };

  it('refuses day or month 00, a day past the month, a month past 12', () => {
    assert.equal(typeDatePart(empty, 'day', '00', JANUARY), undefined);
    assert.equal(typeDatePart(empty, 'month', '13', JANUARY), undefined);
    assert.equal(typeDatePart({ day: '', month: '04', year: '2027' }, 'day', '31', JANUARY), undefined);
    assert.deepEqual(typeDatePart(empty, 'day', '3', JANUARY), { day: '3', month: '', year: '' });
  });

  it("caps a typed day to the new month's last day", () => {
    assert.deepEqual(typeDatePart({ day: '31', month: '', year: '2027' }, 'month', '02', JANUARY), {
      day: '28',
      month: '02',
      year: '2027',
    });
  });

  it('reads Arabic-Indic digits', () => {
    assert.equal(typedDigits('١٥', 2), '15');
    assert.equal(typedDigits('2a0b27x', 4), '2027');
  });

  it('parses only a complete, real date', () => {
    assert.equal(parseDateParts({ day: '29', month: '02', year: '2027' }), undefined);
    assert.equal(parseDateParts({ day: '1', month: '02', year: '2027' }), undefined);
    assert.equal(parseDateParts({ day: '15', month: '01', year: '2027' })?.getDate(), 15);
  });
});

describe('time', () => {
  it('reads the clock and day period the locale writes', () => {
    const us = timeSegmentLayout('en-US');
    assert.equal(us.hour12, true);
    assert.deepEqual(us.order, ['hour', 'minute', 'period']);
    assert.deepEqual(timeSegmentLayout('ko-KR').order, ['period', 'hour', 'minute']);
    assert.equal(timeSegmentLayout('de-DE').hour12, false);
    assert.deepEqual(timeSegmentLayout('de-DE').order, ['hour', 'minute']);
  });

  it('converts between HH:mm and a 12-hour clock', () => {
    assert.deepEqual(toTimeParts('00:30', true), { hour: '12', minute: '30', period: 'am' });
    assert.deepEqual(toTimeParts('21:05', true), { hour: '09', minute: '05', period: 'pm' });
    assert.equal(timeFromParts({ hour: '12', minute: '00', period: 'pm' }, true), '12:00');
    assert.equal(timeFromParts({ hour: '12', minute: '00', period: 'am' }, true), '00:00');
    assert.equal(timeFromParts({ hour: '21', minute: '05', period: 'pm' }, false), '21:05');
  });

  it('refuses an hour or minute out of range', () => {
    const empty = { hour: '', minute: '', period: 'am' as const };
    assert.equal(typeTimePart(empty, 'hour', '24', false), undefined);
    assert.equal(typeTimePart(empty, 'hour', '13', true), undefined);
    assert.equal(typeTimePart(empty, 'hour', '00', true), undefined);
    assert.equal(typeTimePart(empty, 'minute', '60', false), undefined);
    assert.deepEqual(typeTimePart(empty, 'hour', '00', false), { ...empty, hour: '00' });
  });
});

describe('textDirection', () => {
  it('reads right to left for right-to-left languages and scripts', () => {
    assert.equal(textDirection('ar-OM'), 'rtl');
    assert.equal(textDirection('he'), 'rtl');
    assert.equal(textDirection('fa-IR'), 'rtl');
    assert.equal(textDirection('pa-Arab'), 'rtl');
    assert.equal(textDirection('en-US'), 'ltr');
    assert.equal(textDirection('ckb-Latn'), 'ltr');
    assert.equal(dateSegmentLayout('ar-OM').direction, 'rtl');
  });
});

describe('relativeDayLabel', () => {
  it("names yesterday, today and tomorrow in the locale's language", () => {
    assert.equal(relativeDayLabel(0, 'en-US'), 'Today');
    assert.equal(relativeDayLabel(-1, 'de-DE'), 'Gestern');
    assert.equal(relativeDayLabel(1, 'fr-FR'), 'Demain');
  });
});
