import { stripHtml } from './strip-html.util';

describe('stripHtml', () => {
  it.each([
    ['<b>Nice</b> &amp; warm', 'Nice &amp; warm'],
    ['Hi<script src="x">alert(1)</script>', 'Hialert(1)'],
    ['<img src=x onerror=alert(1)>ok<br/>', 'ok'],
    ['<SVG/onload=alert(1)>ok', 'ok'],
    ['a<!-- hidden -->b', 'ab'],
    ['<<b>script>alert(1)<</b>/script>', 'alert(1)'],
    ['<img\nsrc=x\n>ok', 'ok'],
  ])('strips %j', (html, text) => {
    expect(stripHtml(html)).toBe(text);
  });

  it.each(['I <3 it', 'size < 30 & > 20', 'Tom & Jerry', 'আমার ছেলের খুব পছন্দ'])(
    'keeps %j',
    (text) => {
      expect(stripHtml(text)).toBe(text);
    },
  );
});
