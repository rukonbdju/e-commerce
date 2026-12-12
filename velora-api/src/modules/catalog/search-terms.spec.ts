import { toBooleanSearch } from './search-terms';

describe('toBooleanSearch', () => {
  it.each([
    ['Kids sneakers', '+kid* +sneaker*'],
    ['the shirt for men', '+shirt* +men*'],
    ['T-shirt +(linen) "x" -red*', '+shirt* +linen* +red*'],
    ['শাড়ি', '+শাড়ি*'],
    ['XL', null],
    ['+-*"@()', null],
  ])('turns %p into %p', (text, expected) => {
    expect(toBooleanSearch(text)).toBe(expected);
  });
});
